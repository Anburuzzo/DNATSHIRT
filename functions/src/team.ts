import {getAuth, UserRecord} from "firebase-admin/auth";
import {FieldValue, getFirestore} from "firebase-admin/firestore";
import {HttpsError} from "firebase-functions/v2/https";
import {onDocumentCreated} from "firebase-functions/v2/firestore";
import {createHash} from "node:crypto";

const refuse = (message: string): never => {
  throw new HttpsError("failed-precondition", message);
};

const code = (uid: string) => "ST-" + createHash("sha256")
  .update(uid).digest("hex").slice(0, 10).toUpperCase();

const dateText = (d: Date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit",
  day: "2-digit",
}).format(d);

// Never overwrite seats provisioned or expanded by the web admin.
const mobileSeat = (seat: {get: (field: string) => unknown}) => {
  const perms = seat.get("permissions") as {support?: boolean} | null;
  return seat.get("source") === "mobileTeam" &&
    seat.get("role") === "support" && perms?.support === true &&
    Object.keys(perms).length === 1;
};

const directory = async (owner: string) => {
  const db = getFirestore();
  const [reviews, seats, blocks, sessions, events] = await Promise.all([
    db.collection("productReviewers").select("enabled", "email").get(),
    db.collection("staffAccess").select("enabled", "email", "role",
      "permissions", "source").get(),
    db.collection("adminBlocks").select().get(),
    db.collection("staffSessions").where("loginAt", ">=",
      new Date(Date.now() - 30 * 86400000)).orderBy("loginAt", "desc").get(),
    db.collection("marketActivity").where("at", ">=",
      new Date(Date.now() - 30 * 86400000)).orderBy("at", "desc").get(),
  ]);
  const reviewers = new Map(reviews.docs.map((d) => [d.id, d]));
  const support = new Map(seats.docs.map((d) => [d.id, d]));
  const blocked = new Set(blocks.docs.map((d) => d.id));
  const ids = [...new Set([...reviewers.keys(), ...support.keys()])]
    .filter((uid) => uid !== owner);
  const users = new Map<string, UserRecord>();
  for (let i = 0; i < ids.length; i += 100) {
    const batch = await getAuth().getUsers(
      ids.slice(i, i + 100).map((uid) => ({uid})),
    );
    batch.users.forEach((user) => users.set(user.uid, user));
  }
  const byUser = new Map<string, {
    login: string; logout: string | null;
  }[]>();
  for (const session of sessions.docs) {
    const uid = session.get("uid");
    const list = byUser.get(uid) || [];
    if (list.length >= 30) continue;
    list.push({
      login: session.get("loginAt").toDate().toISOString(),
      logout: session.get("logoutAt")?.toDate().toISOString() || null,
    });
    byUser.set(uid, list);
  }
  const today = dateText(new Date());
  const activity = new Map<string, {
    today: number; approved: number; rejected: number; changes: number;
    replies: number; history: {
      action: string; at: string; target: string; detail: string;
    }[];
  }>();
  for (const event of events.docs) {
    const action = event.get("action");
    const at = event.get("at")?.toDate();
    if (!at) continue;
    const access = ["reviewer", "support", "block"].includes(action);
    const uid = event.get(access ? "target" : "actor");
    if (!access && !["Approved", "Rejected", "Changes requested",
      "Seller reply"].includes(action)) continue;
    const row = activity.get(uid) || {
      today: 0, approved: 0, rejected: 0, changes: 0, replies: 0,
      history: [] as NonNullable<ReturnType<typeof activity.get>>["history"],
    };
    if (!access && dateText(at) === today) row.today++;
    if (action === "Approved") row.approved++;
    if (action === "Rejected") row.rejected++;
    if (action === "Changes requested") row.changes++;
    if (action === "Seller reply") row.replies++;
    if (row.history.length < 30) {
      row.history.push({
        action: access ?
          action + (event.get("enabled") ? " enabled" : " disabled") : action,
        detail: access ? "Changed by owner" : event.get("detail") || "",
        at: at.toISOString(), target: access ? "" : event.get("target") || "",
      });
    }
    activity.set(uid, row);
  }
  return ids.map((uid) => {
    const account = users.get(uid);
    const seat = support.get(uid);
    const perms = seat?.get("permissions");
    const role = seat?.get("role");
    const chat = perms == null ? ["manager", "support"].includes(role) :
      perms.support === true || perms.manager === true;
    return {
      uid, staffId: code(uid), name: account?.displayName || "",
      email: account?.email || reviewers.get(uid)?.get("email") ||
        seat?.get("email") || "",
      sessions: byUser.get(uid) || [],
      lastLogin: account?.metadata.lastSignInTime || null,
      blocked: blocked.has(uid) || !account || account.disabled,
      verified: !!account?.emailVerified,
      admin: account?.customClaims?.admin === true,
      reviewer: reviewers.get(uid)?.get("enabled") === true,
      support: seat?.get("enabled") === true && chat,
      external: !!seat && !mobileSeat(seat),
      role: role || "", activity: activity.get(uid) || null,
    };
  });
};

export const manageTeam = async (owner: string,
  data: Record<string, unknown>) => {
  const db = getFirestore();
  const suspended = db.collection("adminBlocks").doc(owner);
  if ((await suspended.get()).exists) {
    throw new HttpsError("permission-denied", "Owner access required.");
  }
  if (data.action === "list") return directory(owner);
  const {action, enabled, email, uid} = data;
  if ((action !== "reviewer" && action !== "support") ||
    typeof enabled !== "boolean" || typeof email !== "string") {
    throw new HttpsError("invalid-argument", "Check the staff details.");
  }
  const address = email.trim().toLowerCase();
  const account = enabled ? await getAuth().getUserByEmail(address) : null;
  const target = account?.uid || uid;
  if (typeof target !== "string" || !target || target.includes("/") ||
    target === owner || (uid !== undefined && uid !== target)) {
    return refuse("Account changed. Refresh the team.");
  }
  if (account && (!account.emailVerified || account.disabled ||
    account.email?.toLowerCase() !== address ||
    (action === "support" && account.customClaims?.admin))) {
    return refuse("Use a verified, eligible staff account.");
  }
  const ref = db.collection(action === "reviewer" ?
    "productReviewers" : "staffAccess").doc(target);
  const audit = db.collection("marketActivity").doc();
  await db.runTransaction(async (tx) => {
    const current = await tx.get(ref);
    if ((await tx.get(suspended)).exists) {
      return refuse("Owner access changed.");
    }
    if (enabled && (await tx.get(db.collection("adminBlocks")
      .doc(target))).exists) return refuse("Account suspended.");
    if (action === "support" && current.exists &&
      !mobileSeat(current)) {
      return refuse("Use web admin to manage this existing role.");
    }
    if (!enabled && !current.exists) return;
    if (enabled === current.get("enabled")) return;
    const updated = FieldValue.serverTimestamp();
    if (!enabled) {
      tx.update(ref, {enabled, updated});
    } else if (action === "support") {
      tx.set(ref, {enabled, updated, email: address, role: "support",
        permissions: {support: true}, source: "mobileTeam"});
    } else {
      tx.set(ref, {enabled, updated, email: address, source: "marketplace"},
        {merge: true});
    }
    tx.create(audit, {actor: owner, target, action, enabled, at: updated});
  });
  return true;
};

// Record only the responder and time, never message text or contact details.
export const recordStaffReply = onDocumentCreated(
  "sellerConversations/{seller}/messages/{message}", async (event) => {
    const entry = event.data;
    if (!entry || entry.get("senderRole") !== "team" ||
      !entry.get("senderId")) return;
    const key = createHash("sha256").update(entry.ref.path).digest("hex");
    await getFirestore().collection("marketActivity").doc(key).set({
      actor: entry.get("senderId"), action: "Seller reply",
      target: event.params.seller, at: entry.createTime,
    });
  });

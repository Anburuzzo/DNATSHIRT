import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {FieldValue, getFirestore, Timestamp} from "firebase-admin/firestore";
import {HttpsError, onCall} from "firebase-functions/v2/https";
import {onDocumentWrittenWithAuthContext}
  from "firebase-functions/v2/firestore";

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

// The ID token supplies the identity and sign-in time, including on restore.
// A logout is an explicit app request, never an inference from inactivity.
export const staffSession = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in first.");
  }
  const {uid, token} = request.auth;
  const action = request.data?.action;
  if (!["login", "logout"].includes(action) ||
    !Number.isSafeInteger(token.auth_time) || token.auth_time <= 0) {
    throw new HttpsError("invalid-argument", "Invalid session.");
  }
  const db = getFirestore();
  const ref = db.collection("staffSessions")
    .doc(hash(uid + ":" + token.auth_time));
  await db.runTransaction(async (tx) => {
    const old = await tx.get(ref);
    if (old.exists) {
      if (action === "logout" && !old.get("logoutAt")) {
        tx.update(ref, {logoutAt: FieldValue.serverTimestamp()});
      }
      return;
    }
    const [review, seat, block] = await Promise.all([
      tx.get(db.collection("productReviewers").doc(uid)),
      tx.get(db.collection("staffAccess").doc(uid)),
      tx.get(db.collection("adminBlocks").doc(uid)),
    ]);
    if (block.exists || (review.get("enabled") !== true &&
      seat.get("enabled") !== true)) return;
    tx.create(ref, {
      uid, loginAt: Timestamp.fromMillis(token.auth_time * 1000),
      logoutAt: action === "logout" ? FieldValue.serverTimestamp() : null,
    });
  });
  return true;
});

// Only store approved field names and non-sensitive numeric/boolean changes.
const fields = {
  settings: ["storeName", "storeEmail", "address", "phone", "logo",
    "shippingCharge", "freeShippingAbove", "cashOnDelivery", "onlinePayment",
    "autoReduceStock", "lowStockAlert", "currency", "deliveryDays",
    "lowStockNotification", "orderNotification", "darkMode"],
  coupons: ["active", "enabled", "isActive", "discount", "type", "value",
    "discountType", "discountValue", "expiresAt", "usageLimit", "minOrder"],
  orders: ["status"],
  products: ["name", "price", "stock", "stockBySize", "status", "reviewState",
    "category", "description", "images", "image"],
};

const watch = (area: keyof typeof fields) => onDocumentWrittenWithAuthContext(
  area + "/{id}", async (event) => {
    if (!event.data) return;
    const before = event.data.before.data();
    const after = event.data.after.data();
    const changes = fields[area].filter((key) =>
      !isDeepStrictEqual(before?.[key], after?.[key]));
    if (!changes.length && before && after &&
      (area === "orders" || isDeepStrictEqual(before, after))) return;
    const details = changes.map((key) => {
      const from = before?.[key];
      const to = after?.[key];
      if (["number", "boolean"].includes(typeof from) &&
        typeof from === typeof to) return key + ": " + from + " → " + to;
      if (["status", "reviewState"].includes(key) &&
        typeof from === "string" && typeof to === "string") {
        return key + ": " + from.slice(0, 40) + " → " + to.slice(0, 40);
      }
      return key;
    });
    const actor = event.authType === "unknown" && event.authId &&
      /^[A-Za-z0-9_-]{1,128}$/.test(event.authId) ? event.authId : null;
    await getFirestore().collection("auditLogs").doc(hash(event.id)).set({
      area, actor, source: event.authType,
      target: area === "coupons" ? hash(event.params.id).slice(0, 8) :
        event.params.id,
      action: !before ? "Created" : !after ? "Deleted" : "Updated",
      details, at: Timestamp.fromDate(new Date(event.time)),
    });
  });

export const auditCoupons = watch("coupons");
export const auditSettings = watch("settings");
export const auditOrders = watch("orders");
export const auditProducts = watch("products");

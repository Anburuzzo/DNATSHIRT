import {onCall, HttpsError} from "firebase-functions/v2/https";
import {onDocumentUpdated} from "firebase-functions/v2/firestore";
import {getFirestore, FieldValue} from "firebase-admin/firestore";
import {getAuth} from "firebase-admin/auth";
import {createHash} from "node:crypto";
const ownerUid = "csZYq2Qf9Nf5RihzR4VABKl6MQb2";
const now = () => FieldValue.serverTimestamp();
const deny = () =>
  new HttpsError("permission-denied", "Insufficient access.");
const field = (v: unknown, max = 160) => {
  if (typeof v !== "string" || !v.trim() || v.length > max) {
    throw new HttpsError("invalid-argument", "Check the required fields.");
  }
  return v.trim();
};
const id = (v: unknown) => {
  const k = field(v);
  if (k.includes("/")) {
    throw new HttpsError("invalid-argument", "Invalid ID.");
  }
  return k;
};
const hash = (...values: string[]) =>
  createHash("sha256").update(JSON.stringify(values)).digest("hex");
export const marketplace = onCall(async (request) => {
  if (!request.auth) throw deny();
  const uid = request.auth.uid;
  const db = getFirestore();
  const {action, ...d} = request.data || {};
  const owner =
    uid === ownerUid &&
    request.auth.token.admin === true &&
    request.auth.token.email_verified === true;
  const blocked = (await db.collection("adminBlocks").doc(uid).get())
    .exists;
  const seller = !blocked && request.auth.token.admin === true;
  const staff =
    !blocked &&
    (owner ||
      (await db.collection("productReviewers").doc(uid).get()).get(
        "enabled",
      ) === true);
  const audit = db.collection("marketActivity").doc();
  const log = {actor: uid, action, at: now()};
  if (action === "pushDevice" || action === "arrivalDevice") {
    const token = field(d.token, 250);
    if (!/^(Expo|Exponent)PushToken\[[a-zA-Z0-9_-]+\]$/.test(token)) {
      throw deny();
    }
    const devices = action === "arrivalDevice" ?
      "arrivalPushDevices" : "orderPushDevices";
    const device = db.collection(devices).doc(hash(token));
    return db.runTransaction(async (tx) => {
      const existing = await tx.get(device);
      if (d.enabled === true) {
        tx.set(device, {uid, token, updated: now()});
        return true;
      }
      if (existing.get("uid") !== uid) return false;
      if (d.enabled === false) {
        tx.delete(device);
        return false;
      }
      return true;
    });
  }
  if (action === "sellerCheck" || action === "submitSeller") {
    if (!seller || owner) throw deny();
    const ref = db.collection("sellerChecks").doc(uid);
    if (action === "sellerCheck") {
      return (await ref.get()).data() || {status: "Not submitted"};
    }
    if (!request.auth.token.email_verified || d.confirm !== true) {
      throw new HttpsError("failed-precondition", "Verify your email first.");
    }
    const business = field(d.business, 90);
    const region = field(d.region, 60);
    await db.runTransaction(async (tx) => {
      const previous = await tx.get(ref);
      if (previous.exists && previous.get("status") !== "Needs changes") {
        throw deny();
      }
      tx.set(ref, {
        business, region, version: audit.id, status: "Pending", at: now(),
      });
      tx.create(audit, {...log, target: uid});
    });
    return true;
  }
  if (action === "cancelCOD" || action === "cancelCODItem") {
    // A separate action prevents legacy backends cancelling the whole order.
    const partial = action === "cancelCODItem";
    const inventoryError = () => new HttpsError(
      "failed-precondition", "Check inventory.", {reason: "inventory"},
    );
    const ref = db.collection("orders").doc(id(d.order));
    await db.runTransaction(async (tx) => {
      const order = (await tx.get(ref)).data();
      if (
        !order ||
        order.userId !== uid ||
        order.paymentMethod !== "COD" ||
        order.paymentStatus !== "Pending"
      ) {
        throw deny();
      }
      if (!partial && order.status === "Cancelled" &&
          order.stockRestored === true) {
        return;
      }
      if (
        order.status !== "Placed" || order.stockRestored
      ) {
        throw new HttpsError("failed-precondition", "Order changed.", {
          reason: "status",
        });
      }
      if (
        !Array.isArray(order.items) ||
        !order.items.length ||
        order.items.length > 100
      ) {
        throw inventoryError();
      }
      let lines = order.items;
      let patch;
      if (partial) {
        const changed = () => new HttpsError(
          "failed-precondition", "Refresh this order.", {reason: "status"},
        );
        const pricing = () => new HttpsError(
          "failed-precondition", "Cannot reprice.", {reason: "pricing"},
        );
        const index = d.index;
        const line = lines[index];
        if (!Number.isSafeInteger(index) || index < 0 || !line ||
            lines.length < 2 || lines.length !== d.count ||
            line.id !== d.product || line.size !== d.size ||
            line.quantity !== d.quantity || order.total !== d.total) {
          throw changed();
        }
        const cents = (n: number) => {
          const value = Math.round(n * 100);
          if (!Number.isFinite(n) || n < 0 || !Number.isSafeInteger(value) ||
              Math.abs(value / 100 - n) > 0.000001) throw pricing();
          return value;
        };
        if (order.couponCode || order.coupon || order.couponDiscount ||
            order.discount || order.discountAmount) throw pricing();
        let subtotal = 0;
        for (const item of lines) {
          if (!item || !Number.isSafeInteger(item.quantity) ||
              item.quantity < 1 || !cents(item.price)) throw pricing();
          subtotal += cents(item.price) * item.quantity;
        }
        const total = cents(order.total);
        const delivery = cents(order.deliveryCharge ?? 0);
        if (subtotal + delivery !== total ||
            (order.subtotal != null && cents(order.subtotal) !== subtotal)) {
          throw pricing();
        }
        const removed = cents(line.price) * line.quantity;
        if (total - removed !== d.newTotalPaise) throw changed();
        patch = {
          items: lines.filter((_: unknown, n: number) => n !== index),
          subtotal: (subtotal - removed) / 100,
          total: (total - removed) / 100,
          cancelledItems: [...(order.cancelledItems || []), line],
          updatedAt: now(),
        };
        lines = [line];
      }
      const sizes = [
        "XS", "S", "M", "L", "XL", "XXL", "XXXL",
        "UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11",
      ];
      const sellers = new Map<string, string>();
      const rows = new Map<string, Record<string, number>>();
      for (const line of lines) {
        if (!line || typeof line.id !== "string") throw inventoryError();
        const key = id(line.id);
        if (
          !sizes.includes(line.size) ||
          !Number.isSafeInteger(line.quantity) ||
          line.quantity <= 0
        ) {
          throw inventoryError();
        }
        const seller = order.sellerId || line.sellerId;
        if (
          typeof seller !== "string" || !seller.trim() ||
          (line.sellerId && line.sellerId !== seller) ||
          (sellers.has(key) && sellers.get(key) !== seller)
        ) {
          throw inventoryError();
        }
        sellers.set(key, seller);
        const changes = rows.get(key) || {};
        changes[line.size] = (changes[line.size] || 0) + line.quantity;
        rows.set(key, changes);
      }
      const snapshots = await tx.getAll(
        ...Array.from(rows.keys()).map((k) =>
          db.collection("products").doc(k),
        ),
      );
      for (const snapshot of snapshots) {
        const p = snapshot.data();
        if (
          !p ||
          sellers.get(snapshot.id) !== p.ownerId ||
          !p.stockBySize ||
          p.deletedAt
        ) {
          throw inventoryError();
        }
        const stockBySize = {...p.stockBySize};
        for (const [k, n] of Object.entries(rows.get(snapshot.id) || {})) {
          if (
            !Number.isSafeInteger(stockBySize[k]) ||
            stockBySize[k] < 0
          ) {
            throw inventoryError();
          }
          stockBySize[k] += n;
        }
        const stock = sizes.reduce(
          (n, k) => n + Number(stockBySize[k] ?? 0),
          0,
        );
        if (!Number.isSafeInteger(stock) || stock <= 0) throw inventoryError();
        const status =
          p.status === "Out of Stock" &&
          (!p.reviewState || p.reviewState === "Approved") ?
            "Active" :
            p.status;
        tx.update(snapshot.ref, {stockBySize, stock, status});
      }
      if (patch) {
        tx.update(ref, patch);
        tx.create(audit, {...log, target: ref.id, product: lines[0].id,
          size: lines[0].size, quantity: lines[0].quantity,
          total: patch.total});
        return;
      }
      tx.update(ref, {
        status: "Cancelled",
        stockRestored: true,
        cancelledAt: now(),
      });
      tx.create(audit, {...log, target: ref.id});
    });
    return true;
  }
  if (action === "support" || action === "messages") {
    const customer = owner && d.customer ? id(d.customer) : uid;
    const ticket = db.collection("marketTickets").doc(customer);
    if (action === "messages") {
      const msgs = await ticket
        .collection("messages")
        .orderBy("at", "desc")
        .limit(60)
        .get();
      return msgs.docs.reverse().map((m) => ({
        text: m.get("text"),
        mine: m.get("sender") === uid,
      }));
    }
    const text = field(d.text, 1500);
    const batch = db.batch();
    batch.set(
      ticket,
      {status: owner ? "Answered" : "Open", updated: now()},
      {merge: true},
    );
    batch.create(ticket.collection("messages").doc(), {
      sender: uid,
      text,
      at: now(),
    });
    await batch.commit();
    return true;
  }
  if (action === "rate") {
    const product = id(d.product);
    const order = id(d.order);
    const rating = Number(d.rating);
    const photo = d.photo ? field(d.photo, 500) : "";
    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      (photo &&
        !/^https:\/\/res\.cloudinary\.com\/ues5tn61\/image\/upload\//.test(
          photo,
        ))
    ) {
      throw new HttpsError("invalid-argument", "Invalid rating or photo.");
    }
    const ref = db.collection("marketReviews").doc(hash(uid, product));
    await db.runTransaction(async (tx) => {
      const o = (await tx.get(db.collection("orders").doc(order))).data();
      if (
        !o ||
        o.userId !== uid ||
        o.status !== "Delivered" ||
        !o.items?.some((x: { id: string }) => x.id === product)
      ) {
        throw deny();
      }
      tx.set(ref, {
        uid,
        product,
        order,
        rating,
        text: field(d.text, 500),
        photo,
        status: "Pending",
        at: now(),
      });
    });
    return true;
  }
  if (action === "ratings") {
    const r = await db
      .collection("marketReviews")
      .where("product", "==", id(d.product))
      .where("status", "==", "Published")
      .limit(50)
      .get();
    return r.docs.map((x) => ({
      text: x.get("text"),
      photo: x.get("photo"),
      rating: x.get("rating"),
    }));
  }
  if (action === "store" || action === "saveStore") {
    const key = action === "store" ? id(d.seller) : uid;
    const ref = db.collection("marketStores").doc(key);
    if (action === "store") return (await ref.get()).data() || null;
    if (!seller) throw deny();
    const image = (url: string) =>
      url &&
      /^https:\/\/res\.cloudinary\.com\/ues5tn61\/image\/upload\//.test(
        url,
      ) ?
        field(url, 500) :
        "";
    await ref.set({
      description: field(d.description, 500),
      logo: image(d.logo),
      banner: image(d.banner),
    });
    return true;
  }
  if (action === "history") {
    if (!staff) throw deny();
    const rows = await db
      .collection("marketActivity")
      .orderBy("at", "desc")
      .limit(200)
      .get();
    return rows.docs
      .filter((x) => owner || x.get("actor") === uid)
      .map((x) => ({
        ...x.data(),
        at: x.get("at")?.toDate().toISOString(),
      }));
  }
  if (!owner || blocked) throw deny();
  if (action === "decideSeller") {
    const target = id(d.target);
    if (target === uid || typeof d.approve !== "boolean") throw deny();
    if (d.approve && d.checked !== true) throw deny();
    const ref = db.collection("sellerChecks").doc(target);
    const note = d.approve ? "" : field(d.note, 240);
    const status = d.approve ? "Reviewed" : "Needs changes";
    await db.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (!current.exists || current.get("status") !== "Pending" ||
        current.get("version") !== id(d.version)) throw deny();
      tx.update(ref, {status, note, reviewedAt: now(), reviewer: uid});
      tx.create(audit, {...log, target, status});
    });
    return true;
  }
  if (action === "projection") {
    const rate = Number(d.rate);
    if (
      typeof d.rate !== "number" ||
      !Number.isFinite(rate) ||
      rate < 0 ||
      rate > 100
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Enter a valid percentage.",
      );
    }
    const invoices = await db
      .collection("orders")
      .where("sellerId", "==", id(d.seller))
      .limit(501)
      .get();
    if (invoices.size > 500) {
      throw new HttpsError(
        "out-of-range",
        "Use a date-limited export for this store.",
      );
    }
    const sales = invoices.docs
      .filter((x) => x.get("status") === "Delivered")
      .reduce((n, x) => n + Math.round(Number(x.get("total")) * 100), 0);
    const fee = Math.round((sales * rate) / 100);
    return {
      gross: sales / 100,
      fee: fee / 100,
      net: (sales - fee) / 100,
    };
  }
  if (action === "overview") {
    const [roles, tickets, reviews, checks, counts] = await Promise.all([
      db.collection("productReviewers").limit(200).get(),
      db
        .collection("marketTickets")
        .orderBy("updated", "desc")
        .limit(100)
        .get(),
      db
        .collection("marketReviews")
        .where("status", "==", "Pending")
        .limit(100)
        .get(),
      db.collection("sellerChecks").where("status", "==", "Pending")
        .limit(30).get(),
      Promise.all([
        db.collection("products").where("status", "==", "Pending"),
        db.collection("marketTickets").where("status", "==", "Open"),
        db.collection("productReviewers").where("enabled", "==", true),
        db.collection("sellerChecks").where("status", "==", "Pending"),
      ].map(async (query) => (await query.count().get()).data().count)),
    ]);
    return {
      counts,
      checks: checks.docs.map((x) => ({
        id: x.id, business: x.get("business"), region: x.get("region"),
        version: x.get("version"),
      })),
      roles: roles.docs.map((x) => ({
        id: x.id,
        enabled: x.get("enabled"),
        email: x.get("email") || "",
      })),
      tickets: tickets.docs.map((x) => ({
        id: x.id,
        status: x.get("status"),
      })),
      reviews: reviews.docs.map((x) => ({
        ...x.data(),
        id: x.id,
        version: x.get("at").toMillis(),
      })),
    };
  }
  if (action === "moderate") {
    const ref = db.collection("marketReviews").doc(id(d.id));
    await db.runTransaction(async (tx) => {
      const x = await tx.get(ref);
      if (
        x.get("status") !== "Pending" ||
        x.get("at").toMillis() !== d.version ||
        x.get("uid") === uid
      ) {
        throw deny();
      }
      const status = d.publish === true ? "Published" : "Rejected";
      tx.update(ref, {status});
      tx.create(audit, {...log, target: ref.id, status});
    });
    return true;
  }
  if (action === "reviewer" || action === "block") {
    const target = await getAuth().getUserByEmail(field(d.email));
    if (d.expectedUid && target.uid !== d.expectedUid) throw deny();
    if (target.uid === uid || typeof d.enabled !== "boolean") throw deny();
    if (
      action === "reviewer" &&
      d.enabled &&
      (!target.emailVerified || target.disabled)
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Verify the staff email first.",
      );
    }
    if (action === "block" && !target.customClaims?.admin) throw deny();
    const ref = db
      .collection(
        action === "reviewer" ? "productReviewers" : "adminBlocks",
      )
      .doc(target.uid);
    await db.runTransaction(async (tx) => {
      const old = await tx.get(ref);
      if (
        action === "block" &&
        !d.enabled &&
        old.get("source") !== "marketplace"
      ) {
        throw deny();
      }
      if (action === "reviewer" && d.enabled) {
        const suspension = db.collection("adminBlocks").doc(target.uid);
        if ((await tx.get(suspension)).exists) throw deny();
      }
      if (action === "block" && d.enabled && old.exists) throw deny();
      if (action === "block" && d.enabled) {
        tx.set(db.collection("productReviewers").doc(target.uid),
          {enabled: false, updated: now()}, {merge: true});
      }
      if (action === "block" && !d.enabled) tx.delete(ref);
      else {
        tx.set(
          ref,
          {
            enabled: d.enabled,
            email: target.email,
            source: "marketplace",
            updated: now(),
          },
          {merge: true},
        );
      }
      tx.create(audit, {...log, target: target.uid, enabled: d.enabled});
    });
    return true;
  }
  throw new HttpsError("invalid-argument", "Unknown operation.");
});

export const recordReview = onDocumentUpdated(
  "products/{product}",
  async (event) => {
    const p = event.data?.after.data();
    if (
      !p ||
      event.data?.before.get("status") !== "Pending" ||
      !p.reviewedBy ||
      !["Approved", "Rejected", "Changes requested"].includes(
        p.reviewState,
      )
    ) {
      return;
    }
    await getFirestore()
      .collection("marketActivity")
      .doc(hash(event.id))
      .set({
        actor: p.reviewedBy,
        action: p.reviewState,
        detail: String(p.name || "Product").slice(0, 100) +
          " · Pending → " + p.status,
        target: event.params.product,
        at: p.reviewedAt,
      });
  },
);


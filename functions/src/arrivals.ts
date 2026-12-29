import {onDocumentWritten} from "firebase-functions/v2/firestore";
import {getFirestore} from "firebase-admin/firestore";

type Listing = Record<string, unknown>;

export const isLaunch = (before: Listing | undefined, after?: Listing) => {
  if (!after || after.status !== "Active" ||
    after.reviewState !== "Approved" || after.checksComplete !== true ||
    typeof after.ownerId !== "string" || !after.ownerId ||
    after.ownerId.includes("/")) return false;
  if (before && (before.ownerId !== after.ownerId ||
    before.status === "Active" || before.status === "Out of Stock")) {
    return false;
  }
  const sizes = after.stockBySize;
  return sizes && typeof sizes === "object" && Object.keys(sizes).length ?
    Object.values(sizes).some((v) => Number(v) > 0) : Number(after.stock) > 0;
};

const send = async (uid: string, productId: string, storeName: string,
  productName: string) => {
  const devices = await getFirestore().collection("arrivalPushDevices")
    .where("uid", "==", uid).limit(20).get();
  if (devices.empty) return;
  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(devices.docs.map((device) => ({
      to: device.get("token"), title: "New at " + storeName,
      body: productName, channelId: "arrivals", sound: "default",
      ttl: 86400, data: {type: "arrival", productId, uid},
    }))),
  });
  if (!response.ok) throw Error("Arrival push handoff failed");
  const result = await response.json() as {
    data?: {status: string; details?: {error?: string}}[];
  };
  if (!Array.isArray(result.data)) throw Error("Missing push tickets");
  for (const [i, ticket] of result.data.entries()) {
    if (ticket.details?.error === "DeviceNotRegistered") {
      const device = devices.docs[i];
      await device.ref.delete({lastUpdateTime: device.updateTime});
    } else if (ticket.status !== "ok") {
      console.warn("Arrival push ticket rejected");
    }
  }
};

export const newArrivals = onDocumentWritten({
  document: "products/{productId}", timeoutSeconds: 540, retry: true,
}, async (event) => {
  const change = event.data;
  const after = change?.after.data();
  if (!change || !after || !isLaunch(change.before.data(), after)) return;
  const productId = event.params.productId;
  const sellerId = after.ownerId;
  const db = getFirestore();
  const launched = change.after.updateTime;
  if (!launched || Date.now() - launched.toMillis() > 86400000) return;
  const currentProduct = await change.after.ref.get();
  if (!isLaunch(undefined, currentProduct.data()) ||
    currentProduct.get("ownerId") !== sellerId) return;
  const profile = await db.collection("sellerProfiles").doc(sellerId).get();
  if (profile.get("published") !== true) return;
  const storeName = String(profile.get("storeName") || "").slice(0, 60);
  const productName = String(after.name || "New product").slice(0, 120);
  if (!storeName) return;
  const marker = db.collection("arrivalLaunches").doc(productId);
  const first = await db.runTransaction(async (tx) => {
    const saved = await tx.get(marker);
    if (saved.exists) return saved.get("event") === event.id;
    tx.create(marker, {event: event.id, launched});
    return true;
  });
  if (!first) return;
  const followers = db.collectionGroup("followedStores")
    .where("sellerId", "==", sellerId).limit(50);
  let page = await followers.get();
  while (!page.empty) {
    await Promise.all(page.docs.map(async (follow) => {
      const user = follow.ref.parent.parent;
      if (!user || user.parent.path !== "users" || user.id === sellerId ||
        follow.id !== sellerId || follow.createTime.toMillis() >
        launched.toMillis()) return;
      const inbox = user.collection("arrivalInbox").doc(productId);
      const deliver = await db.runTransaction(async (tx) => {
        const [current, existing] = await Promise.all([
          tx.get(follow.ref), tx.get(inbox),
        ]);
        if (!current.exists || existing.exists ||
          current.get("sellerId") !== sellerId ||
          !current.createTime?.isEqual(follow.createTime)) return false;
        tx.create(inbox, {sellerId, storeName, productName,
          createdAt: launched});
        return true;
      });
      if (deliver) {
        await send(user.id, productId, storeName, productName)
          .catch(() => console.warn("Arrival saved; push unavailable"));
      }
    }));
    if (page.size < 50) break;
    page = await followers.startAfter(page.docs[page.size - 1]).get();
  }
});

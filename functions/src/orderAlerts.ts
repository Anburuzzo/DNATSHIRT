import {onDocumentUpdated} from "firebase-functions/v2/firestore";
import {getFirestore} from "firebase-admin/firestore";

export const orderAlerts = onDocumentUpdated(
  "orders/{orderId}", async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after || before.status === after.status ||
      !after.userId || after.userId !== before.userId ||
      !["Packed", "Shipped", "Out For Delivery", "Delivered", "Cancelled"]
        .includes(after.status)) return;
    const db = getFirestore();
    const devices = await db.collection("orderPushDevices")
      .where("uid", "==", after.userId).limit(20).get();
    if (devices.empty) return;
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(devices.docs.map((device) => ({
        to: device.get("token"), title: "DNA",
        body: `Your order is ${String(after.status).toLowerCase()}.` +
          " Tap to track it.",
        data: {
          type: "order", orderId: event.params.orderId, status: after.status,
        },
        channelId: "orders", sound: "default", ttl: 3600,
      }))),
    });
    if (!response.ok) throw Error("Order notification handoff failed");
    const result = await response.json() as {
      data?: {status: string; details?: {error?: string}}[];
    };
    if (!Array.isArray(result.data)) throw Error("Invalid push response");
    for (const [i, ticket] of result.data.entries()) {
      if (ticket.details?.error === "DeviceNotRegistered") {
        const doc = devices.docs[i];
        await doc.ref.delete({lastUpdateTime: doc.updateTime});
      } else if (ticket.status !== "ok") {
        console.warn("Order alert ticket rejected");
      }
    }
  });

const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error("Emulator required");
require("firebase-admin/app").initializeApp({ projectId: "demo-dna" });
const db = require("firebase-admin/firestore").getFirestore();
const { marketplace } = require("../lib/market");
const owner = "csZYq2Qf9Nf5RihzR4VABKl6MQb2";
const call = (uid, action, data = {}) =>
  marketplace.run({
    auth: { uid, token: { admin: uid === owner, email_verified: true } },
    data: { ...data, action },
  });
async function test() {
  const product = db.doc("products/tee"),
    order = db.doc("orders/abc");
  await product.set({
    status: "Pending",
    ownerId: "seller",
    stock: 1,
    stockBySize: { M: 1 },
  });
  const items = [
    { id: "tee", size: "M", quantity: 2 },
    { id: "tee", size: "M", quantity: 1 },
  ];
  await order.set({
    userId: "buyer",
    paymentMethod: "COD",
    paymentStatus: "Pending",
    items,
    sellerId: "seller",
    status: "Placed",
  });
  await assert.rejects(call("other", "cancelCOD", { order: "abc" }));
  await Promise.all(
    [1, 2].map(() => call("buyer", "cancelCOD", { order: "abc" })),
  );
  assert.equal((await product.get()).get("stock"), 4);
  assert.equal((await product.get()).get("status"), "Pending");
  await assert.rejects(call("buyer", "overview"));
  const review = { order: "abc", product: "tee", rating: 5, text: "Fits well" };
  await assert.rejects(call("buyer", "rate", review));
  await order.update({ status: "Delivered" });
  await assert.rejects(call("other", "rate", review));
  await call("buyer", "rate", review);
  assert.equal((await call("buyer", "ratings", review)).length, 0);
  const row = (await call(owner, "overview")).reviews[0];
  await assert.rejects(call("buyer", "moderate", row));
  await call(owner, "moderate", { ...row, publish: true });
  assert.equal((await call("buyer", "ratings", review)).length, 1);
  await call("buyer", "support", { text: "Help" });
  assert.equal(
    (await call("other", "messages", { customer: "buyer" })).length,
    0,
  );
  assert.equal(
    (await call(owner, "messages", { customer: "buyer" })).length,
    1,
  );
  console.log("Marketplace tests passed");
}
test()
  .then(() => db.terminate())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });

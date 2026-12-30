const assert = require("assert");
const { scopeOrders, isRevenueOrder, revenueTotal } = require("../.test-output/services/orderScope.js");

const orders = [
  { id: "1", sellerId: "owner-uid", status: "Delivered", total: 399 },
  { id: "2", sellerId: "luxe-uid", status: "Placed", total: 500 },
  { id: "3", sellerId: "santhiya-uid", status: "Cancelled", total: 999 },
  { id: "4", sellerId: "luxe-uid", status: "Returned", total: 200 },
];
// Owner sees all; seller own only; signed-out none.
assert.deepStrictEqual(scopeOrders(orders, "owner-uid", true).map(o => o.id), ["1", "2", "3", "4"]);
assert.deepStrictEqual(scopeOrders(orders, "luxe-uid", false).map(o => o.id), ["2", "4"]);
assert.deepStrictEqual(scopeOrders(orders, undefined, false), []);
// Revenue excludes cancelled/returned/refunded.
assert.strictEqual(isRevenueOrder({ status: "Cancelled" }), false);
assert.strictEqual(isRevenueOrder({ status: "Delivered" }), true);
assert.strictEqual(revenueTotal(orders), 399);
const { canAdvance, nextOrderStatus } = require("../.test-output/services/orderScope.js");
const flow = ["Placed", "Packed", "Shipped", "Out For Delivery", "Delivered"];
for (const [i, status] of flow.entries()) {
  assert.strictEqual(nextOrderStatus(status), flow[i + 1]);
  for (const target of [...flow, "Cancelled", "Unknown"]) {
    assert.strictEqual(canAdvance(status, target),
      target === flow[i + 1] || (i === 0 && target === "Cancelled"));
  }
}
for (const status of ["Cancelled", "Returned", "Unknown", undefined]) {
  assert.strictEqual(nextOrderStatus(status), undefined);
  assert.strictEqual(canAdvance(status, "Placed"), false);
}
assert.strictEqual(isRevenueOrder({ status: "Placed" }), false);
assert.strictEqual(isRevenueOrder({ status: "Shipped" }), false);
console.log("Order scope checks passed");

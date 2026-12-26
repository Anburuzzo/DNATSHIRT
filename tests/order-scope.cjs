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
assert.strictEqual(revenueTotal(orders), 899);
console.log("Order scope checks passed");

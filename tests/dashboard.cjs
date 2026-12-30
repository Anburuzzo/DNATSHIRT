const assert = require("node:assert/strict");
const { summarize } = require("../.test-output/services/dashboardMetrics");
const now = new Date(2027, 0, 2, 10);
const december = new Date(2026, 11, 31, 23);
const products = [
  { id: "A", name: "Tee", status: "Active", stock: 22, stockBySize: { M: 1, L: 21 } },
  { id: "B", status: "Pending", stock: 0 },
  { id: "C", status: "Out of Stock", stock: 0, stockBySize: { "UK 6": 0 } },
  { id: "D", status: "Rejected", stock: 1 },
  { id: "E", status: "Active", stock: 10 },
];
const tee = { id: "A", name: "Tee", quantity: 2, price: 100 };
const orders = [
  { id: "1", status: "Delivered", total: 200, userId: "x", createdAt: december,
    deliveredAt: { toDate: () => now }, items: [tee] },
  { id: "2", status: "Placed", total: 500, userId: "x", createdAt: now, items: [tee] },
  { id: "3", status: "Cancelled", total: 999, userId: "y", items: [tee] },
  { id: "4", status: "Delivered", total: 100, userId: "y", deliveredAt: december.toISOString() },
  { id: "5", status: "Delivered", total: 75, createdAt: december },
];
const d = summarize(products, orders, now);
assert.equal(d.revenue, 375);
assert.equal(d.today, 200);
assert.equal(d.undated, 1);
assert.deepEqual(d.months.map(m => m.value), [0, 0, 0, 0, 100, 200]);
assert.deepEqual(d.weeks, [0, 0, 0, 300]);
assert.equal(d.customers, 2);
assert.equal(d.recent[0].id, "2");
assert.equal(d.top[0].quantity, 2);
assert.equal(d.pending, 1);
assert.equal(d.placed, 1);
assert.equal(d.fixes, 1);
assert.deepEqual(d.alerts.map(a => [a.k, a.n]), [["UK 6", 0], ["M", 1], ["Total", 10]]);
assert.equal(summarize([], [], now).revenue, 0);
console.log("Dashboard metrics passed");

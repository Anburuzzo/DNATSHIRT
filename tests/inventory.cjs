const assert = require("node:assert/strict");
const {
  groupDemand,
  validateListing,
} = require("../.test-output/services/inventory");
const { receipt } = require("../.test-output/services/receipt");
const line = { id: "tee", size: "M", quantity: 2, price: 499 };
const item = {
  name: "Tee",
  price: 499,
  status: "Active",
  reviewState: "Approved",
  stockBySize: { M: 3, S: 3 },
};
assert.throws(() => groupDemand([{ ...line, quantity: -1 }]));
assert.throws(() => groupDemand([{ ...line, size: "XXXS" }]));
assert.throws(() =>
  validateListing(item, groupDemand([line, line]).get("tee")),
);
assert.doesNotThrow(() =>
  validateListing(item, [line, { ...line, size: "S" }]),
);
for (const patch of [
  { reviewState: "Pending" },
  { status: "Inactive" },
  { price: 599 },
  { stockBySize: { M: 0 } },
  { deletedAt: 1 },
])
  assert.throws(() => validateListing({ ...item, ...patch }, [line]));
const pdf = receipt({
  id: "ORDER",
  status: "Delivered",
  total: 998,
  items: Array(25).fill({ ...line, name: "(cotton) tee" }),
});
assert.match(pdf, /\/Count 2 /);
require("node:fs").writeFileSync(".test-output/receipt.pdf", pdf);
// Shoe sizes (UK 6-11) work like clothing sizes for stock checks.
const shoeLine = { id: "shoe", size: "UK 9", quantity: 1, price: 999 };
assert.doesNotThrow(() =>
  validateListing(
    { name: "Shoe", price: 999, status: "Active", reviewState: "Approved", stockBySize: { "UK 9": 2 } },
    groupDemand([shoeLine]).get("shoe"),
  ),
);
assert.throws(() => groupDemand([{ ...shoeLine, size: "UK 12" }]));
const { normalizeCategory, mergeCategories } = require("../.test-output/utils/categories");
assert.equal(normalizeCategory("  shoes ", ["Shoes"]), "Shoes");
assert.equal(normalizeCategory("Caps"), "Caps");
assert.equal(normalizeCategory("   "), "");
assert.equal(normalizeCategory("x".repeat(31)), "");
assert.deepEqual(mergeCategories(["Casual", "Shoes"], ["caps", "SHOES", "Caps"]), ["Casual", "Shoes", "caps"]);
console.log("Inventory and PDF checks passed");

const { displayOrderNumber } = require("../.test-output/services/orderNumber");
const legacy = { id: "aBCdEfG123456xyz" };
assert.equal(displayOrderNumber(legacy), legacy.id);
assert.equal(displayOrderNumber({...legacy, orderId: "order_payment123"}), legacy.id);
assert.equal(displayOrderNumber({...legacy, orderId: "SN000021"}), "SN000021");
assert.equal(displayOrderNumber({...legacy, orderNumber: " ", orderNo: "000041"}), "000041");
for (const id of ["SN000014", "SN000015"]) {
  assert.equal(displayOrderNumber({id}), id);
  const record = {...legacy, orderNumber: id, total: 100, status: "Placed"};
  assert.equal(displayOrderNumber(record), id);
  assert.ok(receipt(record).includes("Order " + id));
}
console.log("Full order number checks passed");

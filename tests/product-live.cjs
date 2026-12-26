const assert = require("assert");
const { productLiveState, approvedLiveStatus, isStuckApproved } = require("../.test-output/services/productLiveState.js");

// Admin submissions go live immediately.
assert.deepStrictEqual(productLiveState(true, 5), {
  status: "Active",
  reviewState: "Approved",
  checksComplete: true,
});
assert.deepStrictEqual(productLiveState(true, 0), {
  status: "Out of Stock",
  reviewState: "Approved",
  checksComplete: true,
});
// Non-admin sellers still wait for staff review.
assert.deepStrictEqual(productLiveState(false, 5), {
  status: "Pending",
  reviewState: "Pending",
  checksComplete: false,
});
// Approved-but-stuck listings (Manage shows Approved, home shows nothing).
assert.strictEqual(approvedLiveStatus(15), "Active");
assert.strictEqual(approvedLiveStatus(0), "Out of Stock");
assert.strictEqual(isStuckApproved({ status: "Pending", reviewState: "Approved" }), true);
assert.strictEqual(isStuckApproved({ status: "Active", reviewState: "Approved" }), false);
assert.strictEqual(isStuckApproved({ status: "Pending", reviewState: "Pending" }), false);
console.log("Product live-state checks passed");

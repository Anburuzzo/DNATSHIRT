const assert = require("assert");
const { productLiveState } = require("../.test-output/services/productLiveState.js");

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
console.log("Product live-state checks passed");

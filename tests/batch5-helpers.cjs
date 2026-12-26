const assert = require("assert");
const {
  normalizeCouponCode,
  matchesSearch,
  mergeCartItems,
  resolveReturnTo,
} = require("../.test-output/services/storefrontHelpers.js");

// Coupon codes normalise to one canonical form.
assert.strictEqual(normalizeCouponCode("  save 10 "), "SAVE10");
assert.strictEqual(normalizeCouponCode("first-order"), "FIRST-ORDER");
assert.strictEqual(normalizeCouponCode(""), "");
assert.strictEqual(normalizeCouponCode(null), "");

// Search matches name OR category, token by token.
assert.strictEqual(matchesSearch("Black Oversized Tee", "T-Shirts", "black"), true);
assert.strictEqual(matchesSearch("Black Oversized Tee", "T-Shirts", "t-shirts"), true);
assert.strictEqual(matchesSearch("Black Oversized Tee", "Hoodies", "black hoodie"), true);
assert.strictEqual(matchesSearch("Black Oversized Tee", "Hoodies", "white hoodie"), false);
assert.strictEqual(matchesSearch("Black Oversized Tee", "Hoodies", "  "), true);
assert.strictEqual(matchesSearch(null, null, "tee"), false);

// Guest cart merges into the account cart by id + size, capped at stock.
const account = [
  { id: "a", size: "M", quantity: 2, stockBySize: { M: 3 } },
  { id: "b", size: "L", quantity: 1 },
];
const guest = [
  { id: "a", size: "M", quantity: 5, stockBySize: { M: 3 } },
  { id: "a", size: "S", quantity: 1, stockBySize: { S: 0 } },
  { id: "c", size: "UK 9", quantity: 2, stockBySize: { "UK 9": 4 } },
  { id: "bad", size: "M", quantity: 0 },
];
assert.deepStrictEqual(mergeCartItems(account, guest), [
  { id: "a", size: "M", quantity: 3, stockBySize: { M: 3 } },
  { id: "b", size: "L", quantity: 1 },
  { id: "c", size: "UK 9", quantity: 2, stockBySize: { "UK 9": 4 } },
]);
assert.deepStrictEqual(mergeCartItems([], []), []);

// Post-login destinations are allowlisted.
assert.strictEqual(resolveReturnTo("/checkout"), "/checkout");
assert.strictEqual(resolveReturnTo("/cart"), "/cart");
assert.strictEqual(resolveReturnTo(["/orders"]), "/orders");
assert.strictEqual(resolveReturnTo("https://example.com"), "/home");
assert.strictEqual(resolveReturnTo("/admin"), "/home");
assert.strictEqual(resolveReturnTo(undefined), "/home");

console.log("Batch 5 helper checks passed");

const assert = require("assert");
const {
  isStoreOwnerUser,
  canManageProduct,
  scopeManageableProducts,
} = require("../.test-output/services/productScope.js");

// Only the verified owner email manages all products.
assert.strictEqual(isStoreOwnerUser({ email: "anbu9767@gmail.com", emailVerified: true }), true);
assert.strictEqual(isStoreOwnerUser({ email: "anbu9767@gmail.com", emailVerified: false }), false);
assert.strictEqual(isStoreOwnerUser({ email: "luxe@example.com", emailVerified: true }), false);
assert.strictEqual(isStoreOwnerUser(null), false);

const products = [
  { id: "1", ownerId: "owner-uid" },
  { id: "2", ownerId: "luxe-uid" },
  { id: "3", ownerId: "santhiya-uid" },
];
// Owner sees all; seller sees only own; signed-out sees none.
assert.deepStrictEqual(scopeManageableProducts(products, "owner-uid", true).map(p => p.id), ["1", "2", "3"]);
assert.deepStrictEqual(scopeManageableProducts(products, "luxe-uid", false).map(p => p.id), ["2"]);
assert.deepStrictEqual(scopeManageableProducts(products, undefined, false), []);

// Edit/delete: owner any, seller own only.
assert.strictEqual(canManageProduct("luxe-uid", "owner-uid", true), true);
assert.strictEqual(canManageProduct("luxe-uid", "luxe-uid", false), true);
assert.strictEqual(canManageProduct("owner-uid", "luxe-uid", false), false);
assert.strictEqual(canManageProduct("luxe-uid", undefined, false), false);
console.log("Product scope checks passed");

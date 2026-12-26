const assert = require("assert");
const { isValidPhone, isValidPostalCode, exchangeSizesForItem } = require("../.test-output/utils/validation.js");

assert.equal(isValidPhone("9876543210"), true);
assert.equal(isValidPhone("+91 98765 43210"), true);
assert.equal(isValidPhone("+971501234567"), true);
assert.equal(isValidPhone("123"), false);
assert.equal(isValidPhone("abcdefghij"), false);
assert.equal(isValidPhone(""), false);

assert.equal(isValidPostalCode(""), true);
assert.equal(isValidPostalCode(undefined), true);
assert.equal(isValidPostalCode("600001"), true);
assert.equal(isValidPostalCode("12"), false);
assert.equal(isValidPostalCode("@@@"), false);

assert.deepEqual(exchangeSizesForItem("UK 8"), ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"]);
assert.deepEqual(exchangeSizesForItem("M", "Shoes"), ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"]);
assert.deepEqual(exchangeSizesForItem("M", "Casual"), ["XS", "S", "M", "L", "XL", "XXL", "XXXL"]);
assert.deepEqual(exchangeSizesForItem(undefined, undefined), ["XS", "S", "M", "L", "XL", "XXL", "XXXL"]);

console.log("batch6-helpers ok");

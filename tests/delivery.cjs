const assert = require("assert");
const {
  normalizeStorefrontSettings,
  calculateDeliveryCharge,
  paymentAvailability,
} = require("../.test-output/services/delivery.js");

// Flat charge per order, from settings/store shippingCharge.
assert.strictEqual(
  calculateDeliveryCharge(399, { shippingCharge: 50, freeShippingAbove: 0 }),
  50,
);
// No charge configured -> free.
assert.strictEqual(
  calculateDeliveryCharge(399, { shippingCharge: 0, freeShippingAbove: 0 }),
  0,
);
assert.strictEqual(
  calculateDeliveryCharge(399, { shippingCharge: -50, freeShippingAbove: 0 }),
  0,
);
// Free at/above the threshold, charged below it.
assert.strictEqual(
  calculateDeliveryCharge(999, { shippingCharge: 50, freeShippingAbove: 999 }),
  0,
);
assert.strictEqual(
  calculateDeliveryCharge(1000, { shippingCharge: 50, freeShippingAbove: 999 }),
  0,
);
assert.strictEqual(
  calculateDeliveryCharge(998, { shippingCharge: 50, freeShippingAbove: 999 }),
  50,
);
// Threshold of 0 disables free shipping (never "everything free").
assert.strictEqual(
  calculateDeliveryCharge(5000, { shippingCharge: 50, freeShippingAbove: 0 }),
  50,
);
// Empty cart / junk values never carry a charge.
assert.strictEqual(
  calculateDeliveryCharge(0, { shippingCharge: 50, freeShippingAbove: 0 }),
  0,
);
assert.strictEqual(
  calculateDeliveryCharge(NaN, { shippingCharge: 50, freeShippingAbove: 0 }),
  0,
);
assert.strictEqual(
  calculateDeliveryCharge(399, { shippingCharge: NaN, freeShippingAbove: NaN }),
  0,
);

// Missing document/fields: no delivery charge, payment methods stay
// available (only an explicit false disables, matching the backend).
assert.deepStrictEqual(normalizeStorefrontSettings(null), {
  shippingCharge: 0,
  freeShippingAbove: 0,
  cashOnDelivery: undefined,
  onlinePayment: undefined,
});
assert.deepStrictEqual(
  normalizeStorefrontSettings({
    shippingCharge: "50",
    freeShippingAbove: 999,
    cashOnDelivery: false,
    onlinePayment: true,
  }),
  {
    shippingCharge: 50,
    freeShippingAbove: 999,
    cashOnDelivery: false,
    onlinePayment: true,
  },
);

// Payment toggles: explicit false disables; missing field stays enabled.
let availability = paymentAvailability({}, true);
assert.strictEqual(availability.codEnabled, true);
assert.strictEqual(availability.onlineEnabled, true);
assert.strictEqual(availability.defaultMethod, "COD");

availability = paymentAvailability({ cashOnDelivery: false }, true);
assert.strictEqual(availability.codEnabled, false);
assert.strictEqual(availability.onlineEnabled, true);
assert.strictEqual(availability.defaultMethod, "ONLINE");

availability = paymentAvailability({ onlinePayment: false }, true);
assert.strictEqual(availability.codEnabled, true);
assert.strictEqual(availability.onlineEnabled, false);
assert.strictEqual(availability.onlineSettingEnabled, false);
assert.strictEqual(availability.defaultMethod, "COD");

// Both off -> nothing selectable.
availability = paymentAvailability(
  { cashOnDelivery: false, onlinePayment: false },
  true,
);
assert.strictEqual(availability.anyEnabled, false);
assert.strictEqual(availability.defaultMethod, null);

// Missing Razorpay key disables online even when the setting is on,
// without pretending the admin turned it off.
availability = paymentAvailability({ onlinePayment: true }, false);
assert.strictEqual(availability.onlineSettingEnabled, true);
assert.strictEqual(availability.onlineEnabled, false);
assert.strictEqual(availability.defaultMethod, "COD");

availability = paymentAvailability({ cashOnDelivery: false }, false);
assert.strictEqual(availability.anyEnabled, false);
assert.strictEqual(availability.defaultMethod, null);

console.log("Delivery checks passed");

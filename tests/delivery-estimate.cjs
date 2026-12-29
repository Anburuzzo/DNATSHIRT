const assert = require("assert");
const {
  MAX_DELIVERY_DAYS,
  estimatedDeliveryDate,
  formatDeliveryDate,
  deliveryByLabel,
  orderDeliveryLabel,
} = require("../.test-output/utils/deliveryEstimate.js");

assert.strictEqual(MAX_DELIVERY_DAYS, 5);

// 29 Dec 2026 + 5 days = 3 Jan 2027 (month + year rollover).
const from = new Date(2026, 11, 29, 15, 30);
const estimate = estimatedDeliveryDate(from);
assert.strictEqual(estimate.getFullYear(), 2027);
assert.strictEqual(estimate.getMonth(), 0);
assert.strictEqual(estimate.getDate(), 3);
assert.strictEqual(formatDeliveryDate(estimate), "Sun, 3 Jan");
assert.strictEqual(deliveryByLabel(from), "Delivery by Sun, 3 Jan · within 5 days");

// Orders: estimate counts from the real order date, in every stored shape.
assert.strictEqual(
  orderDeliveryLabel("2026-12-29T10:00:00", "Placed"),
  "Estimated delivery by Sun, 3 Jan",
);
assert.strictEqual(
  orderDeliveryLabel({ toDate: () => new Date(2026, 11, 29) }, "Shipped"),
  "Estimated delivery by Sun, 3 Jan",
);
assert.strictEqual(
  orderDeliveryLabel(
    { seconds: Math.floor(new Date(2026, 11, 29, 12).getTime() / 1000) },
    "Out For Delivery",
  ),
  "Estimated delivery by Sun, 3 Jan",
);

// No estimate for finished orders or unreadable dates.
assert.strictEqual(orderDeliveryLabel("2026-12-29T10:00:00", "Delivered"), null);
assert.strictEqual(orderDeliveryLabel("2026-12-29T10:00:00", "Cancelled"), null);
assert.strictEqual(orderDeliveryLabel("2026-12-29T10:00:00", "Returned"), null);
assert.strictEqual(orderDeliveryLabel(null, "Placed"), null);
assert.strictEqual(orderDeliveryLabel("not-a-date", "Placed"), null);

console.log("Delivery estimate checks passed");

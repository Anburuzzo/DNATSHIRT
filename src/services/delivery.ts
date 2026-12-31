// Delivery charge + payment-method availability, from the single source of
// truth: the Firestore `settings/store` document fields `shippingCharge`,
// `freeShippingAbove`, `cashOnDelivery` and `onlinePayment` (edited in
// Admin > Settings). Pure helpers (no Firebase imports) so they are unit
// tested in tests/delivery.cjs; settingsService reads the document and
// ProductCard / Cart / Checkout apply these.

export interface StorefrontSettings {
  shippingCharge: number;
  freeShippingAbove: number;
  // Undefined means the field is missing from the document. Only an
  // explicit `false` disables a payment method (same rule as the payment
  // backend), so a missing field keeps the method available. This differs
  // from the admin defaults (defaultSettings.onlinePayment is false for a
  // brand-new store), which only pre-fill the Admin > Settings switches.
  cashOnDelivery?: boolean;
  onlinePayment?: boolean;
}

function toAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function toOptionalBoolean(value: unknown): boolean | undefined {
  return value === true || value === false ? value : undefined;
}

// Normalise a raw `settings/store` document (or null/undefined when the
// document does not exist yet) for storefront use.
export function normalizeStorefrontSettings(
  data: Record<string, unknown> | null | undefined,
): StorefrontSettings {
  return {
    shippingCharge: toAmount(data?.shippingCharge),
    freeShippingAbove: toAmount(data?.freeShippingAbove),
    cashOnDelivery: toOptionalBoolean(data?.cashOnDelivery),
    onlinePayment: toOptionalBoolean(data?.onlinePayment),
  };
}

// Flat delivery charge per order. Free when there is no charge configured
// (shippingCharge <= 0) or when the items subtotal reaches the
// free-shipping threshold (freeShippingAbove > 0 and subtotal >= it).
// An empty/zero subtotal never carries a delivery charge.
export function calculateDeliveryCharge(
  itemsSubtotal: number,
  settings: Pick<StorefrontSettings, "shippingCharge" | "freeShippingAbove">,
): number {
  const subtotal = toAmount(itemsSubtotal);
  if (subtotal <= 0) return 0;
  const shippingCharge = toAmount(settings?.shippingCharge);
  if (shippingCharge <= 0) return 0;
  const freeShippingAbove = toAmount(settings?.freeShippingAbove);
  if (freeShippingAbove > 0 && subtotal >= freeShippingAbove) return 0;
  return shippingCharge;
}

export function freeDeliveryProgress(subtotal: number, settings: StorefrontSettings | null) {
  if (!settings || !toAmount(subtotal)) return null;
  const target = toAmount(settings.freeShippingAbove);
  if (!target) return null;
  const unlocked = calculateDeliveryCharge(subtotal, settings) === 0;
  return {
    target,
    unlocked,
    remaining: unlocked ? 0 : Math.max(0.01, Math.round((target - subtotal) * 100) / 100),
    percent: unlocked ? 100 : Math.min(99, Math.round(subtotal / target * 100)),
    saved: unlocked ? toAmount(settings.shippingCharge) : 0,
  };
}

export type PaymentMethod = "COD" | "ONLINE";

export interface PaymentAvailability {
  codEnabled: boolean;
  // Online is usable only when the setting allows it AND the Razorpay key
  // is present in this build; keep the two reasons separate so checkout
  // can show the right message.
  onlineSettingEnabled: boolean;
  onlineEnabled: boolean;
  anyEnabled: boolean;
  defaultMethod: PaymentMethod | null;
}

export function paymentAvailability(
  settings: Pick<StorefrontSettings, "cashOnDelivery" | "onlinePayment">,
  razorpayKeyAvailable: boolean,
): PaymentAvailability {
  const codEnabled = settings?.cashOnDelivery !== false;
  const onlineSettingEnabled = settings?.onlinePayment !== false;
  const onlineEnabled = onlineSettingEnabled && razorpayKeyAvailable;
  return {
    codEnabled,
    onlineSettingEnabled,
    onlineEnabled,
    anyEnabled: codEnabled || onlineEnabled,
    defaultMethod: codEnabled ? "COD" : onlineEnabled ? "ONLINE" : null,
  };
}

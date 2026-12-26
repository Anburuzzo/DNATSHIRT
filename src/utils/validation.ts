/** Pure validation helpers (Batch 6) — shared by address, checkout, profile. */

export function normalizePhone(value: string): string {
  return (value || "").trim().replace(/[\s()-]/g, "");
}

/** 7–15 digits, optional leading + (India 10-digit and UAE numbers both fit). */
export function isValidPhone(value: string): boolean {
  return /^\+?\d{7,15}$/.test(normalizePhone(value));
}

/** Optional; when given, 3–10 letters/digits/spaces/hyphens (IN PIN, UAE area). */
export function isValidPostalCode(value?: string | null): boolean {
  const code = (value || "").trim();
  if (!code) return true;
  return /^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(code);
}

export const DRESS_EXCHANGE_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"] as const;
export const SHOE_EXCHANGE_SIZES = ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"] as const;

/** Exchange sizes follow the item: UK size or shoe category -> UK 6–11. */
export function exchangeSizesForItem(
  size?: string | null,
  category?: string | null,
): readonly string[] {
  const isShoe =
    /^UK\s*\d/i.test((size || "").trim()) ||
    /shoe|footwear|sneaker/i.test(category || "");
  return isShoe ? SHOE_EXCHANGE_SIZES : DRESS_EXCHANGE_SIZES;
}

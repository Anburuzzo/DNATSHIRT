// Pure storefront helpers (no Firebase / React Native imports) so they are
// unit tested in tests/batch5-helpers.cjs: coupon code normalising, home
// search matching, guest-cart merging and post-login destinations.

// Coupon codes are case-insensitive on the backend; send one canonical form.
export function normalizeCouponCode(value: unknown): string {
  return String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
}

// Tokenised search: every word must appear in the product name OR its
// category, so "black hoodie" matches a black item in the Hoodies category
// and searching a category name alone lists that category.
export function matchesSearch(
  name: unknown,
  category: unknown,
  query: unknown,
): boolean {
  const tokens = String(query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!tokens.length) return true;
  const haystack = `${String(name ?? "").toLowerCase()} ${String(
    category ?? "",
  ).toLowerCase()}`;
  return tokens.every((token) => haystack.includes(token));
}

export interface CartLine {
  id: string;
  size: string;
  quantity: number;
  stockBySize?: Record<string, unknown>;
  [key: string]: unknown;
}

function cappedQuantity(item: CartLine, quantity: number): number {
  const rawStock = item.stockBySize?.[item.size];
  const stock = Number(rawStock);
  if (rawStock === undefined || !Number.isFinite(stock)) return quantity;
  return Math.min(quantity, Math.max(0, Math.floor(stock)));
}

// Merge the guest cart into the signed-in account cart on sign-in: same
// product id + size quantities add up, capped at the known stock for that
// size (lines capped to zero drop out). Account line fields win; guest-only
// lines keep their guest fields.
export function mergeCartItems(
  accountItems: CartLine[],
  guestItems: CartLine[],
): CartLine[] {
  const merged: CartLine[] = [];
  const add = (item: CartLine) => {
    if (!item?.id || !item.size) return;
    const quantity = Math.floor(Number(item.quantity));
    if (!Number.isSafeInteger(quantity) || quantity <= 0) return;
    const existing = merged.find(
      (line) => line.id === item.id && line.size === item.size,
    );
    if (existing) {
      existing.quantity = cappedQuantity(
        // Prefer whichever line knows the stock for this size.
        existing.stockBySize?.[existing.size] === undefined ? item : existing,
        existing.quantity + quantity,
      );
      return;
    }
    const capped = cappedQuantity(item, quantity);
    if (capped > 0) merged.push({ ...item, quantity: capped });
  };
  (accountItems || []).forEach(add);
  (guestItems || []).forEach(add);
  return merged.filter((line) => line.quantity > 0);
}

// Only these in-app destinations may be honoured after sign-in, so a crafted
// returnTo can never bounce the user somewhere unexpected.
export const RETURN_TO_ALLOWLIST = ["/checkout", "/cart", "/orders", "/home"];

export function resolveReturnTo(value: unknown): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" &&
    RETURN_TO_ALLOWLIST.includes(candidate)
    ? candidate
    : "/home";
}

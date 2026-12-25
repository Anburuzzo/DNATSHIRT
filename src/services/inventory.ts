import { ALL_PRODUCT_SIZES } from "../types/Product";
export type CartLine = {
  id: string;
  price: number;
  size: string;
  quantity: number;
};
export function groupDemand(items: CartLine[]) {
  if (!items.length) throw Error("Your cart is empty.");
  const grouped = new Map<string, CartLine[]>();
  for (const x of items) {
    if (
      !x.id ||
      x.id.includes("/") ||
      !ALL_PRODUCT_SIZES.some((s) => s === x.size) ||
      !Number.isSafeInteger(x.quantity) ||
      x.quantity < 1 ||
      !Number.isFinite(x.price) ||
      x.price <= 0
    )
      throw Error("Invalid cart item. Remove it and add again.");
    const rows = grouped.get(x.id) ?? [];
    rows.push(x);
    grouped.set(x.id, rows);
  }
  return grouped;
}
export function validateListing(
  p: Record<string, any> | undefined,
  lines: CartLine[],
) {
  if (
    !p ||
    p.status !== "Active" ||
    p.deletedAt ||
    (p.reviewState && p.reviewState !== "Approved")
  )
    throw Error("An item is no longer available. Please update your cart.");
  const used: Record<string, number> = {};
  for (const line of lines) {
    if (Number(p.price) !== line.price)
      throw Error(p.name + " changed price. Remove it and add it again.");
    const count = Number(p.stockBySize?.[line.size]);
    used[line.size] = (used[line.size] || 0) + line.quantity;
    if (!Number.isSafeInteger(count) || count < used[line.size])
      throw Error(
        p.name + " · " + line.size + ": insufficient stock. Update your cart.",
      );
  }
}

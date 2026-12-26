// Who may see which orders, and which orders count as revenue.
// Store owner (verified approved admin email) sees every seller's
// orders; a seller sees only orders assigned to them (sellerId == uid).
// Firestore rules enforce the same scope; client queries must match
// the rules or Firestore rejects the whole query.
export function scopeOrders<T extends { sellerId?: string }>(
  orders: T[],
  uid: string | undefined,
  isStoreOwner: boolean,
): T[] {
  if (isStoreOwner) return orders;
  if (!uid) return [];
  return orders.filter((o) => o.sellerId === uid);
}

// Cancelled / returned / refunded orders are not revenue.
const NON_REVENUE = ["cancelled", "returned", "refunded"];
export function isRevenueOrder(order: { status?: string }): boolean {
  return !NON_REVENUE.includes((order.status || "").trim().toLowerCase());
}
export function revenueOrders<T extends { status?: string }>(orders: T[]): T[] {
  return orders.filter(isRevenueOrder);
}
export function revenueTotal(orders: { status?: string; total?: number }[]): number {
  return revenueOrders(orders).reduce((sum, o) => sum + Number(o.total || 0), 0);
}

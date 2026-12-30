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

// Match the dashboard and seller report: only delivered orders count.
export function isRevenueOrder(order: { status?: string }): boolean {
  return order.status === "Delivered";
}

const steps = ["Placed", "Packed", "Shipped", "Out For Delivery", "Delivered"];
export function nextOrderStatus(current?: string): string | undefined {
  const index = steps.indexOf(current ?? "");
  return index < 0 ? undefined : steps[index + 1];
}

export function canAdvance(current: string | undefined, next: string): boolean {
  return next === "Cancelled" ? current === "Placed" :
    !!next && nextOrderStatus(current) === next;
}
export function revenueOrders<T extends { status?: string }>(orders: T[]): T[] {
  return orders.filter(isRevenueOrder);
}
export function revenueTotal(orders: { status?: string; total?: number }[]): number {
  return revenueOrders(orders).reduce((sum, o) => sum + Number(o.total || 0), 0);
}

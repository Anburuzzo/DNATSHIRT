// Display only. Firestore lookups, payments and routing must keep the document ID.
export type OrderIdentity = {
  id: string;
  orderNumber?: unknown;
  orderNo?: unknown;
  orderCode?: unknown;
  orderId?: unknown;
};

export function displayOrderNumber(order: OrderIdentity): string {
  for (const field of [order.orderNumber, order.orderNo, order.orderCode]) {
    if (typeof field === "string" && field.trim()) return field.trim();
    if (typeof field === "number" && Number.isSafeInteger(field) && field > 0) return String(field);
  }
  // An orderId can also be a payment-provider reference.
  if (typeof order.orderId === "string" && /^SN\d+$/i.test(order.orderId.trim())) {
    return order.orderId.trim();
  }
  return order.id;
}

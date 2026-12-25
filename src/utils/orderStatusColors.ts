// Shared order-status chip colors so customer orders, admin orders and
// tracking always show the same color for the same status.
// Packed is warm amber/yellow (never black) so it stands out at a glance.
export type OrderStatusColors = { backgroundColor: string; color: string };

const STATUS_COLORS: Record<string, OrderStatusColors> = {
  pending: { backgroundColor: "#FFF1E6", color: "#9A4A00" },
  placed: { backgroundColor: "#DBEAFE", color: "#1D4ED8" },
  packed: { backgroundColor: "#FEF3C7", color: "#92400E" },
  processing: { backgroundColor: "#FEF3C7", color: "#92400E" },
  shipped: { backgroundColor: "#EDE9FE", color: "#6D28D9" },
  "out for delivery": { backgroundColor: "#FFE4F0", color: "#BE185D" },
  delivered: { backgroundColor: "#DCFCE7", color: "#166534" },
  cancelled: { backgroundColor: "#FEE2E2", color: "#B91C1C" },
  returned: { backgroundColor: "#FEE2E2", color: "#B91C1C" },
};

export function orderStatusColors(status?: string | null): OrderStatusColors {
  const key = (status || "pending").trim().toLowerCase();
  return STATUS_COLORS[key] || STATUS_COLORS.pending;
}

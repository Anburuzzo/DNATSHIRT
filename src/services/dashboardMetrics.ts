import { revenueOrders, revenueTotal } from "./orderScope";
import type { Product } from "../types/Product";

type Sale = Record<string, any> & { id: string; total?: number; status?: string };

export function asDate(value: any): Date | null {
  if (value == null || value === "") return null;
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
}

export function stockAlerts(products: Product[]) {
  return products.flatMap(p => {
    if (!["Active", "Out of Stock"].includes(p.status) ||
        (p.reviewState && p.reviewState !== "Approved")) return [];
    const sizes = Object.entries(p.stockBySize || {});
    const entries: [string, unknown][] = sizes.length ? sizes : [["Total", p.stock]];
    return entries.filter(([, n]) => n != null && Number(n) <= (sizes.length ? 3 : 10))
      .map(([k, n]) => ({ id: p.id, name: p.name, k, n: Number(n) }));
  }).sort((a,b) => a.n - b.n);
}

const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
const month = (d: Date) => d.getFullYear() * 12 + d.getMonth();

export function summarize(products: Product[], orders: Sale[], now = new Date()) {
  const delivered = revenueOrders(orders);
  const alerts = stockAlerts(products);
  const byProduct = new Map<string, { id: string; name: string; quantity: number; revenue: number }>();
  const months = Array.from({ length: 6 }, (_, i) => ({
    label: new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
      .toLocaleString("en-IN", { month: "short" }), value: 0,
  }));
  const weeks = [0, 0, 0, 0];
  let today = 0, undated = 0;
  for (const order of delivered) {
    for (const item of Array.isArray(order.items) ? order.items : []) {
      if (!item?.id || !(Number(item.quantity) > 0)) continue;
      const row = byProduct.get(item.id) || { id: item.id, name: item.name || "Product", quantity: 0, revenue: 0 };
      row.quantity += Number(item.quantity);
      row.revenue += Number(item.quantity) * Number(item.price || 0);
      byProduct.set(item.id, row);
    }
    const date = asDate(order.deliveredAt);
    if (!date) { undated++; continue; }
    const amount = Number(order.total || 0);
    const age = day(now) - day(date);
    if (age < 0) continue;
    if (!age) today += amount;
    if (age < 28) weeks[3 - Math.floor(age / 7)] += amount;
    const i = 5 - (month(now) - month(date));
    if (i >= 0 && i < 6) months[i].value += amount;
  }
  return {
    today, months, weeks, undated, alerts, revenue: revenueTotal(delivered),
    delivered, customers: new Set(orders.map(o => o.userId).filter(Boolean)).size,
    pending: products.filter(p => p.status === "Pending").length,
    fixes: products.filter(p => p.status === "Rejected" || p.status === "Changes requested").length,
    placed: orders.filter(o => o.status === "Placed").length,
    top: [...byProduct.values()].sort((a,b) => b.quantity - a.quantity).slice(0,5),
    recent: [...orders].sort((a,b) => (asDate(b.createdAt)?.getTime() || 0) -
      (asDate(a.createdAt)?.getTime() || 0)).slice(0,5),
  };
}

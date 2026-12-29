// Owner-confirmed delivery promise: maximum 5 days from the order date.
// Every screen derives its date from here so the promise stays consistent.
export const MAX_DELIVERY_DAYS = 5;

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

type DateLike =
  | Date
  | string
  | number
  | { toDate: () => Date }
  | { seconds: number }
  | null
  | undefined;

export const parseOrderDate = (value: DateLike): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "object" && "toDate" in value) {
    date = value.toDate();
  } else if (typeof value === "object" && "seconds" in value) {
    date = new Date(value.seconds * 1000);
  } else {
    date = new Date(value);
  }
  return Number.isNaN(date.getTime()) ? null : date;
};

// Latest delivery date: order date + 5 calendar days (local time).
export const estimatedDeliveryDate = (from: Date = new Date()): Date => {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  date.setDate(date.getDate() + MAX_DELIVERY_DAYS);
  return date;
};

export const formatDeliveryDate = (date: Date): string =>
  `${DAY_NAMES[date.getDay()]}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`;

// Product / checkout, before ordering: "Delivery by Sun, 3 Jan · within 5 days"
export const deliveryByLabel = (from: Date = new Date()): string =>
  `Delivery by ${formatDeliveryDate(estimatedDeliveryDate(from))} · within ${MAX_DELIVERY_DAYS} days`;

// Orders card, after ordering. No estimate once delivered/cancelled/returned,
// or when the order date cannot be read.
export const orderDeliveryLabel = (
  createdAt: DateLike,
  status?: string | null,
): string | null => {
  const normalized = (status || "").trim().toLowerCase();
  if (["delivered", "cancelled", "returned"].includes(normalized)) return null;
  const ordered = parseOrderDate(createdAt);
  if (!ordered) return null;
  return `Estimated delivery by ${formatDeliveryDate(estimatedDeliveryDate(ordered))}`;
};

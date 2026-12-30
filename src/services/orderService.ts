
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
  runTransaction,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "../config/firebase";
import { canAdvance } from "./orderScope";
import { isStoreOwnerUser } from "./productScope";

export type OrderRecord = Record<string, any> & { id: string; status?: string; total?: number };

const PRODUCT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"] as const;

type ProductSize = (typeof PRODUCT_SIZES)[number];

type OrderItem = {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  image?: string;
  size: ProductSize;
};

const groupOrderItems = (items: OrderItem[]) => {
  const grouped: Record<string, Record<string, number>> = {};

  for (const item of items) {
    if (!item.id || !PRODUCT_SIZES.includes(item.size)) {
      throw new Error("Invalid product or size in your cart.");
    }

    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error(`Invalid quantity for ${item.name}.`);
    }

    if (!grouped[item.id]) {
      grouped[item.id] = {};
    }

    grouped[item.id][item.size] =
      (grouped[item.id][item.size] || 0) + item.quantity;
  }

  return grouped;
};

let pendingCOD: { key: string; id: string } | undefined;

// Save order and reduce the selected size stock atomically
export const placeOrderWithStock = async (order: any) => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please log in before placing an order.");
  }

  if (!Array.isArray(order.items) || order.items.length === 0) {
    throw new Error("Your order has no products.");
  }

  const { items, shippingAddress, paymentMethod, razorpayOrderId, razorpayPaymentId, couponCode, expectedAmount } = order;
  const payload = {
    items: items.map(({ id, size, quantity }: OrderItem) => ({ id, size, quantity })),
    shippingAddress,
    paymentMethod,
    razorpayOrderId,
    razorpayPaymentId,
    // Coupon fields ride inside the save-order `order` object (the shape the
    // backend expects) for both COD and online orders; omitted when no
    // coupon was applied so the backend total check stays as before.
    ...(couponCode ? { couponCode, expectedAmount } : {}),
  };
  const checkoutKey = JSON.stringify([user.uid, payload]);
  const token = await user.getIdToken();
  if (paymentMethod === "COD" && pendingCOD?.key !== checkoutKey) {
    pendingCOD = { key: checkoutKey, id: doc(collection(db, "orders")).id };
  }
  const response = await fetch("https://dnatshirt-payment-backend.vercel.app/api/save-order", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ order: payload, requestId: pendingCOD?.id }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success || typeof result.orderId !== "string") {
    throw new Error(result?.message || "Unable to save your order. Please try again.");
  }
  if (pendingCOD?.key === checkoutKey) pendingCOD = undefined;
  return result.orderId as string;
};

// Preserve the legacy API while keeping order and stock changes atomic.
export const saveOrder = async (order: any) => {
  return placeOrderWithStock(order);
};

// Customer-facing order list. Firestore rules must also enforce this ownership
// constraint; client query filters alone are not an authorization boundary.
export const getOrdersForUser = async (userId: string): Promise<OrderRecord[]> => {
  const snapshot = await getDocs(
    query(collection(db, "orders"), where("userId", "==", userId)),
  );

  return snapshot.docs.map((item) => ({
    ...item.data(),
    id: item.id,
  })) as OrderRecord[];
};

// Admin/seller order list: the store owner sees every seller's orders;
// a seller sees only orders assigned to them. Query shape must match
// Firestore rules (owner: all, seller: sellerId == uid).
export const getOrders = async (): Promise<OrderRecord[]> => {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in to view your orders.");
  const snapshot = isStoreOwnerUser(user)
    ? await getDocs(collection(db, "orders"))
    : await getDocs(query(collection(db, "orders"), where("sellerId", "==", user.uid)));

  return snapshot.docs.map((item) => ({
    ...item.data(),
    id: item.id,
  })) as OrderRecord[];
};

// Restore the exact size stock when an order is cancelled.
// Also prevents restoring the same order more than once.
export const cancelOrderAndRestoreStock = async (orderId: string) => {
  const orderRef = doc(db, "orders", orderId);

  await runTransaction(db, async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);

    if (!orderSnapshot.exists()) {
      throw new Error("Order not found.");
    }

    const order = orderSnapshot.data();

    if (order.status === "Cancelled" && order.stockRestored === true) return;
    if (order.stockRestored || !canAdvance(order.status, "Cancelled")) {
      throw new Error("Only placed orders can be cancelled.");
    }

    const groupedItems = groupOrderItems(order.items as OrderItem[]);
    const productIds = Object.keys(groupedItems);

    const productSnapshots = new Map<string, any>();

    // Read all products before writes
    for (const productId of productIds) {
      const productRef = doc(db, "products", productId);
      const snapshot = await transaction.get(productRef);

      if (!snapshot.exists()) {
        throw new Error(
          "A product from this order no longer exists. Stock was not restored."
        );
      }

      productSnapshots.set(productId, snapshot);
    }

    const updates: Array<{
      ref: any;
      stockBySize: Record<string, number>;
      totalStock: number;
      status: string;
    }> = [];

    for (const productId of productIds) {
      const snapshot = productSnapshots.get(productId);
      const product = snapshot.data();

      if (!product.stockBySize) {
        throw new Error(
          `Size-wise stock is missing for ${product.name}. Stock was not restored.`
        );
      }

      const stockBySize = { ...product.stockBySize };

      for (const [size, quantity] of Object.entries(
        groupedItems[productId]
      )) {
        const currentStock = Number(stockBySize[size]);

        if (!Number.isFinite(currentStock)) {
          throw new Error(
            `Stock for size ${size} is not configured for ${product.name}.`
          );
        }

        stockBySize[size] = currentStock + quantity;
      }

      const totalStock = PRODUCT_SIZES.reduce(
        (total, size) => total + Number(stockBySize[size] || 0),
        0
      );

      updates.push({
        ref: doc(db, "products", productId),
        stockBySize,
        totalStock,
        status: product.reviewState && product.reviewState!=="Approved" ? product.reviewState : totalStock > 0 ? "Active" : "Out of Stock",
      });
    }

    for (const item of updates) {
      transaction.update(item.ref, {
        stockBySize: item.stockBySize,
        stock: item.totalStock,
        status: item.status,
      });
    }

    transaction.update(orderRef, {
      status: "Cancelled",
      stockRestored: true,
      cancelledAt: new Date().toISOString(),
    });
  });
};

export const updateOrderStatus = async (
  orderId: string,
  status: string
) => {
  if (status.toLowerCase() === "cancelled") {
    await cancelOrderAndRestoreStock(orderId);
    return;
  }

  const milestone = ({ Shipped: "shippedAt", "Out For Delivery": "outForDeliveryAt", Delivered: "deliveredAt" } as Record<string, string>)[status];
  const ref = doc(db, "orders", orderId);
  await runTransaction(db, async (transaction) => {
    const order = (await transaction.get(ref)).data();
    if (!order) throw new Error("Order not found.");
    if (order.status === status) return;
    if (!canAdvance(order.status, status)) {
      throw new Error("Order changed. Refresh before continuing.");
    }
    transaction.update(ref, {
      status,
      updatedAt: serverTimestamp(),
      ...(milestone && !order[milestone] ? { [milestone]: serverTimestamp() } : {}),
    });
  });
};



import {
  collection,
  getDocs,
  doc,
  updateDoc,
  runTransaction,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "../config/firebase";

export type OrderRecord = Record<string, any> & { id: string };

const PRODUCT_SIZES = ["S", "M", "L", "XL", "XXL", "XXXL"] as const;

type ProductSize = (typeof PRODUCT_SIZES)[number];

type OrderItem = {
  id: string;
  name: string;
  price: number;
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

// Save order and reduce the selected size stock atomically
export const placeOrderWithStock = async (order: any) => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please log in before placing an order.");
  }

  if (!Array.isArray(order.items) || order.items.length === 0) {
    throw new Error("Your order has no products.");
  }

  const groupedItems = groupOrderItems(order.items as OrderItem[]);

  const productIds = Object.keys(groupedItems);

  // Keep online-payment retries tied to the same order while order documents
  // use a readable sequential ID.
  const paymentId = order.paymentMethod === "ONLINE"
    ? String(order.razorpayPaymentId || "")
    : "";
  if (order.paymentMethod === "ONLINE" && !paymentId) {
    throw new Error("Verified payment details are missing.");
  }
  if (paymentId.includes("/")) {
    throw new Error("Invalid payment reference.");
  }

  const orderId = await runTransaction(db, async (transaction) => {
    const counterRef = doc(db, "counters", "orderSequence");
    const paymentRef = paymentId
      ? doc(db, "orderPayments", paymentId)
      : null;

    if (paymentRef) {
      const paymentSnapshot = await transaction.get(paymentRef);
      if (paymentSnapshot.exists()) {
        const existingPayment = paymentSnapshot.data();
        if (existingPayment.userId !== user.uid) {
          throw new Error("This payment is already linked to another account.");
        }
        return existingPayment.orderId as string;
      }
    }

    const counterSnapshot = await transaction.get(counterRef);
    const productSnapshots = new Map<string, any>();

    // Read all products before validating stock or writing anything.
    for (const productId of productIds) {
      const productRef = doc(db, "products", productId);
      const snapshot = await transaction.get(productRef);

      if (!snapshot.exists()) {
        throw new Error("A product in your cart no longer exists.");
      }

      productSnapshots.set(productId, snapshot);
    }

    // Validate all sizes and calculate stock changes.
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
          `${product.name} has no size-wise stock configured. Please contact the store.`
        );
      }

      const stockBySize = { ...product.stockBySize };
      const requestedSizes = groupedItems[productId];

      for (const [size, quantity] of Object.entries(requestedSizes)) {
        const availableStock = Number(stockBySize[size]);

        if (!Number.isFinite(availableStock)) {
          throw new Error(
            `Stock for size ${size} is not configured for ${product.name}.`
          );
        }

        if (availableStock < quantity) {
          throw new Error(
            `Only ${availableStock} item(s) available in size ${size} for ${product.name}.`
          );
        }

        stockBySize[size] = availableStock - quantity;
      }

      const totalStock = PRODUCT_SIZES.reduce(
        (total, size) => total + Number(stockBySize[size] || 0),
        0
      );

      updates.push({
        ref: doc(db, "products", productId),
        stockBySize,
        totalStock,
        status: totalStock > 0 ? "Active" : "Out of Stock",
      });
    }

    const storedSequence = Number(counterSnapshot.data()?.lastOrderNumber || 0);
    let nextSequence = Number.isSafeInteger(storedSequence) && storedSequence > 0
      ? storedSequence + 1
      : 1;
    let candidateId = `SN${String(nextSequence).padStart(6, "0")}`;
    let candidateRef = doc(db, "orders", candidateId);
    let candidateSnapshot = await transaction.get(candidateRef);

    // Skip IDs already used by an earlier order if this counter is being
    // introduced into a project that already has orders.
    while (candidateSnapshot.exists()) {
      nextSequence += 1;
      candidateId = `SN${String(nextSequence).padStart(6, "0")}`;
      candidateRef = doc(db, "orders", candidateId);
      candidateSnapshot = await transaction.get(candidateRef);
    }
    const sequence = nextSequence;

    // Rebuild item details and total from current product records.
    const orderItems = order.items.map((item: OrderItem) => {
      const product = productSnapshots.get(item.id).data();
      const price = Number(product.price);
      if (!Number.isFinite(price) || price < 0) {
        throw new Error(`A valid price is missing for ${product.name}.`);
      }
      return {
        id: item.id,
        name: String(product.name || item.name),
        price,
        quantity: item.quantity,
        image: product.image || "",
        size: item.size,
      };
    });
    const authoritativeTotal = orderItems.reduce(
      (total: number, item: OrderItem) => total + item.price * item.quantity,
      0,
    );

    // Save the ID sequence, stock, order, and payment mapping atomically.
    for (const item of updates) {
      transaction.update(item.ref, {
        stockBySize: item.stockBySize,
        stock: item.totalStock,
        status: item.status,
      });
    }

    transaction.set(counterRef, {
      lastOrderNumber: sequence,
      updatedAt: new Date().toISOString(),
    });
    transaction.set(candidateRef, {
      ...order,
      orderNumber: candidateId,
      items: orderItems,
      total: authoritativeTotal,
      userId: user.uid,
      stockRestored: false,
    });

    if (paymentRef) {
      transaction.set(paymentRef, {
        orderId: candidateId,
        userId: user.uid,
      });
    }

    return candidateId;
  });

  return orderId;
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

// Admin screens use this collection-wide query and must be protected by rules.
export const getOrders = async (): Promise<OrderRecord[]> => {
  const snapshot = await getDocs(collection(db, "orders"));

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

    if (order.stockRestored === true) {
      return;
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
        status: totalStock > 0 ? "Active" : "Out of Stock",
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

  await updateDoc(doc(db, "orders", orderId), {
    status,
  });
};


import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  runTransaction,
} from "firebase/firestore";

import { db } from "../config/firebase";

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
  if (!Array.isArray(order.items) || order.items.length === 0) {
    throw new Error("Your order has no products.");
  }

  const groupedItems = groupOrderItems(order.items as OrderItem[]);

  const productIds = Object.keys(groupedItems);

  const orderRef = doc(collection(db, "orders"));

  await runTransaction(db, async (transaction) => {
    const productSnapshots = new Map<string, any>();

    // Read every product before making any writes
    for (const productId of productIds) {
      const productRef = doc(db, "products", productId);
      const snapshot = await transaction.get(productRef);

      if (!snapshot.exists()) {
        throw new Error("A product in your cart no longer exists.");
      }

      productSnapshots.set(productId, snapshot);
    }

    // Validate all sizes and calculate stock changes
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

    // All products passed validation. Now update stock.
    for (const item of updates) {
      transaction.update(item.ref, {
        stockBySize: item.stockBySize,
        stock: item.totalStock,
        status: item.status,
      });
    }

    // Save the order in the same transaction
    transaction.set(orderRef, {
      ...order,
      items: order.items.map((item: OrderItem) => ({
        id: item.id,
        name: item.name,
        price: Number(item.price),
        quantity: item.quantity,
        image: item.image || "",
        size: item.size,
      })),
      stockRestored: false,
    });
  });

  return orderRef.id;
};

// Existing function retained for other code that may use it.
// Do not use this for checkout; use placeOrderWithStock instead.
export const saveOrder = async (order: any) => {
  return await addDoc(collection(db, "orders"), order);
};

export const getOrders = async () => {
  const snapshot = await getDocs(collection(db, "orders"));

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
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

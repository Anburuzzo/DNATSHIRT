import { displayOrderNumber } from "../services/orderNumber";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { collection, limit, onSnapshot, orderBy, query, where, type DocumentData } from "firebase/firestore";
import { db } from "../config/firebase";
import { AuthContext } from "./AuthContext";

const milestones = ["Shipped", "Out For Delivery", "Delivered"] as const;
const milestoneDates = { Shipped: "shippedAt", "Out For Delivery": "outForDeliveryAt", Delivered: "deliveredAt" } as const;

export type OrderUpdate = {
  id: string;
  orderId: string;
  orderNumber: string;
  seller: boolean;
  title: string;
  time: number;
};

type Updates = { items: OrderUpdate[]; loading: boolean; error: string };
const initial: Updates = { items: [], loading: true, error: "" };
const UpdatesContext = createContext(initial);

function time(value: unknown): number {
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") return value.toMillis();
  const result = typeof value === "number" ? value : typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(result) ? result : 0;
}

function updatesForOrder(orderId: string, order: DocumentData, seller: boolean): OrderUpdate[] {
  const orderNumber = displayOrderNumber({ ...order, id: orderId });
  const createdAt = time(order.createdAt ?? order.date);
  if (seller) return [{ id: "seller:" + orderId, orderId, orderNumber, seller, title: "New order", time: createdAt }];
  const delivery = milestones.flatMap((status) => {
    const timestamp = time(order[milestoneDates[status]]);
    if (!timestamp && order.status !== status) return [];
    return [{ id: orderId + ":" + status, orderId, orderNumber, seller, title: "Order " + status.toLowerCase(), time: timestamp || time(order.updatedAt) || createdAt }];
  });
  return delivery.length ? delivery : [{ id: orderId + ":summary", orderId, orderNumber, seller, title: "Order " + (order.status || "placed"), time: time(order.updatedAt) || createdAt }];
}

export function openOrderUpdate(update: OrderUpdate) {
  if (update.seller) router.push({ pathname: "/admin/orders", params: { orderId: update.orderId } });
  else router.push({ pathname: "/tracking/[id]", params: { id: update.orderId } });
}

export const useOrderUpdates = () => useContext(UpdatesContext);

export default function OrderUpdatesProvider({ children }: { children: ReactNode }) {
  const { user, accountType, loading } = useContext(AuthContext);
  const uid: string | undefined = !loading ? user?.uid : undefined;
  const admin = accountType === "admin";
  const [buyerResult, setBuyerResult] = useState<{ uid: string; result: Updates }>();
  const [sellerResult, setSellerResult] = useState<{ uid: string; result: Updates }>();
  const [lastAlert, setLastAlert] = useState<{ uid: string; update: OrderUpdate }>();
  const buyerUpdates = uid && buyerResult?.uid === uid ? buyerResult.result : { ...initial, loading: Boolean(uid) || loading };
  const sellerUpdates = uid && sellerResult?.uid === uid ? sellerResult.result : initial;
  const alert = uid && lastAlert?.uid === uid && (admin || !lastAlert.update.seller) ? lastAlert.update : undefined;
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!uid) return;
    const accountId = uid;
    function listen(seller: boolean, setUpdates: (updates: Updates) => void) {
      let known: Set<string> | undefined;
      return onSnapshot(query(
        collection(db, "orders"),
        where(seller ? "sellerId" : "userId", "==", accountId),
        orderBy("createdAt", "desc"),
        limit(100),
      ), { includeMetadataChanges: true }, (snapshot) => {
        const items = snapshot.docs.flatMap((order) => updatesForOrder(order.id, order.data(), seller))
          .sort((a, b) => b.time - a.time);
        setUpdates({ items, loading: false, error: "" });
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
        const newest = known && items.find((item) => !item.id.endsWith(":summary") && !known?.has(item.id));
        known = new Set(items.map((item) => item.id));
        if (newest) setLastAlert({ uid: accountId, update: newest });
      }, () => setUpdates({ items: [], loading: false, error: "Order updates could not be loaded." }));
    }

    const unsubscribeBuyer = listen(false, (result) => setBuyerResult({ uid: accountId, result }));
    const unsubscribeSeller = admin ? listen(true, (result) => setSellerResult({ uid: accountId, result })) : undefined;
    return () => { unsubscribeBuyer(); unsubscribeSeller?.(); };
  }, [uid, admin]);

  useEffect(() => {
    if (!alert) return;
    const timeout = setTimeout(() => setLastAlert(undefined), 8000);
    return () => clearTimeout(timeout);
  }, [alert]);

  const items = [...buyerUpdates.items, ...(uid && admin ? sellerUpdates.items : [])].sort((a, b) => b.time - a.time);
  return <UpdatesContext.Provider value={{
    items,
    loading: buyerUpdates.loading || (Boolean(uid) && admin && sellerUpdates.loading),
    error: buyerUpdates.error || (admin ? sellerUpdates.error : ""),
  }}>
    {children}
    {alert && <View style={[styles.alert, { top: insets.top + 8 }]}>
      <Pressable accessibilityRole="button" style={styles.message} onPress={() => { setLastAlert(undefined); openOrderUpdate(alert); }}>
        <Text style={styles.title}>{alert.title}</Text>
        <Text style={styles.detail}>{alert.orderNumber} · Tap to view</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss order alert" hitSlop={8} onPress={() => setLastAlert(undefined)}>
        <Text style={styles.dismiss}>×</Text>
      </Pressable>
    </View>}
  </UpdatesContext.Provider>;
}

const styles = StyleSheet.create({
  alert: { position: "absolute", zIndex: 50, elevation: 8, left: 12, right: 12, backgroundColor: "#111827", borderRadius: 14, flexDirection: "row", alignItems: "center", padding: 14 },
  message: { flex: 1 },
  title: { color: "#fff", fontSize: 15, fontWeight: "700" },
  detail: { color: "#d1d5db", fontSize: 13, marginTop: 3 },
  dismiss: { color: "#fff", fontSize: 25, paddingHorizontal: 6 },
});

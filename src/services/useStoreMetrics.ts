import { useCallback, useContext, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { collection, getCountFromServer, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../config/firebase";
import { AuthContext } from "../context/AuthContext";
import type { Product } from "../types/Product";
import type { OrderRecord } from "./orderService";
import { isStoreOwnerUser } from "./productScope";
import { summarize } from "./dashboardMetrics";

type Snapshot = {
  key: string; orders?: OrderRecord[]; products?: Product[];
  approved?: number | null; error?: boolean;
};

export function useStoreMetrics(includeDirectory = false) {
  const { user, accountType, loading } = useContext(AuthContext);
  const uid: string | undefined = !loading && accountType === "admin" ? user?.uid : undefined;
  const owner = !!uid && isStoreOwnerUser(user);
  const [attempt, setAttempt] = useState(0);
  const [snapshot, update] = useState<Snapshot>();
  const [today, setToday] = useState(new Date());
  const key = JSON.stringify([uid, owner, attempt]);
  useFocusEffect(useCallback(() => {
    if (!uid) return;
    let active = true;
    update({ key });
    setToday(new Date());
    const timer = setInterval(() => {
      const now = new Date();
      setToday(old => old.toDateString() === now.toDateString() ? old : now);
    }, 60000);
    const receive = (fields: Partial<Snapshot>) => {
      if (active) update(old => old?.key === key && !old.error ? { ...old, ...fields } : old);
    };
    const fail = () => { if (active) update({ key, error: true }); };
    let waiting = setTimeout(fail, 15000);
    let stockReady = false;
    let salesReady = false;
    const checkReady = () => {
      clearTimeout(waiting);
      if (!stockReady || !salesReady) waiting = setTimeout(fail, 15000);
    };
    const scoped = (name: string, field: string) => {
      const ref = collection(db, name);
      return owner ? query(ref) : query(ref, where(field, "==", uid));
    };
    const stopProducts = onSnapshot(scoped("products", "ownerId"), { includeMetadataChanges: true }, snap => {
      stockReady = !snap.metadata.fromCache;
      checkReady();
      receive({ products: snap.metadata.fromCache ? undefined :
        snap.docs.map(d => ({ ...d.data(), id: d.id } as Product)) });
    }, fail);
    const stopOrders = onSnapshot(scoped("orders", "sellerId"), { includeMetadataChanges: true }, snap => {
      salesReady = !snap.metadata.fromCache;
      checkReady();
      receive({ orders: snap.metadata.fromCache ? undefined :
        snap.docs.map(d => ({ ...d.data(), id: d.id } as OrderRecord)) });
    }, fail);
    if (includeDirectory && owner) {
      getCountFromServer(query(collection(db, "adminRequests"), where("status", "==", "approved")))
        .then(result => receive({ approved: result.data().count }))
        .catch(() => receive({ approved: null }));
    }
    return () => { active = false; clearTimeout(waiting); clearInterval(timer); stopOrders(); stopProducts(); };
  }, [key, owner, uid, includeDirectory]));
  const current = snapshot?.key === key && uid ? snapshot : undefined;
  const data = useMemo(() => current?.products && current.orders ? {
    products: current.products, orders: current.orders, ...summarize(current.products, current.orders, today),
  } : undefined, [current?.products, current?.orders, today]);
  return { owner, data, approved: current?.approved, error: !!current?.error,
    retry: () => setAttempt(i => i + 1) };
}

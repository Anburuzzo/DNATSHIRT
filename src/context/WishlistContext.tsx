import { createContext, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthContext } from "./AuthContext";

export const WishlistContext = createContext<any>(null);
import { showPremiumAlert } from "../components/PremiumDialog";
type Saved = { id: string };
let writes = Promise.resolve();

export default function WishlistProvider({ children }: any) {
  const { user } = useContext(AuthContext);
  const uid = user?.uid;
  const key = uid ? "wishlist:v1:" + uid : "";
  const [items, setItems] = useState<Saved[]>([]);
  const [loaded, setLoaded] = useState<string | null>(null);
  const ready = loaded === key;
  const current = useRef<Saved[]>([]);
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    current.current = [];
    setItems([]);
    setLoaded(null);
    setFailed(false);
    if (!key) {
      setLoaded(key);
      return;
    }
    let live = true;
    setFailed(false);
    writes
      .then(() => AsyncStorage.getItem(key))
      .then((raw) => {
        if (!live) return;
        const ids = JSON.parse(raw || "[]");
        if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string"))
          throw Error();
        current.current = Array.from(new Set<string>(ids), (id) => ({ id }));
        setItems(current.current);
        setLoaded(key);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [key, attempt]);
  function toggleWishlist(product: Saved) {
    if (!ready) {
      if (failed) retry((n) => n + 1);
      showPremiumAlert("Loading wishlist", "Please try again in a moment.");
      return;
    }
    const prev = current.current;
    const next = prev.some((x) => x.id === product.id)
      ? prev.filter((x) => x.id !== product.id)
      : [...prev, { id: product.id }];
    current.current = next;
    setItems(next);
    if (key)
      writes = writes
        .then(() =>
          AsyncStorage.setItem(key, JSON.stringify(next.map((x) => x.id))),
        )
        .catch(() =>
          showPremiumAlert("Wishlist", "Could not save changes on this device."),
        );
  }
  return (
    <WishlistContext.Provider
      value={{
        wishlistItems: ready ? items : [],
        wishlistCount: ready ? items.length : 0,
        toggleWishlist,
        ready,
        failed,
        retry: () => retry((n) => n + 1),
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

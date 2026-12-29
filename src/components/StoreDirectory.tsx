import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { router } from "expo-router";
import { db } from "../config/firebase";
import type { Product } from "../types/Product";

export type Shop = { id: string; name: string; logo: string; banner: string; description: string };
const photo = (url: unknown) => typeof url === "string" &&
  url.startsWith("https://res.cloudinary.com/ues5tn61/image/upload/") ? url : "";

export function useDirectory(products: Product[], scope?: string, attempt = 0) {
  const [profiles, setProfiles] = useState<Shop[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => onSnapshot(query(collection(db, "sellerProfiles"), where("published", "==", true)), snap => {
    const rows: Shop[] = [];
    snap.forEach(record => {
      const data = record.data();
      if (typeof data.storeName !== "string" || !data.storeName.trim()) return;
      rows.push({ id: record.id, name: data.storeName.trim().slice(0, 60), logo: photo(data.logo),
        banner: photo(data.banner), description: typeof data.description === "string" ? data.description.slice(0, 500) : "" });
    });
    setProfiles(rows.sort((a,b) => a.name.localeCompare(b.name)));
    setFailed(false);
  }, () => setFailed(true)), [attempt]);
  const shops = useMemo(() => {
    const ids = new Set(products.map(p => p.ownerId));
    return (profiles || []).filter(s => ids.has(s.id) && (!scope || scope === s.id));
  }, [products, profiles, scope]);
  return { shops, profiles, pending: !profiles && !failed, failed };
}

export function Logo({ shop }: { shop: Shop }) {
  const initials = shop.name.split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join("").toUpperCase();
  return shop.logo ? <Image source={{ uri: shop.logo }} style={styles.logo} /> :
    <View style={styles.logo}><Text style={styles.title}>{initials}</Text></View>;
}

export function ShopTile({ shop }: { shop: Shop }) {
  return <Pressable accessibilityRole="button" style={styles.tile}
    onPress={() => router.push({ pathname: "/shops", params: { seller: shop.id } })}>
    <Logo shop={shop} />
    <Text numberOfLines={2} style={styles.name}>{shop.name}</Text>
  </Pressable>;
}

export function StoreRow({ products, scope }: { products: Product[]; scope?: string }) {
  const { shops, failed } = useDirectory(products, scope);
  if (failed || !shops.length) return null;
  return <View>
    <View style={styles.row}>
      <Text style={styles.title}>Shop by Store</Text>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push("/shops")}>
        <Text style={{ color: "#BD3044", fontWeight: "700" }}>See all</Text>
      </Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {shops.slice(0, 10).map(shop => <ShopTile shop={shop} key={shop.id} />)}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  title: { color: "#0B1226", fontWeight: "900", fontSize: 21 },
  tile: { alignItems: "center", width: 108, padding: 9, marginRight: 9, marginBottom: 6,
    borderRadius: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: "#ECE5E2", gap: 7 },
  logo: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#FFE8D6",
    alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  name: { textAlign: "center", fontWeight: "700", color: "#0B1226", fontSize: 13 },
});

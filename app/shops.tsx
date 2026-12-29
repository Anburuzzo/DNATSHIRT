import { useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../src/config/firebase";
import { AuthContext } from "../src/context/AuthContext";
import { storefrontSellerId } from "../src/services/productScope";
import { watchAvailableProducts } from "../src/services/productService";
import type { Product } from "../src/types/Product";
import ProductCard from "../src/components/ProductCard";
import BottomNavigation from "../src/components/BottomNavigation";
import { Logo, ShopTile, useDirectory, type Shop } from "../src/components/StoreDirectory";

function StoreHeader({ shop, count, uid }: { shop: Shop; count: number; uid?: string }) {
  const [following, setFollowing] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const ref = useMemo(() => uid ? doc(db, "users", uid, "followedStores", shop.id) : null, [uid, shop.id]);
  useEffect(() => {
    if (!ref) return;
    return onSnapshot(ref, snap => setFollowing(snap.exists()), () => setError(true));
  }, [ref]);
  async function toggle() {
    if (!ref) return router.push("/login");
    if (busy || following === undefined) return;
    setBusy(true);
    try {
      if (following) await deleteDoc(ref);
      else await setDoc(ref, { sellerId: shop.id, followedAt: serverTimestamp() });
    } catch {
      Alert.alert("Could not update following", "Please try again.");
    } finally { setBusy(false); }
  }
  return <>
    {shop.banner ? <Image source={{ uri: shop.banner }} style={s.banner} /> :
      <View style={[s.banner, { height: 85 }]} />}
    <View style={{ marginTop: -34, marginLeft: 14 }}><Logo shop={shop} /></View>
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={s.title}>{shop.name}</Text>
        <Text style={s.muted}>{count} {count === 1 ? "product" : "products"}</Text>
      </View>
      {uid !== shop.id && <Pressable accessibilityRole="button" onPress={toggle}
        disabled={busy || (!!uid && following === undefined)} style={s.follow}>
        <Text style={s.action}>{error ? "Unavailable" : busy || (uid && following === undefined) ? "…" : following ? "Following" : "Follow"}</Text>
      </Pressable>}
    </View>
    {!!shop.description && <Text style={s.muted}>{shop.description}</Text>}
  </>;
}

export default function Shops() {
  const params = useLocalSearchParams<{ seller?: string }>();
  const seller = typeof params.seller === "string" ? params.seller : undefined;
  const { user, accountType, loading } = useContext(AuthContext);
  const scope = storefrontSellerId(accountType, user);
  const [products, setProducts] = useState<Product[]>();
  const [failed, setFailed] = useState(false);
  const [category, select] = useState("All");
  const [lowFirst, sort] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (loading) return;
    setFailed(false);
    setProducts(undefined);
    return watchAvailableProducts(setProducts, () => setFailed(true), scope);
  }, [scope, loading, attempt]);
  const { shops, pending, failed: directoryError } = useDirectory(products || [], scope, attempt);
  const shop = shops.find(item => item.id === seller);
  const items = (products || []).filter(item => shop && item.ownerId === shop.id);
  const categories = ["All", ...new Set(items.map(item => item.category).filter(c => c && c !== "All"))];
  const current = categories.includes(category) ? category : "All";
  const visible = items.filter(item => current === "All" || item.category === current);
  if (lowFirst) visible.sort((a, b) => a.price - b.price);
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  }
  async function share() {
    if (!shop) return;
    try {
      await Share.share({ message: shop.name + " on DNA TSHIRT\ndnatshirt://shops?seller=" + encodeURIComponent(shop.id) });
    } catch { Alert.alert("Unable to share store"); }
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
    <View style={[s.row, { paddingHorizontal: 16 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={back}>
        <Ionicons name="arrow-back" size={25} color="#0B1226" />
      </Pressable>
      <Text numberOfLines={1} style={[s.title, { flex: 1, textAlign: "center", fontSize: 19 }]}>{shop?.name || "Shop by Store"}</Text>
      {shop ? <Pressable accessibilityRole="button" accessibilityLabel="Share store" hitSlop={12} onPress={share}>
        <Ionicons name="share-outline" size={25} color="#0B1226" />
      </Pressable> : <View style={{ width: 25 }} />}
    </View>
    {failed || directoryError ?
      <Pressable style={s.center} onPress={() => retry(i => i + 1)}><Text style={s.action}>Could not load stores. Tap to retry</Text></Pressable>
      : loading || !products || pending ? <ActivityIndicator style={s.center} accessibilityLabel="Loading stores" />
      : !seller ? <ScrollView contentContainerStyle={s.directory}>
        {shops.map(item => <ShopTile key={item.id} shop={item} />)}
        {!shops.length && <Text style={s.muted}>No stores available yet.</Text>}
      </ScrollView>
      : !shop ? <View style={s.center}><Text style={s.muted}>This store has no available products.</Text></View>
      : <FlatList data={visible} keyExtractor={item => item.id} numColumns={2}
        columnWrapperStyle={{ justifyContent: "space-between" }} contentContainerStyle={{ padding: 16, paddingBottom: 115 }}
        ListHeaderComponent={<View>
          <StoreHeader key={shop.id + ":" + (user?.uid || "")} shop={shop} count={items.length} uid={user?.uid} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 15 }}>
            {categories.map(c => <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: c === current }}
              onPress={() => select(c)} style={[s.chip, current === c && { backgroundColor: "#0B1226" }]}>
              <Text style={{ color: current === c ? "#fff" : "#0B1226", fontWeight: "700" }}>{c}</Text>
            </Pressable>)}
          </ScrollView>
          <View style={s.row}>
            <Text style={[s.title, { fontSize: 18, flex: 1 }]}>Store products</Text>
            <Pressable hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: lowFirst }} onPress={() => sort(!lowFirst)}>
              <Text style={s.action}>{lowFirst ? "Lowest first ✓" : "Price ↑"}</Text>
            </Pressable>
          </View>
        </View>}
        renderItem={({ item }) => <ProductCard item={item} photoFirst />} />}
    <BottomNavigation />
  </SafeAreaView>;
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 14 },
  directory: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", paddingVertical: 16, paddingBottom: 115 },
  title: { fontSize: 22, fontWeight: "900", color: "#0B1226", lineHeight: 27, },
  banner: { width: "100%", height: 165, borderRadius: 18, backgroundColor: "#FFE8D6" },
  muted: { fontSize: 14, lineHeight: 20, color: "#596170" },
  follow: { borderRadius: 14, borderWidth: 1, borderColor: "#BD3044", paddingVertical: 10, paddingHorizontal: 16 },
  action: { color: "#BD3044", fontWeight: "800", fontSize: 14, lineHeight: 18, },
  chip: { borderRadius: 22, backgroundColor: "#F1F2F5", paddingHorizontal: 18, paddingVertical: 11 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});

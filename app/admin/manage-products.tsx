import React, { useCallback, useContext, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../src/config/firebase";
import { AuthContext } from "../../src/context/AuthContext";
import { getManageableProducts, deleteProduct } from "../../src/services/productService";
import AdminProductCard, {
  inventory,
} from "../../src/components/AdminProductCard";
import type { Product } from "../../src/types/Product";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";

const filters = ["All","Pending","Approved","Changes requested","Rejected", "In stock", "Low stock", "Out of stock"] as const;
import { showPremiumAlert } from "../../src/components/PremiumDialog";
export default function AdminProducts() {
  const { user } = useContext(AuthContext);
  const uid: string = user.uid;
  return <Catalog key={uid} uid={uid} />;
}

function Catalog({ uid }: { uid: string }) {
  const [shop, setShop] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const request = useRef(0);
  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError(false);
    try {
      const data = await getManageableProducts();
      if (request.current === id) setProducts(data);
    } catch {
      if (request.current === id) setError(true);
    } finally {
      if (request.current === id) setLoading(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
      const stop = onSnapshot(
        doc(db, "sellerConversations", uid),
        (snapshot) => {
          const name = snapshot.data()?.shopName;
          setShop(typeof name === "string" ? name.trim() : "");
        },
        () => setShop(""),
      );
      return () => {
        request.current++;
        stop();
      };
    }, [load, uid]),
  );

  function confirmDelete(item: Product) {
    showPremiumAlert(
      "Delete product?",
      "Remove “" + item.name + "” from your store? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteProduct(item.id);
              setProducts((current) => current.filter((p) => p.id !== item.id));
              await load();
            } catch {
              showPremiumAlert(
                "Could not delete product",
                "Check your connection and try again.",
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  }

  const query = search.trim().toLowerCase();
  let low = 0,
    out = 0;
  const visible = products.filter((item) => {
    const { status } = inventory(item);
    if (status === "Low stock") low++;
    if (status === "Out of stock") out++;
    return (
      (filter === "All" || status === filter || item.reviewState===filter) &&
      [item.name, item.category, item.sellerName, item.sellerEmail].some((value) =>
        (value || "").toLowerCase().includes(query),
      )
    );
  });
  const stats = [
    ["Total products", products.length, "#14161A"],
    ["Low stock", low, "#A65502"],
    ["Out of stock", out, "#BE2436"],
  ] as const;
  return (
    <GradientBackground>
    <SafeAreaView style={s.page}>
      <View style={s.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={s.icon}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/admin")
          }
        >
          <Ionicons name="arrow-back" size={22} color="#0B1226" />
        </Pressable>
        <View style={{ flex: 1 }}>
          {!!shop && (
            <Text style={s.shop} numberOfLines={1}>
              {shop}
            </Text>
          )}
          <Text numberOfLines={1} style={s.title}>Manage Products</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add product"
          onPress={() => router.push("/add-product")}
        >
          <LinearGradient
            colors={["#FF8A3D", "#FF3D8A"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={s.add}
          >
            <Ionicons name="add" size={19} color="white" />
            <Text style={s.white}>Add</Text>
          </LinearGradient>
        </Pressable>
      </View>
      <FlatList
        contentContainerStyle={s.body}
        data={visible}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={loading && products.length > 0}
        onRefresh={load}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 12 }}>
            <View style={s.stats}>
              {stats.map(([label, n, color], i) => (
                <View key={label} style={[s.metric, i > 0 && s.divider]}>
                  <Text style={[s.number, { color }]}>
                    {products.length === 0 && (loading || error) ? "—" : n}
                  </Text>
                  <Text style={s.caption}>{label}</Text>
                </View>
              ))}
            </View>
            <View style={s.search}>
              <Ionicons name="search" size={20} color="#616671" />
              <TextInput
                style={s.input}
                accessibilityLabel="Search products"
                placeholder="Search name, category or seller"
                placeholderTextColor="#696E78"
                autoCorrect={false}
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
              />
              {!!search && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  style={s.icon}
                  onPress={() => setSearch("")}
                >
                  <Ionicons name="close-circle" size={20} color="#616671" />
                </Pressable>
              )}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 6 }}
            >
              {filters.map((f) => (
                <Pressable
                  key={f}
                  accessibilityRole="button"
                  accessibilityState={{ selected: f === filter }}
                  onPress={() => setFilter(f)}
                  style={[s.chip, f === filter && s.dark]}
                >
                  <Text style={[s.label, f === filter && s.white]}>{f}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {error && (
              <Pressable accessibilityRole="button" onPress={load}>
                <Text style={s.error}>
                  Couldn’t load products. Tap to retry.
                </Text>
              </Pressable>
            )}
            {deleting && (
              <ActivityIndicator
                accessibilityLabel="Deleting product"
                color="#FF3D8A"
              />
            )}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={s.empty}>
              <ActivityIndicator color="#FF3D8A" size="large" />
              <Text style={s.caption}>Loading products…</Text>
            </View>
          ) : error ? null : (
            <View style={s.emptyCard}>
              <Ionicons name="shirt-outline" size={36} color="#FF3D8A" />
              <Text numberOfLines={1} style={s.title}>
                {products.length ? "No matching products" : "No products yet"}
              </Text>
              {products.length ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear filters"
                  style={[s.add, { backgroundColor: "#FF3D8A" }]}
                  onPress={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  <Text style={s.white}>Clear filters</Text>
                </Pressable>
              ) : (
                <Text style={s.caption}>
                  Tap + Add to list your first product.
                </Text>
              )}
            </View>
          )
        }
        renderItem={({ item }) => (
          <View>
            <View style={s.sellerCard}>
              <Ionicons name="storefront-outline" size={16} color="#B23A6B" />
              <View style={{ flex: 1 }}>
                <Text style={s.sellerName}>
                  {item.sellerName || item.sellerEmail || "Seller"}
                </Text>
                {!!item.sellerName && !!item.sellerEmail && (
                  <Text style={s.sellerEmail}>{item.sellerEmail}</Text>
                )}
              </View>
            </View>
            {!!item.reviewState && (
              <View style={s.reviewCard}>
                <Text
                  style={[
                    s.reviewChip,
                    item.reviewState === "Approved"
                      ? s.chipApproved
                      : item.reviewState === "Pending"
                        ? s.chipPending
                        : s.chipAttention,
                  ]}
                >
                  {item.reviewState === "Pending"
                    ? "Pending staff review"
                    : item.reviewState}
                </Text>
                {!!item.reviewNote && (
                  <Text style={{ color: "#712232" }}>{item.reviewNote}</Text>
                )}
              </View>
            )}
            <AdminProductCard
              item={item}
              disabled={deleting}
              onEdit={() =>
                router.push({
                  pathname: "/edit-product/[id]",
                  params: { id: item.id },
                })
              }
              onDelete={() => confirmDelete(item)}
            />
          </View>
        )}
      />
    </SafeAreaView>
    </GradientBackground>
  );
}
const s = StyleSheet.create({
  page: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 16,
    gap: 10,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  shop: { fontSize: 12, color: "#B23A6B", fontWeight: "700", marginBottom: 2 },
  title: { fontWeight: "800", fontSize: 22, color: "#0B1226", lineHeight: 27, },
  add: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 999,
    minHeight: 44,
  },
  white: { color: "white", fontWeight: "700" },
  body: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    padding: 14,
    paddingBottom: 24, paddingHorizontal: 16, paddingTop: 4, },
  stats: {
    flexDirection: "row",
    backgroundColor: "white",
    borderRadius: 20,
    paddingVertical: 16,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  metric: { alignItems: "center", flex: 1, gap: 4, paddingHorizontal: 3 },
  divider: { borderLeftWidth: 1, borderColor: "#F3E2EC" },
  number: { fontSize: 25, fontWeight: "800" },
  caption: { color: "#565B66", fontSize: 12, textAlign: "center" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    paddingLeft: 12,
    borderRadius: 16,
    gap: 8,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  input: { flex: 1, minHeight: 52, color: "#0B1226", fontSize: 15 },
  chip: {
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.85)",
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: "center",
  },
  dark: { backgroundColor: "#FF3D8A" },
  label: { fontWeight: "600", color: "#252833", fontSize: 13 },
  error: { color: "#B32135", backgroundColor: "#FFE8EA", borderRadius: 14, padding: 14, textAlign: "center", fontWeight: "700", overflow: "hidden" },
  empty: { paddingVertical: 40, alignItems: "center", gap: 14 },
  emptyCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    gap: 14,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  sellerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FFF",
    borderRadius: 16,
    marginBottom: 8,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  sellerName: { fontWeight: "700", color: "#0B1226" },
  sellerEmail: { color: "#606571", fontSize: 13 },
  reviewCard: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FFF",
    borderRadius: 16,
    marginBottom: 8,
    gap: 6,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  reviewChip: {
    alignSelf: "flex-start",
    fontWeight: "800",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  chipApproved: { color: "#126342", backgroundColor: "#E5F6EE" },
  chipPending: { color: "#904212", backgroundColor: "#FFF1D6" },
  chipAttention: { color: "#B32135", backgroundColor: "#FFE8EA" },
});

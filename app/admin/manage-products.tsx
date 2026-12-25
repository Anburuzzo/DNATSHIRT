import React, { useCallback, useContext, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { getAllProducts, deleteProduct } from "../../src/services/productService";
import AdminProductCard, {
  inventory,
} from "../../src/components/AdminProductCard";
import type { Product } from "../../src/types/Product";

const filters = ["All","Pending","Approved","Changes requested","Rejected", "In stock", "Low stock", "Out of stock"] as const;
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
      const data = await getAllProducts();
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
    Alert.alert(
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
              Alert.alert(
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
          <Ionicons name="arrow-back" size={22} />
        </Pressable>
        <View style={{ flex: 1 }}>
          {!!shop && (
            <Text style={s.shop} numberOfLines={1}>
              {shop}
            </Text>
          )}
          <Text style={s.title}>Manage Products</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add product"
          style={s.add}
          onPress={() => router.push("/add-product")}
        >
          <Ionicons name="add" size={19} color="white" />
          <Text style={s.white}>Add</Text>
        </Pressable>
      </View>
      <FlatList
        style={{ backgroundColor: "#F3F4F6" }}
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
                placeholder="Search by name or category"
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
                color="#17181B"
              />
            )}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color="#17181B" />
          ) : error ? null : (
            <View style={s.empty}>
              <Ionicons name="shirt-outline" size={36} color="#696E78" />
              <Text style={s.title}>
                {products.length ? "No matching products" : "No products yet"}
              </Text>
              {products.length ? (
                <Pressable
                  accessibilityRole="button"
                  style={s.add}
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
            <View
              style={{
                padding: 10,
                backgroundColor: "#FFF",
                borderRadius: 10,
                marginBottom: 3,
              }}
            >
              <Text style={{ fontWeight: "700", color: "#151619" }}>
                Seller:{" "}
                {item.sellerName ||
                  item.sellerEmail ||
                  (item.ownerId ? "Seller " + item.ownerId.slice(0, 8) : "Owner")}
              </Text>
              {!!item.sellerName && !!item.sellerEmail && (
                <Text style={{ color: "#606571" }}>{item.sellerEmail}</Text>
              )}
            </View>
            {!!item.reviewState && (
              <View
                style={{
                  padding: 10,
                  backgroundColor: "#FFF",
                  borderRadius: 10,
                  marginBottom: 3,
                }}
              >
                <Text
                  style={{
                    fontWeight: "700",
                    color:
                      item.reviewState === "Approved" ? "#126342" : "#904212",
                  }}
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
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "white" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingLeft: 4,
    paddingRight: 14,
    gap: 5,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  shop: { fontSize: 12, color: "#606571", fontWeight: "600", marginBottom: 2 },
  title: { fontWeight: "800", fontSize: 20, color: "#151619" },
  add: {
    flexDirection: "row",
    gap: 4,
    backgroundColor: "#151619",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: 12,
    minHeight: 44,
  },
  white: { color: "white", fontWeight: "700" },
  body: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    padding: 14,
    paddingBottom: 24,
  },
  stats: {
    flexDirection: "row",
    backgroundColor: "white",
    borderRadius: 16,
    paddingVertical: 16,
  },
  metric: { alignItems: "center", flex: 1, gap: 4, paddingHorizontal: 3 },
  divider: { borderLeftWidth: 1, borderColor: "#E7E8EB" },
  number: { fontSize: 25, fontWeight: "800" },
  caption: { color: "#565B66", fontSize: 12, textAlign: "center" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    paddingLeft: 12,
    borderRadius: 13,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E4E5EA",
  },
  input: { flex: 1, minHeight: 48, color: "#17181B", fontSize: 15 },
  chip: {
    borderRadius: 24,
    backgroundColor: "white",
    paddingHorizontal: 13,
    minHeight: 44,
    justifyContent: "center",
  },
  dark: { backgroundColor: "#151619" },
  label: { fontWeight: "600", color: "#252833", fontSize: 13 },
  error: { color: "#A32233", padding: 12, textAlign: "center" },
  empty: { paddingVertical: 40, alignItems: "center", gap: 14 },
});

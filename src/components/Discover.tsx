import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Image, Pressable, StyleSheet } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { market } from "../services/market";
import { auth } from "../config/firebase";
import { getAvailableProducts } from "../services/productService";
import type { Product } from "../types/Product";
function recentOffer(product: Product) {
  const price = Number(product.price);
  const original = Number(product.originalPrice);
  if (!Number.isFinite(original) || !(price >= 0 && price < original)) return null;
  const percent = Math.round((1 - price / original) * 100);
  return {
    original: "₹" + original.toLocaleString("en-IN"),
    label: percent > 0 && (percent < 100 || price === 0)
      ? percent + "% OFF"
      : "Save ₹" + (original - price).toLocaleString("en-IN"),
  };
}

export function Discover({ product }: { product: Product }) {
  const [reviews, show] = useState<any[]>([]),
    [shop, store] = useState<any>();
  useEffect(() => {
    let active = true;
    show([]);
    store(undefined);
    market("ratings", { product: product.id })
      .then((x) => {
        if (active) show(x);
      })
      .catch(() => {});
    if (product.ownerId)
      market("store", { seller: product.ownerId })
        .then((x) => {
          if (active) store(x);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [product.id, product.ownerId]);
  const [variants, variantsFor] = useState<Product[]>([]);
  const [groups, set] = useState<Product[][]>([]);
  useEffect(() => {
    let active = true;
    const key = "recent:" + auth.currentUser?.uid;
    set([]);
    variantsFor([]);
    Promise.all([AsyncStorage.getItem(key), getAvailableProducts()])
      .then(async ([raw, list]) => {
        if (!active) return;
        const base = product.name
          .split(" · ")
          .slice(0, -1)
          .join(" · ")
          .trim()
          .toLowerCase();
        if (base && product.ownerId)
          variantsFor(
            list.filter(
              (p) =>
                p.ownerId === product.ownerId &&
                p.category === product.category &&
                p.name
                  .split(" · ")
                  .slice(0, -1)
                  .join(" · ")
                  .trim()
                  .toLowerCase() === base,
            ),
          );
        const ids: string[] = (JSON.parse(raw || "[]") as string[])
          .filter((id) => id !== product.id)
          .slice(0, 9);
        const recent = ids
          .map((id) => list.find((x) => x.id === id))
          .filter((x): x is Product => !!x);
        set([
          list
            .filter(
              (p) => p.id !== product.id && p.category === product.category,
            )
            .sort(
              (a, b) =>
                Math.abs(a.price - product.price) -
                Math.abs(b.price - product.price),
            )
            .slice(0, 6),
          recent,
        ]);
        if (auth.currentUser)
          await AsyncStorage.setItem(key, JSON.stringify([product.id, ...ids]));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [
    product.id,
    product.name,
    product.ownerId,
    product.category,
    product.price,
  ]);
  return (
    <>
      {variants.length > 1 && (
        <View style={{ marginVertical: 12, gap: 10 }}>
          <Text style={styles.sectionTitle}>Available colours</Text>
          <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
            {variants.map((v) => (
              <Pressable
                key={v.id}
                disabled={v.id === product.id}
                accessibilityRole="button"
                accessibilityState={{ selected: v.id === product.id }}
                style={[styles.colourChip, v.id === product.id && styles.colourChipSelected]}
                onPress={() =>
                  router.replace({
                    pathname: "/product/[id]",
                    params: { id: v.id },
                  })
                }
              >
                <Text style={[styles.colourChipText, v.id === product.id && styles.colourChipTextSelected]}>
                  {v.name.split(" · ").pop()}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      {!!shop && (
        <View style={styles.shopCard}>
          {!!shop.banner && (
            <Image source={{ uri: shop.banner }} style={styles.shopBanner} />
          )}
          <View style={styles.shopRow}>
            {!!shop.logo && (
              <Image source={{ uri: shop.logo }} style={styles.shopLogo} />
            )}
            <View style={styles.shopCopy}>
              <Text style={styles.shopName}>{product.sellerName}</Text>
              {!!shop.description && <Text style={styles.shopDescription}>{shop.description}</Text>}
            </View>
          </View>
        </View>
      )}
      {reviews.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, styles.reviewsTitle]}>
            Verified buyers ·{" "}
            {(
              reviews.reduce((n, r) => n + r.rating, 0) / reviews.length
            ).toFixed(1)}{" "}
            / 5
          </Text>
          {reviews.map((r, i) => (
            <View key={i} style={styles.reviewCard}>
              <View style={styles.ratingChip}>
                <Ionicons name="star" size={12} color="#FF8A00" />
                <Text style={styles.ratingText}>{r.rating} / 5</Text>
              </View>
              {!!r.text && <Text style={styles.reviewText}>{r.text}</Text>}
              {!!r.photo && (
                <Image source={{ uri: r.photo }} style={styles.reviewPhoto} />
              )}
            </View>
          ))}
        </>
      )}
      {groups.map(
        (group, i) =>
          group.length > 0 && (
            <View key={i} style={{ marginVertical: 16, gap: 10 }}>
              <Text style={styles.sectionTitle}>
                {i ? "Recently viewed" : "Similar products"}
              </Text>
              <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
                {group.map((p) => {
                  const offer = i === 1 ? recentOffer(p) : null;
                  return (
                    <Pressable
                      key={p.id}
                      accessibilityRole="button"
                      accessibilityLabel={offer ? [p.name, "₹" + p.price, offer.label].join(", ") : p.name}
                      style={styles.miniCard}
                      onPress={() =>
                        router.push({
                          pathname: "/product/[id]",
                          params: { id: p.id },
                        })
                      }
                    >
                      <Image source={{ uri: p.image }} style={styles.miniImage} />
                      <Text numberOfLines={1} style={styles.miniName}>{p.name}</Text>
                      <Text style={styles.miniPrice}>₹{Number(p.price).toLocaleString("en-IN")}</Text>
                      {offer && (
                        <View style={styles.offerRow}>
                          <Text style={styles.oldPrice}>{offer.original}</Text>
                          <Text style={styles.offerText}>{offer.label}</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ),
      )}
    </>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { color: "#0B1226", fontSize: 17, fontWeight: "800" },
  reviewsTitle: { marginTop: 18, marginBottom: 10 },
  colourChip: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    elevation: 1,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  colourChipSelected: { backgroundColor: "#0B1226" },
  colourChipText: { color: "#0B1226", fontWeight: "700", fontSize: 13 },
  colourChipTextSelected: { color: "#FFFFFF" },
  shopCard: {
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    marginVertical: 14,
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  shopBanner: { height: 105, borderRadius: 14, backgroundColor: "#FFF1E6" },
  shopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  shopLogo: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#FFF1E6" },
  shopCopy: { flex: 1, gap: 3 },
  shopName: { color: "#0B1226", fontWeight: "800", fontSize: 15 },
  shopDescription: { color: "#5B6478", fontSize: 13, lineHeight: 18 },
  reviewCard: {
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  ratingChip: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#FFF1E6", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  ratingText: { color: "#9A4A00", fontSize: 11, fontWeight: "800" },
  reviewText: { color: "#374151", fontSize: 14, lineHeight: 20 },
  reviewPhoto: { width: 110, height: 128, borderRadius: 12, backgroundColor: "#FFF1E6" },
  miniCard: {
    width: 140,
    gap: 5,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 8,
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
  },
  miniImage: { height: 148, borderRadius: 12, backgroundColor: "#FFF1E6" },
  miniName: { color: "#0B1226", fontSize: 13, fontWeight: "700", paddingHorizontal: 4 },
  offerRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, paddingHorizontal: 4, paddingBottom: 4 },
  oldPrice: { fontSize: 11, color: "#737373", textDecorationLine: "line-through" },
  offerText: { fontSize: 11, color: "#FF2E7E", fontWeight: "900" },
  miniPrice: { color: "#0B1226", fontSize: 14, fontWeight: "900", paddingHorizontal: 4, paddingBottom: 4 },
});

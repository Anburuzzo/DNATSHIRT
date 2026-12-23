import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Image, Pressable } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { market } from "../services/market";
import { auth } from "../config/firebase";
import { getAvailableProducts } from "../services/productService";
import type { Product } from "../types/Product";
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
          <Text style={{ fontWeight: "700" }}>Available colours</Text>
          <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
            {variants.map((v) => (
              <Pressable
                key={v.id}
                disabled={v.id === product.id}
                accessibilityRole="button"
                accessibilityState={{ selected: v.id === product.id }}
                style={{
                  borderRadius: 10,
                  borderWidth: 1,
                  padding: 12,
                  backgroundColor: v.id === product.id ? "#111" : "white",
                }}
                onPress={() =>
                  router.replace({
                    pathname: "/product/[id]",
                    params: { id: v.id },
                  })
                }
              >
                <Text style={{ color: v.id === product.id ? "white" : "#111" }}>
                  {v.name.split(" · ").pop()}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      {!!shop && (
        <View style={{ gap: 8, paddingVertical: 14 }}>
          {!!shop.banner && (
            <Image
              source={{ uri: shop.banner }}
              style={{ height: 105, borderRadius: 14 }}
            />
          )}
          {!!shop.logo && (
            <Image
              source={{ uri: shop.logo }}
              style={{ width: 52, height: 52, borderRadius: 26 }}
            />
          )}
          <Text style={{ fontWeight: "700" }}>{product.sellerName}</Text>
          <Text>{shop.description}</Text>
        </View>
      )}
      {reviews.length > 0 && (
        <>
          <Text style={{ fontWeight: "700" }}>
            Verified buyers ·{" "}
            {(
              reviews.reduce((n, r) => n + r.rating, 0) / reviews.length
            ).toFixed(1)}{" "}
            / 5
          </Text>
          {reviews.map((r, i) => (
            <View key={i} style={{ paddingVertical: 10 }}>
              <Text>
                {r.rating} ★ · {r.text}
              </Text>
              {!!r.photo && (
                <Image
                  source={{ uri: r.photo }}
                  style={{ width: 110, height: 128 }}
                />
              )}
            </View>
          ))}
        </>
      )}
      {groups.map(
        (group, i) =>
          group.length > 0 && (
            <View key={i} style={{ marginVertical: 16, gap: 10 }}>
              <Text style={{ fontSize: 17, fontWeight: "700" }}>
                {i ? "Recently viewed" : "Similar products"}
              </Text>
              <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
                {group.map((p) => (
                  <Pressable
                    key={p.id}
                    style={{ width: 127, gap: 4 }}
                    onPress={() =>
                      router.push({
                        pathname: "/product/[id]",
                        params: { id: p.id },
                      })
                    }
                  >
                    <Image
                      source={{ uri: p.image }}
                      style={{ height: 148, borderRadius: 12 }}
                    />
                    <Text numberOfLines={1}>{p.name}</Text>
                    <Text style={{ fontWeight: "700" }}>₹{p.price}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ),
      )}
    </>
  );
}

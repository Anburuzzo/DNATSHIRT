import type { ProductSize } from "../types/Product";
import React, { useEffect, useState } from "react";
import { Text, View, Pressable, StyleSheet } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "../config/firebase";
import { watchStoreProduct } from "../services/productService";
import { router } from "expo-router";
type Watch = { id: string; name: string; size: ProductSize };
import { showPremiumAlert } from "./PremiumDialog";
const key = () => "watch-size:" + auth.currentUser?.uid;
async function saved(k: string): Promise<Watch[]> {
  return JSON.parse((await AsyncStorage.getItem(k)) || "[]");
}
export async function watchSize(id: string, size: ProductSize, name: string) {
  try {
    const k = key(),
      rows = await saved(k);
    if (!rows.some((p) => p.id === id && p.size === size)) {
      if (rows.length >= 20)
        return showPremiumAlert("Limit reached", "Remove a size in Updates first.");
      await AsyncStorage.setItem(
        k,
        JSON.stringify([...rows, { id, size, name }]),
      );
    }
    showPremiumAlert(
      "Size followed",
      "Open Updates on this device to check availability.",
    );
  } catch {
    showPremiumAlert("Could not follow size");
  }
}
export function Restock() {
  const [rows, set] = useState<Watch[]>([]),
    [ready, mark] = useState<Record<string, boolean>>({});
  const k = key();
  useEffect(() => {
    saved(k)
      .then(set)
      .catch(() => {});
  }, [k]);
  useEffect(() => {
    const stops = rows.map(({ id, size }) =>
      watchStoreProduct(
        id,
        (p, cached) =>
          mark((old) => ({
            ...old,
            [id + ":" + size]: !cached && Number(p?.stockBySize?.[size]) > 0,
          })),
        () => mark((old) => ({ ...old, [id + ":" + size]: false })),
      ),
    );
    return () => stops.forEach((f) => f());
  }, [rows]);
  return (
    <>
      {rows.map((p) => (
        <View key={p.id + ":" + p.size} style={styles.card}>
          <View style={styles.row}>
            <View style={styles.iconWrap}>
              <Ionicons name="shirt-outline" size={20} color="#FF2E7E" />
            </View>
            <View style={styles.copy}>
              <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
              <View style={styles.sizeChip}><Text style={styles.sizeChipText}>Size {p.size}</Text></View>
            </View>
          </View>
          {ready[p.id + ":" + p.size] ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${p.name}, back in stock`}
              style={styles.stockButtonWrap}
              onPress={() =>
                router.push({
                  pathname: "/product/[id]",
                  params: { id: p.id, preferredSize: p.size },
                })
              }
            >
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.stockButton}>
                <Text style={styles.stockButtonText}>Back in stock</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </LinearGradient>
            </Pressable>
          ) : (
            <Text style={styles.waiting}>Waiting for availability</Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Stop following size ${p.size} of ${p.name}`}
            style={styles.unfollow}
            onPress={async () => {
              const rest = rows.filter((x) => p !== x);
              try {
                await AsyncStorage.setItem(k, JSON.stringify(rest));
                set(rest);
              } catch {
                showPremiumAlert("Could not remove size");
              }
            }}
          >
            <Text style={styles.unfollowText}>Unfollow</Text>
          </Pressable>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    marginTop: 14,
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 6, alignItems: "flex-start" },
  name: { color: "#0B1226", fontSize: 15, fontWeight: "800" },
  sizeChip: { backgroundColor: "#FFF1E6", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  sizeChipText: { color: "#9A4A00", fontSize: 11, fontWeight: "800" },
  stockButtonWrap: { borderRadius: 999, overflow: "hidden", alignSelf: "flex-start" },
  stockButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, borderRadius: 999 },
  stockButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  waiting: { color: "#5B6478", fontSize: 13 },
  unfollow: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingRight: 12 },
  unfollowText: { color: "#5B6478", fontSize: 13, fontWeight: "700", textDecorationLine: "underline" },
});

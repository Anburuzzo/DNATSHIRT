import type { ProductSize } from "../types/Product";
import React, { useEffect, useState } from "react";
import { Alert, Text, View, Pressable } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "../config/firebase";
import { watchStoreProduct } from "../services/productService";
import { router } from "expo-router";
type Watch = { id: string; name: string; size: ProductSize };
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
        return Alert.alert("Limit reached", "Remove a size in Updates first.");
      await AsyncStorage.setItem(
        k,
        JSON.stringify([...rows, { id, size, name }]),
      );
    }
    Alert.alert(
      "Size followed",
      "Open Updates on this device to check availability.",
    );
  } catch {
    Alert.alert("Could not follow size");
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
        <View
          key={p.id + ":" + p.size}
          style={{ padding: 16, gap: 8, backgroundColor: "#EFF5F1" }}
        >
          <Text>
            {p.name} · {p.size}
          </Text>
          {ready[p.id + ":" + p.size] ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/product/[id]",
                  params: { id: p.id, preferredSize: p.size },
                })
              }
            >
              <Text>Back in stock →</Text>
            </Pressable>
          ) : (
            <Text>Waiting for availability</Text>
          )}
          <Pressable
            onPress={async () => {
              const rest = rows.filter((x) => p !== x);
              try {
                await AsyncStorage.setItem(k, JSON.stringify(rest));
                set(rest);
              } catch {
                Alert.alert("Could not remove size");
              }
            }}
          >
            <Text>Unfollow</Text>
          </Pressable>
        </View>
      ))}
    </>
  );
}

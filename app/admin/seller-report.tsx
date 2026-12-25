import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { getAllProducts } from "../../src/services/productService";
import { getOrders, type OrderRecord } from "../../src/services/orderService";
import { PRODUCT_SIZES, type Product } from "../../src/types/Product";
import { salesCsv, download } from "../../src/services/reports";
export default function Report() {
  const [data, set] = useState<{
    orders: OrderRecord[];
    products: Product[];
  }>();
  const [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([getOrders(), getAllProducts()])
      .then(([orders, products]) => {
        if (active) set({ orders, products });
      })
      .catch(() => fail(true));
    return () => {
      active = false;
    };
  }, []);
  const delivered = data?.orders.filter((x) => x.status === "Delivered") || [];
  const alerts =
    data?.products.flatMap((p) =>
      PRODUCT_SIZES.filter(
        (k) => p.stockBySize?.[k] != null && p.stockBySize[k] <= 3,
      ).map((k) => ({ name: p.name, k, n: p.stockBySize![k] })),
    ) ?? [];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F4F5F7" }}>
      <ScrollView contentContainerStyle={{ gap: 16, padding: 18 }}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ fontSize: 22, fontWeight: "800" }}>
            ‹ Seller report
          </Text>
        </Pressable>
        {error ? (
          <Text>Report unavailable. Reopen to retry.</Text>
        ) : !data ? (
          <ActivityIndicator />
        ) : (
          <>
            <View
              style={{
                padding: 22,
                borderRadius: 18,
                backgroundColor: "#152822",
                gap: 10,
              }}
            >
              <Text style={{ color: "#DCF3E4" }}>
                DELIVERED SALES · ALL TIME
              </Text>
              <Text style={{ fontSize: 32, fontWeight: "800", color: "#fff" }}>
                ₹
                {delivered
                  .reduce((n, x) => n + Number(x.total), 0)
                  .toLocaleString("en-IN")}
              </Text>
              <Text style={{ color: "#fff" }}>
                {delivered.length} delivered · {data.orders.length} orders
              </Text>
            </View>
            <Pressable
              onPress={() =>
                download("Sales.csv", "text/csv", salesCsv(data.orders))
              }
            >
              <Text
                style={{
                  padding: 16,
                  textAlign: "center",
                  backgroundColor: "white",
                  fontWeight: "700",
                }}
              >
                Export orders · CSV
              </Text>
            </Pressable>
            <Text style={{ fontWeight: "700", fontSize: 17 }}>
              Restock alerts · 3 units or fewer
            </Text>
            {!alerts.length && <Text>No size alerts.</Text>}
            {alerts.map((a, i) => (
              <Text
                key={i}
                style={{
                  padding: 12,
                  backgroundColor: "white",
                  color: a.n ? "#814500" : "#9F1F29",
                }}
              >
                {a.name} · {a.k} · {a.n} left
              </Text>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

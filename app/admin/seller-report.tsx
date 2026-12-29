import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { getManageableProducts } from "../../src/services/productService";
import { getOrders, type OrderRecord } from "../../src/services/orderService";
import { sizesForCategory, type Product } from "../../src/types/Product";
import { salesCsv, download } from "../../src/services/reports";
import GradientBackground from "../../src/components/GradientBackground";
export default function Report() {
  const [data, set] = useState<{
    orders: OrderRecord[];
    products: Product[];
  }>();
  const [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([getOrders(), getManageableProducts()])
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
      sizesForCategory(p.category).filter(
        (k) => p.stockBySize?.[k] != null && p.stockBySize[k] <= 3,
      ).map((k) => ({ name: p.name, k, n: p.stockBySize![k] })),
    ) ?? [];
  return (
    <GradientBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={s.backBtn}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={22} color="#0B1226" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={s.headerTitle}>Seller report</Text>
            <Text numberOfLines={1} style={s.headerSub}>Delivered sales & size alerts</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={s.body}>
          {error ? (
            <View style={s.card}>
              <Text style={s.errorText}>
                Report unavailable. Reopen to retry.
              </Text>
            </View>
          ) : !data ? (
            <View style={[s.card, s.center]}>
              <ActivityIndicator color="#FF3D8A" size="large" />
              <Text style={s.muted}>Loading report…</Text>
            </View>
          ) : (
            <>
              <LinearGradient
                colors={["#FF8A3D", "#FF3D8A"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={s.hero}
              >
                <Text style={s.heroLabel}>DELIVERED SALES · ALL TIME</Text>
                <Text style={s.heroValue}>
                  ₹
                  {delivered
                    .reduce((n, x) => n + Number(x.total), 0)
                    .toLocaleString("en-IN")}
                </Text>
                <Text style={s.heroSub}>
                  {delivered.length} delivered · {data.orders.length} orders
                </Text>
              </LinearGradient>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Export orders as CSV"
                style={s.exportBtn}
                onPress={() =>
                  download("Sales.csv", "text/csv", salesCsv(data.orders))
                }
              >
                <Ionicons name="download-outline" size={20} color="#B23A6B" />
                <Text style={s.exportText}>Export orders · CSV</Text>
              </Pressable>
              <Text numberOfLines={1} style={s.sectionTitle}>
                Restock alerts · 3 units or fewer
              </Text>
              {!alerts.length && (
                <View style={s.card}>
                  <Text style={s.muted}>
                    No size alerts. Stock looks healthy.
                  </Text>
                </View>
              )}
              {alerts.map((a, i) => (
                <View key={i} style={s.alertCard}>
                  <Text style={s.alertName} numberOfLines={2}>
                    {a.name}
                  </Text>
                  <Text
                    style={[
                      s.alertChip,
                      a.n
                        ? { color: "#904212", backgroundColor: "#FFF1D6" }
                        : { color: "#B32135", backgroundColor: "#FFE8EA" },
                    ]}
                  >
                    {a.k} · {a.n} left
                  </Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}
const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#0B1226", lineHeight: 27, },
  headerSub: { fontSize: 13, color: "#5B5566", marginTop: 2, lineHeight: 18, },
  body: { gap: 12, padding: 16, paddingBottom: 32, paddingHorizontal: 16, paddingTop: 4, },
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  center: { alignItems: "center", gap: 12, paddingVertical: 36 },
  muted: { color: "#606571", lineHeight: 20 },
  errorText: { color: "#B32135", fontWeight: "700" },
  hero: { padding: 22, borderRadius: 20, gap: 8 },
  heroLabel: { color: "rgba(255,255,255,0.9)", fontWeight: "800", letterSpacing: 1, fontSize: 12 },
  heroValue: { fontSize: 34, fontWeight: "800", color: "#fff" },
  heroSub: { color: "#fff", fontWeight: "600" },
  exportBtn: {
    flexDirection: "row",
    gap: 8,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "white",
    borderRadius: 16,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  exportText: { fontWeight: "800", color: "#0B1226" },
  sectionTitle: { fontWeight: "800", fontSize: 17, color: "#0B1226", marginTop: 6 },
  alertCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: 14,
    backgroundColor: "white",
    borderRadius: 16,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  alertName: { flex: 1, fontWeight: "600", color: "#0B1226" },
  alertChip: {
    fontWeight: "800",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
});

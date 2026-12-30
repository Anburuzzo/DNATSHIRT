import React, { useCallback, useContext, useState } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { getManageableProducts } from "../../src/services/productService";
import { getOrders } from "../../src/services/orderService";

import { SafeAreaView } from "react-native-safe-area-context";


import { AuthContext } from "../../src/context/AuthContext";
import SellerShopName from "../../src/components/SellerShopName";
import { revenueTotal } from "../../src/services/orderScope";
import { isStoreOwnerUser } from "../../src/services/productScope";
import GradientBackground from "../../src/components/GradientBackground";

export default function AdminHome() {
  const { user, accountType } = useContext(AuthContext);
  const [stats, setStats] = useState({ pending:0, fixes:0, placed:0, products: 0, orders: 0, revenue: 0, lowStock: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const loadStats = useCallback(async () => {
    try {
      setLoadError("");
      const [products, orders] = await Promise.all([getManageableProducts(), getOrders()]);
      setStats({
        pending:products.filter(p=>p.status==="Pending").length,
        fixes:products.filter(p=>p.status==="Changes requested"||p.status==="Rejected").length,
        placed:orders.filter(o=>o.status==="Placed").length,
        products: products.length,
        orders: orders.length,
        revenue: revenueTotal(orders),
        lowStock: products.filter((product: any) => Number(product.stock ?? 0) <= 10).length,
      });
    } catch (error: any) { setLoadError(error?.message || "Store metrics could not be loaded."); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { setLoading(true); loadStats(); }, [loadStats]));
  return (

    <GradientBackground>
    <SafeAreaView
      style={{ flex: 1 }}
      edges={["top", "left", "right"]}
    >
    <ScrollView
    style={styles.container}
    contentContainerStyle={{
      paddingBottom: 100,
      paddingTop: 20,
    }}
    showsVerticalScrollIndicator={false}
  >
<Text numberOfLines={1} style={styles.greeting}>STORE MANAGEMENT</Text>

      <Text numberOfLines={1} style={styles.title}>
        DNATSHIRT
      </Text>

      <Text numberOfLines={1} style={styles.subtitle}>
        Admin dashboard
      </Text>

      {accountType === "admin" && user?.email && <SellerShopName key={user.uid} uid={user.uid} email={user.email} />}
      {loadError ? <Text style={styles.loadError}>{loadError}</Text> : null}
      {loading ? <ActivityIndicator color="#FF3D8A" style={{ marginBottom: 16 }} /> : null}
      <View style={styles.linkGroup}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Sales report and size alerts" style={styles.linkCard} onPress={()=>router.push("/admin/seller-report")}><Text numberOfLines={1} style={styles.linkText}>Sales report & size alerts</Text><Text style={styles.arrow}>›</Text></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Store name, logo, banner and description" style={styles.linkCard} onPress={()=>router.push({pathname:"/store-tools",params:{mode:"store"}})}><Text numberOfLines={1} style={styles.linkText}>Store name, logo, banner & description</Text><Text style={styles.arrow}>›</Text></TouchableOpacity>
        {user?.uid!=="csZYq2Qf9Nf5RihzR4VABKl6MQb2"&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Seller verification" style={styles.linkCard} onPress={()=>router.push({pathname:"/store-tools",params:{mode:"verification"}})}><Text numberOfLines={1} style={styles.linkText}>Seller verification</Text><Text style={styles.arrow}>›</Text></TouchableOpacity>}
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statsCard}>
          <Text style={styles.statsIcon}>01 /</Text>

          <Text style={styles.statsValue}>{stats.products}</Text>

          <Text style={styles.statsTitle}>
            Products
          </Text>
        </View>

        <View style={styles.statsCard}>
          <Text style={styles.statsIcon}>02 /</Text>

          <Text style={styles.statsValue}>{stats.orders}</Text>

          <Text style={styles.statsTitle}>
            Orders
          </Text>
        </View>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statsCard}>
          <Text style={styles.statsIcon}>03 /</Text>

          <Text style={styles.statsValue}>
            ₹{stats.revenue.toLocaleString("en-IN")}
          </Text>

          <Text style={styles.statsTitle}>
            Delivered sales
          </Text>
        </View>

        <View style={styles.statsCard}>
          <Text style={styles.statsIcon}>04 /</Text>

          <Text style={styles.statsValue}>{stats.lowStock}</Text>

          <Text style={styles.statsTitle}>
            Low Stock
          </Text>
        </View>
      </View>

      {!loading&&!loadError&&<View style={styles.followUp}>
        <Text style={styles.followUpTitle}>Store follow-up</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Products awaiting review" style={styles.followUpRow} onPress={()=>router.push("/admin/manage-products")}><Text style={styles.followUpText}>{stats.pending} awaiting review · {stats.fixes} need attention</Text><Text style={styles.arrow}>›</Text></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="New orders to prepare" style={styles.followUpRow} onPress={()=>router.push("/admin/orders")}><Text style={styles.followUpText}>{stats.placed} new orders to prepare</Text><Text style={styles.arrow}>›</Text></TouchableOpacity>
      </View>}
      <Text numberOfLines={1} style={styles.sectionTitle}>
        Quick Actions
      </Text>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Manage Products"
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/manage-products")
        }
      >
        <Text style={styles.actionIcon}>📦</Text>

        <View style={styles.actionContent}>
          <Text numberOfLines={1} style={styles.actionTitle}>
            Manage Products
          </Text>

          <Text style={styles.actionSubtitle}>
            Add, Edit & Delete Products
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Orders"
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/orders")
        }
      >
        <Text style={styles.actionIcon}>🛒</Text>

        <View style={styles.actionContent}>
          <Text numberOfLines={1} style={styles.actionTitle}>
            Orders
          </Text>

          <Text style={styles.actionSubtitle}>
            Manage Customer Orders
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Analytics"
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/analytics")
        }
      >
        <Text style={styles.actionIcon}>📈</Text>

        <View style={styles.actionContent}>
          <Text numberOfLines={1} style={styles.actionTitle}>
            Analytics
          </Text>

          <Text style={styles.actionSubtitle}>
            Sales Reports
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>

      {user?.uid==="csZYq2Qf9Nf5RihzR4VABKl6MQb2" && <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Admin Access Requests"
        style={styles.actionCard}
        onPress={() => router.push("/admin/admin-requests")}
      >
        <Text style={styles.actionIcon}>👥</Text>
        <View style={styles.actionContent}>
          <Text numberOfLines={1} style={styles.actionTitle}>Admin Access Requests</Text>
          <Text style={styles.actionSubtitle}>Approve or reject new admins</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>}

      {isStoreOwnerUser(user) && <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Settings"
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/settings")
        }
      >
        <Text style={styles.actionIcon}>⚙️</Text>

        <View style={styles.actionContent}>
          <Text numberOfLines={1} style={styles.actionTitle}>
            Settings
          </Text>

          <Text style={styles.actionSubtitle}>
            Store Settings
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>}
    </ScrollView>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
   paddingHorizontal: 16,
  },

  greeting: {
    color: "#B23A6B",
    fontWeight: "800",
    letterSpacing: 1.5,
    fontSize: 11,
    marginTop: 0, lineHeight: 14, marginBottom: 5, },

  title: {
    fontSize: 30,
    fontWeight: "900",
    color: "#0B1226",
    letterSpacing: -0.8,
    marginTop: 0, lineHeight: 36, },

  subtitle: {
    fontSize: 14,
    color: "#5B5566",
    marginTop: 6,
    marginBottom: 20, lineHeight: 20, },

  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  statsCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    alignItems: "flex-start",
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  statsIcon: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#FF3D8A",
  },

  statsValue: {
    fontSize: 28,
    fontWeight: "bold",
    marginTop: 8,
    color: "#0B1226",
  },

  statsTitle: {
    marginTop: 5,
    color: "#5B5566",
    fontSize: 14,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0B1226",
    marginVertical: 16, lineHeight: 22, },

  actionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  actionIcon: {
    fontSize: 24,
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFF1F7",
    textAlign: "center",
    lineHeight: 48,
    overflow: "hidden",
  },

  actionContent: {
    flex: 1,
    marginLeft: 15,
  },

  actionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0B1226",
  },

  actionSubtitle: {
    color: "#5B5566",
    marginTop: 3,
  },

  arrow: {
    fontSize: 28,
    color: "#FF3D8A",
    fontWeight: "700",
  },
  loadError: {
    color: "#B32135",
    backgroundColor: "#FFE8EA",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    fontWeight: "600",
  },
  linkGroup: { gap: 10, marginBottom: 18 },
  linkCard: {
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  linkText: { fontWeight: "700", color: "#0B1226", flex: 1 },
  followUp: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  followUpTitle: { fontWeight: "800", fontSize: 16, color: "#0B1226" },
  followUpRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  followUpText: { color: "#3A3F52", flex: 1 },
});

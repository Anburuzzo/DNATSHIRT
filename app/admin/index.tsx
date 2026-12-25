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
import { getAllProducts } from "../../src/services/productService";
import { getOrders } from "../../src/services/orderService";

import { SafeAreaView } from "react-native-safe-area-context";


import { AuthContext } from "../../src/context/AuthContext";
import SellerShopName from "../../src/components/SellerShopName";

export default function AdminHome() {
  const { user, accountType } = useContext(AuthContext);
  const [stats, setStats] = useState({ pending:0, fixes:0, placed:0, products: 0, orders: 0, revenue: 0, lowStock: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const loadStats = useCallback(async () => {
    try {
      setLoadError("");
      const [products, orders] = await Promise.all([getAllProducts(), getOrders()]);
      setStats({
        pending:products.filter(p=>p.status==="Pending").length,
        fixes:products.filter(p=>p.status==="Changes requested"||p.status==="Rejected").length,
        placed:orders.filter(o=>o.status==="Placed").length,
        products: products.length,
        orders: orders.length,
        revenue: orders.filter(o=>o.status==="Delivered").reduce((sum: number, order: any) => sum + Number(order.total || 0), 0),
        lowStock: products.filter((product: any) => Number(product.stock ?? 0) <= 10).length,
      });
    } catch (error: any) { setLoadError(error?.message || "Store metrics could not be loaded."); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { setLoading(true); loadStats(); }, [loadStats]));
  return (

    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#FFFFFF" }}
      edges={["bottom"]}
    >
    <ScrollView
    style={styles.container}
    contentContainerStyle={{
      paddingBottom: 100,
      paddingTop: 20,
    }}
    showsVerticalScrollIndicator={false}
  >
      <TouchableOpacity style={{paddingVertical:16}} onPress={()=>router.push("/admin/seller-report")}><Text style={{fontWeight:"700"}}>Sales report & size alerts →</Text></TouchableOpacity><TouchableOpacity style={{paddingVertical:12}} onPress={()=>router.push({pathname:"/store-tools",params:{mode:"store"}})}><Text>Store logo, banner & description →</Text></TouchableOpacity>{user?.uid!=="csZYq2Qf9Nf5RihzR4VABKl6MQb2"&&<TouchableOpacity style={{paddingVertical:14}} onPress={()=>router.push({pathname:"/store-tools",params:{mode:"verification"}})}><Text>Seller verification →</Text></TouchableOpacity>}<Text style={styles.greeting}>STORE MANAGEMENT</Text>

      <Text style={styles.title}>
        DNATSHIRT
      </Text>

      <Text style={styles.subtitle}>
        Admin dashboard
      </Text>

      {accountType === "admin" && user?.email && <SellerShopName key={user.uid} uid={user.uid} email={user.email} />}
      {loadError ? <Text style={styles.loadError}>{loadError}</Text> : null}
      {loading ? <ActivityIndicator color="#111" style={{ marginBottom: 16 }} /> : null}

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

      {!loading&&!loadError&&<View style={{padding:15,backgroundColor:"#f4f4f4",borderRadius:12}}>
        <Text style={{fontWeight:"800"}}>Store follow-up</Text>
        <TouchableOpacity style={{paddingVertical:14}} onPress={()=>router.push("/admin/manage-products")}><Text>{stats.pending} awaiting review · {stats.fixes} need attention →</Text></TouchableOpacity>
        <TouchableOpacity style={{paddingVertical:10}} onPress={()=>router.push("/admin/orders")}><Text>{stats.placed} new orders to prepare →</Text></TouchableOpacity>
      </View>}
      <Text style={styles.sectionTitle}>
        Quick Actions
      </Text>

      <TouchableOpacity
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/manage-products")
        }
      >
        <Text style={styles.actionIcon}>📦</Text>

        <View style={styles.actionContent}>
          <Text style={styles.actionTitle}>
            Manage Products
          </Text>

          <Text style={styles.actionSubtitle}>
            Add, Edit & Delete Products
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/orders")
        }
      >
        <Text style={styles.actionIcon}>🛒</Text>

        <View style={styles.actionContent}>
          <Text style={styles.actionTitle}>
            Orders
          </Text>

          <Text style={styles.actionSubtitle}>
            Manage Customer Orders
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/analytics")
        }
      >
        <Text style={styles.actionIcon}>📈</Text>

        <View style={styles.actionContent}>
          <Text style={styles.actionTitle}>
            Analytics
          </Text>

          <Text style={styles.actionSubtitle}>
            Sales Reports
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>

      {user?.uid==="csZYq2Qf9Nf5RihzR4VABKl6MQb2" && <TouchableOpacity
        style={styles.actionCard}
        onPress={() => router.push("/admin/admin-requests")}
      >
        <Text style={styles.actionIcon}>👥</Text>
        <View style={styles.actionContent}>
          <Text style={styles.actionTitle}>Admin Access Requests</Text>
          <Text style={styles.actionSubtitle}>Approve or reject new admins</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>}

      <TouchableOpacity
        style={styles.actionCard}
        onPress={() =>
          router.push("/admin/settings")
        }
      >
        <Text style={styles.actionIcon}>⚙️</Text>

        <View style={styles.actionContent}>
          <Text style={styles.actionTitle}>
            Settings
          </Text>

          <Text style={styles.actionSubtitle}>
            Store Settings
          </Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
   paddingHorizontal: 16,
  },

  greeting: {
    color: "#737373",
    fontWeight: "700",
    letterSpacing: 1.4,
    fontSize: 11,
    marginTop: 15,
  },

  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#111111",
    letterSpacing: -1,
    marginTop: 5,
  },

  subtitle: {
    fontSize: 15,
    color: "#737373",
    marginTop: 5,
    marginBottom: 25,
  },

  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  statsCard: {
    width: "48%",
    backgroundColor: "#F4F4F4",
    borderRadius: 4,
    padding: 18,
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "#EEEEEE",
  },

  statsIcon: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#737373",
  },

  statsValue: {
    fontSize: 28,
    fontWeight: "bold",
    marginTop: 8,
    color: "#111111",
  },

  statsTitle: {
    marginTop: 5,
    color: "#6B7280",
    fontSize: 14,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#111111",
    marginVertical: 20,
  },

  actionCard: {
    backgroundColor: "#F4F4F4",
    borderRadius: 4,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#EEEEEE",
  },

  actionIcon: {
    fontSize: 13,
  },

  actionContent: {
    flex: 1,
    marginLeft: 15,
  },

  actionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111111",
  },

  actionSubtitle: {
    color: "#737373",
    marginTop: 3,
  },

  arrow: {
    fontSize: 28,
    color: "#111111",
  },
  loadError: { color: "#B91C1C", marginBottom: 12 },
});

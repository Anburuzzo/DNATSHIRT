import { displayOrderNumber } from "../../src/services/orderNumber";
import { nextOrderStatus } from "../../src/services/orderScope";
import { showPremiumAlert } from "../../src/components/PremiumDialog";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import GradientBackground from "../../src/components/GradientBackground";
import React, {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TextInput,
  TouchableOpacity,
} from "react-native";

import {
  getOrders,
  updateOrderStatus,
} from "../../src/services/orderService";
import { logger } from "../../src/utils/logger";
import { orderStatusColors } from "../../src/utils/orderStatusColors";

type Order = {
  id: string;
  customerName?: string;
  total?: number;
  status?: string;
  createdAt?: any;
  items?: any[];
};

const FILTERS = [
  "All",
  "Placed",
  "Packed",
  "Shipped",
  "Out For Delivery",
  "Delivered",
  "Cancelled",
];

const getOrderDate = (value: any): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatOrderDateTime = (value: any) => {
  const date = getOrderDate(value);
  if (!date) return "Date and time unavailable";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

export default function OrdersScreen() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();

  const [orders, setOrders] =
    useState<Order[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [search, setSearch] =
    useState(orderId || "");

  const [selectedFilter, setSelectedFilter] =
    useState("All");

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {

    try {

      setLoading(true);

      const data =
        await getOrders();

      const newestFirst = [...data].sort((a, b) => {
        const dateA = getOrderDate(a.createdAt)?.getTime() ?? 0;
        const dateB = getOrderDate(b.createdAt)?.getTime() ?? 0;
        return dateB - dateA;
      });

      setOrders(newestFirst);

    } catch (error) {

      logger.error(error);
      showPremiumAlert("Orders unavailable", "Pull down to retry.");

    } finally {

      setLoading(false);

      setRefreshing(false);

    }

  };

  const onRefresh = async () => {

    setRefreshing(true);

    await loadOrders();

  };

  const [saving, setSaving] = useState(false);
  const changeStatus = async (id: string, current?: string) => {
    const next = nextOrderStatus(current);
    if (!next || saving) return;
    setSaving(true);
    try {
      await updateOrderStatus(id, next);
      setOrders(previous => previous.map(o => o.id === id ? { ...o, status: next } : o));
    } catch (error) {
      logger.error(error);
      showPremiumAlert("Order update failed", "Check your permissions and connection. Refresh to see the latest status.");
    } finally {
      setSaving(false);
    }
  };

  const filteredOrders =
    useMemo(() => {

      return orders.filter((order) => {
        const query = search.trim().toLowerCase();
        const searchableValues = [
          order.customerName,
          order.id,
          displayOrderNumber(order),
          "#" + displayOrderNumber(order),
          order.status,
          ...(order.items || []).map((item) => item.name),
        ];
        const matchSearch = !query || searchableValues.some((value) =>
          String(value || "").toLowerCase().includes(query),
        );

        const matchFilter =

          selectedFilter === "All"

            ? true

            : order.status ===
              selectedFilter;

        return (
          matchSearch &&
          matchFilter
        );

      });

    }, [
      orders,
      search,
      selectedFilter,
    ]);

  if (loading) {

    return (
      <GradientBackground>
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#FF3D8A" />
          <Text style={styles.loaderText}>Loading orders…</Text>
        </View>
      </GradientBackground>
    );

  }

  return (
    <GradientBackground>
    <SafeAreaView style={{ flex: 1 }}>
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backBtn}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin"))}
        >
          <Ionicons name="arrow-back" size={22} color="#0B1226" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.title}>Orders</Text>
          <Text numberOfLines={1} style={styles.subtitle}>Track and update customer orders</Text>
        </View>
      </View>

      <View style={styles.summaryContainer}>

  <View style={styles.summaryCard}>
    <Text style={styles.summaryValue}>
      {orders.length}
    </Text>

    <Text style={styles.summaryTitle}>
      Total Orders
    </Text>
  </View>

  <View style={styles.summaryCard}>
    <Text style={styles.summaryValue}>
      {
        orders.filter(
          o => o.status === "Delivered"
        ).length
      }
    </Text>

    <Text style={styles.summaryTitle}>
      Delivered
    </Text>
  </View>

</View>

      <TextInput
        placeholder="Search customer, order or product…"
        placeholderTextColor="#8A8F9C"
        accessibilityLabel="Search orders"
        value={search}
        onChangeText={setSearch}
        style={styles.searchInput}
        autoCapitalize="none"
        returnKeyType="search"
      />

      <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        horizontal
        style={styles.filterList}
        contentContainerStyle={styles.filterListContent}
        showsHorizontalScrollIndicator={false}
        data={FILTERS}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={"Show " + item + " orders"}
            accessibilityState={{ selected: selectedFilter === item }}
            style={[
              styles.filterButton,

              selectedFilter === item &&

                styles.activeFilter,
            ]}
            onPress={() =>
              setSelectedFilter(item)
            }
          >

            <Text
              style={[
                styles.filterText,

                selectedFilter ===
                  item &&

                  styles.activeFilterText,
              ]}
            >
              {item}
            </Text>

          </TouchableOpacity>

        )}
      />

      {/* PART 2 STARTS HERE */}

      <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
  contentContainerStyle={{ paddingBottom: 32 }}
  data={filteredOrders}
  keyExtractor={(item) => item.id}
  refreshing={refreshing}
  onRefresh={onRefresh}
  showsVerticalScrollIndicator={false}
  ListEmptyComponent={() => (
    <View style={styles.emptyContainer}>
      <Ionicons name="receipt-outline" size={36} color="#FF3D8A" />
      <Text style={styles.emptyText}>No orders found</Text>
      <Text style={styles.emptySub}>Try another search or status filter.</Text>
    </View>
  )}
  renderItem={({ item }) => (
    <View style={styles.orderCard}>

      <View style={styles.rowBetween}>
        <Text numberOfLines={1} style={styles.customerName}>
          {item.customerName || "Customer"}
        </Text>

       <View
  style={[
    styles.statusBadge,
    { backgroundColor: orderStatusColors(item.status).backgroundColor },
  ]}
>

<Text style={[styles.statusText, { color: orderStatusColors(item.status).color }]}>
  {item.status}
</Text>

</View>
      </View>

      <Text style={styles.orderId}>
        Order #{displayOrderNumber(item)}
      </Text>

      <Text style={styles.total}>
        ₹ {item.total || 0}
      </Text>
      
<Text style={styles.items}>
  Items: {item.items?.reduce(
    (total: number, product: any) =>
      total + Number(product.quantity || 0),
    0
  ) || 0}
</Text>

      <Text style={styles.date}>
        ORDERED · {formatOrderDateTime(item.createdAt)}
      </Text>

      {nextOrderStatus(item.status) && (
        <View style={styles.statusRow}>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={saving}
            accessibilityState={{ disabled: saving }}
            style={[styles.statusButton, styles.activeStatusButton]}
            onPress={() => changeStatus(item.id, item.status)}
          >
            <Text style={[styles.statusButtonText, styles.activeStatusText]}>
              Mark as {nextOrderStatus(item.status)}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  )}
/>

    </View>
    </SafeAreaView>
    </GradientBackground>
  );

}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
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
  subtitle: { fontSize: 13, color: "#5B5566", marginTop: 2, lineHeight: 18, },
  loaderText: { color: "#5B5566", fontWeight: "600", marginTop: 12 },

  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0B1226", lineHeight: 27, },

  searchInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
    fontSize: 15,
    color: "#0B1226",
    marginBottom: 14,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  filterList: {
    height: 52,
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 10,
  },

  filterListContent: {
    alignItems: "center",
  },

  filterButton: {
    paddingHorizontal: 16,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.85)",
    marginRight: 8,
  },

  activeFilter: {
    backgroundColor: "#FF3D8A",
  },

  filterText: {
    color: "#3A3F52",
    fontWeight: "600",
  },

  activeFilterText: {
    color: "#FFFFFF",
  },

  orderCard: {
  backgroundColor: "#FFFFFF",
  borderRadius: 20,
  padding: 18,
  marginBottom: 12,
  shadowColor: "#7A4A6B",
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
},

rowBetween: {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
},

customerName: {
  fontSize: 18,
  fontWeight: "700",
  color: "#0B1226",
},

statusBadge: {
  backgroundColor: "#FFE4F0",
  borderRadius: 999,
  paddingHorizontal: 12,
  paddingVertical: 6,
},

statusText: {
  color: "#0B1226",
  fontWeight: "800",
  fontSize: 12,
},

orderId: {
  marginTop: 10,
  color: "#8A2A52",
  fontWeight: "700",
  fontSize: 13,
},

total: {
  marginTop: 8,
  fontSize: 20,
  fontWeight: "bold",
  color: "#0B1226",
},

items: {
  marginTop: 5,
  color: "#3A3F52",
},

date: {
  marginTop: 5,
  color: "#606571",
  fontSize: 12,
},

emptyContainer: {
  marginTop: 24,
  alignItems: "center",
  gap: 8,
  backgroundColor: "#FFFFFF",
  borderRadius: 20,
  padding: 28,
  shadowColor: "#7A4A6B",
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
},
emptySub: { color: "#606571", textAlign: "center" },

emptyText: {
  fontSize: 17,
  fontWeight: "800",
  color: "#0B1226",
},

statusRow: {
  flexDirection: "row",
  flexWrap: "wrap",
  marginTop: 15,
},

statusButton: {
  backgroundColor: "#FFF1F7",
  borderWidth: 1,
  borderColor: "#F3D3E2",
  paddingHorizontal: 14,
  minHeight: 44,
  justifyContent: "center",
  borderRadius: 999,
  marginRight: 8,
  marginBottom: 8,
},

activeStatusButton: {
  backgroundColor: "#FF3D8A",
  borderColor: "#FF3D8A",
},

statusButtonText: {
  color: "#3A3F52",
  fontWeight: "600",
  fontSize: 12,
},

activeStatusText: {
  color: "#FFFFFF",
},

summaryContainer: {
  flexDirection: "row",
  justifyContent: "space-between",
  marginBottom: 18,
},

summaryCard: {
  width: "48%",
  backgroundColor: "#FFFFFF",
  borderRadius: 20,
  padding: 20,
  alignItems: "center",
  shadowColor: "#7A4A6B",
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
},

summaryValue: {
  fontSize: 30,
  fontWeight: "800",
  color: "#0B1226",
},

summaryTitle: {
  marginTop: 5,
  color: "#5B5566",
},






});

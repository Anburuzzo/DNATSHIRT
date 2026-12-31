import { displayOrderNumber } from "../../src/services/orderNumber";
import Ionicons from "@expo/vector-icons/Ionicons";
import {market} from "../../src/services/market";
import {receipt} from "../../src/services/receipt";
import {download} from "../../src/services/reports";

import React, { useCallback, useContext, useMemo, useRef, useState } from "react";

import {
  View,
  Text,
  SectionList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { getOrdersForUser } from "../../src/services/orderService";
import { cancelOnlineOrder } from "../../src/services/cancelOrder";
import { orderStatusColors } from "../../src/utils/orderStatusColors";
import { orderDeliveryLabel } from "../../src/utils/deliveryEstimate";
import { auth } from "../../src/config/firebase";
import { router, useFocusEffect } from "expo-router";
import { AuthContext } from "../../src/context/AuthContext";
import { logger } from "../../src/utils/logger";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator } from "react-native";
import { showPremiumAlert } from "../../src/components/PremiumDialog";

const getLastThreeMonthsStart = () => {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth() - 3, 1);
  const lastDayOfStartMonth = new Date(
    monthStart.getFullYear(),
    monthStart.getMonth() + 1,
    0,
  ).getDate();
  monthStart.setDate(Math.min(today.getDate(), lastDayOfStartMonth));
  return monthStart;
};

const subtractMonths = (date: Date, monthCount: number) => {
  const targetMonth = new Date(date.getFullYear(), date.getMonth() - monthCount, 1);
  const lastDay = new Date(
    targetMonth.getFullYear(),
    targetMonth.getMonth() + 1,
    0,
  ).getDate();
  return new Date(
    targetMonth.getFullYear(),
    targetMonth.getMonth(),
    Math.min(date.getDate(), lastDay),
  );
};

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const endOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const formatDateInput = (date: Date | null) => {
  if (!date) return "Select date";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}/${day}/${date.getFullYear()}`;
};

const isSameDate = (date1: Date, date2: Date) =>
  date1.getFullYear() === date2.getFullYear() &&
  date1.getMonth() === date2.getMonth() &&
  date1.getDate() === date2.getDate();

// Style 1 tracking card: five delivery steps, driven only by the real
// order status. Cancelled / returned orders show a banner instead.
const TRACKING_STEPS = ["Placed", "Packed", "Shipped", "Out", "Delivered"];

const trackingStepIndex = (status?: string | null) => {
  switch ((status || "").trim().toLowerCase()) {
    case "packed":
    case "processing":
      return 1;
    case "shipped":
      return 2;
    case "out for delivery":
      return 3;
    case "delivered":
      return 4;
    default:
      return 0;
  }
};

const isCancelledOrReturned = (status?: string | null) =>
  ["cancelled", "returned"].includes((status || "").trim().toLowerCase());

export default function Orders() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  // Default to all dates so older orders are never hidden on open.
  const [selectedStartDate, setSelectedStartDate] = useState<Date | null>(null);
  const [selectedEndDate, setSelectedEndDate] = useState<Date | null>(null);
  const [draftStartDate, setDraftStartDate] = useState<Date | null>(null);
  const [draftEndDate, setDraftEndDate] = useState<Date | null>(null);
  const [activeDateField, setActiveDateField] = useState<"start" | "end">("start");
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [showCalendar, setShowCalendar] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { user, loading: authLoading } = useContext(AuthContext);
  const loadRequest = useRef(0);
  const lastThreeMonthsStart = getLastThreeMonthsStart();
  const isLastThreeMonthsSelected = selectedStartDate
    ? isSameDate(selectedStartDate, lastThreeMonthsStart)
    : false;

  const orderDate = (value: any): Date | null => {
    if (value === null || value === undefined || value === "") return null;
    const date = value?.toDate instanceof Function
      ? value.toDate()
      : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  };

  // Load orders - Newest first. Refreshes on focus and when the signed-in
  // user changes, so a just-placed order (or a different account) shows up.
  const loadOrders = useCallback(async () => {
    const request = ++loadRequest.current;
    if (authLoading) return;
    try {
      setLoading(true);
      setLoadError("");

      const currentUser = auth.currentUser;
      if (!currentUser) {
        setOrders([]);
        return;
      }

      const data = await getOrdersForUser(currentUser.uid);
      if (request !== loadRequest.current) return;

      const sortedOrders = [...data].sort((a, b) => {
        const dateA = orderDate(a.createdAt)?.getTime() ?? 0;
        const dateB = orderDate(b.createdAt)?.getTime() ?? 0;
        return dateB - dateA;
      });

      setOrders(sortedOrders);
    } catch (error) {
      logger.error("Load Orders Error:", error);
      if (request === loadRequest.current) {
        setLoadError("Could not load your orders. Check your connection and try again.");
      }
    } finally {
      if (request === loadRequest.current) setLoading(false);
    }
  }, [authLoading, user?.uid]);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders]),
  );

  // Format date and time
  const formatDateTime = (dateValue: any) => {
    const date = orderDate(dateValue);
    if (!date) return "Date and time unavailable";
    const day = String(date.getDate()).padStart(2, "0");
    const month = date.toLocaleDateString("en-IN", { month: "short" });
    const year = date.getFullYear();
    const time = date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).toLowerCase();
    return `${day}-${month}-${year}, ${time}`;
  };

  const formatDateGroup = (date: Date) => {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (isSameDate(date, today)) return "TODAY";
    if (isSameDate(date, yesterday)) return "YESTERDAY";

    return date.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Calendar dates
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days: (Date | null)[] = [];

    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    for (let day = 1; day <= totalDays; day++) {
      days.push(new Date(year, month, day));
    }

    return days;
  }, [calendarMonth]);

  // Change month
  const changeMonth = (amount: number) => {
    setCalendarMonth(
      new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() + amount,
        1
      )
    );
  };

  const openDatePicker = () => {
    setDraftStartDate(selectedStartDate);
    setDraftEndDate(selectedEndDate || new Date());
    setActiveDateField("start");
    setCalendarMonth(selectedStartDate || new Date());
    setShowCalendar(true);
  };

  const selectDate = (date: Date) => {
    if (activeDateField === "start") {
      setDraftStartDate(startOfDay(date));
      if (draftEndDate && date > draftEndDate) {
        setDraftEndDate(startOfDay(date));
      }
      setActiveDateField("end");
      return;
    }

    if (draftStartDate && date < draftStartDate) {
      setDraftStartDate(startOfDay(date));
      setDraftEndDate(startOfDay(draftStartDate));
    } else {
      setDraftEndDate(startOfDay(date));
    }
    setActiveDateField("start");
  };

  const selectPreset = (preset: "week" | "month" | "threeMonths" | "year") => {
    const today = new Date();
    let start: Date;

    if (preset === "week") {
      start = startOfDay(today);
      start.setDate(start.getDate() - 6);
    } else if (preset === "month") {
      start = subtractMonths(today, 1);
    } else if (preset === "threeMonths") {
      start = getLastThreeMonthsStart();
    } else {
      start = subtractMonths(today, 12);
    }

    setDraftStartDate(startOfDay(start));
    setDraftEndDate(startOfDay(today));
    setCalendarMonth(start);
    setActiveDateField("start");
  };

  const applyDateRange = () => {
    const end = draftEndDate ? startOfDay(draftEndDate) : startOfDay(new Date());
    const start = draftStartDate ? startOfDay(draftStartDate) : end;

    if (start > end) {
      setSelectedStartDate(end);
      setSelectedEndDate(start);
    } else {
      setSelectedStartDate(start);
      setSelectedEndDate(end);
    }
    setShowCalendar(false);
  };

  // Show orders within the selected start and end dates, inclusive.
  const filteredOrders = selectedStartDate
    ? orders.filter((item) => {
        const date = orderDate(item.createdAt);
        const start = startOfDay(selectedStartDate);
        const end = endOfDay(selectedEndDate || new Date());

        return (
          date !== null &&
          date >= start &&
          date <= end
        );
      })
    : orders;

  const orderSections = useMemo(() => {
    const grouped = new Map<string, { title: string; data: any[] }>();
    filteredOrders.forEach((order) => {
      const date = orderDate(order.createdAt);
      const key = date
        ? `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
        : "unknown-date";
      if (!grouped.has(key)) {
        grouped.set(key, {
          title: date ? formatDateGroup(date) : "DATE UNAVAILABLE",
          data: [],
        });
      }
      grouped.get(key)!.data.push(order);
    });
    return Array.from(grouped.values());
  }, [filteredOrders]);

  return (
    <GradientBackground>
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />

      {/* HEADER */}
      <Text numberOfLines={1} style={styles.eyebrow}>YOUR ACCOUNT</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.title}>My Orders</Text>

      {/* DATE FILTER BUTTON */}
      <View style={styles.filterContainer}>
        <TouchableOpacity style={styles.dateButton} accessibilityRole="button" accessibilityLabel="Choose date range" onPress={openDatePicker}>
          <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
          <Text numberOfLines={1} style={styles.dateButtonText}>
            {selectedStartDate
              ? `${selectedStartDate.toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                })} – ${
                  selectedEndDate?.toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                  }) || "Today"
                }`
              : "All Dates"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.lastThreeMonthsButton,
            isLastThreeMonthsSelected && styles.lastThreeMonthsButtonActive,
          ]}
          onPress={() => {
            setSelectedStartDate(lastThreeMonthsStart);
            setSelectedEndDate(new Date());
            setCalendarMonth(lastThreeMonthsStart);
          }}
        >
          <Text
            style={[
              styles.lastThreeMonthsText,
              isLastThreeMonthsSelected && styles.lastThreeMonthsTextActive,
            ]}
          >
            Last 3 months
          </Text>
        </TouchableOpacity>

        {selectedStartDate && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setSelectedStartDate(null);
              setSelectedEndDate(null);
            }}
          >
            <Text numberOfLines={1} style={styles.clearText}>All dates</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ORDER COUNT */}
      <Text numberOfLines={1} style={styles.resultText}>
        {selectedStartDate
          ? `${filteredOrders.length} orders · ${selectedStartDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} to ${(selectedEndDate || new Date()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`
          : `${orders.length} total orders`}
      </Text>

      {!!loadError && !loading && (
        <View style={{ backgroundColor: "#FFF7E8", borderRadius: 16, padding: 16, marginBottom: 12 }}>
          <Text style={{ color: "#9A4A00", fontWeight: "700", marginBottom: 10 }}>{loadError}</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry loading orders" onPress={loadOrders}>
            <Text style={{ color: "#C81E5B", fontWeight: "900" }}>RETRY</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ORDERS LIST */}
      {loading ? (
        <View style={styles.stateCard}>
          <ActivityIndicator size="large" color="#FF2E7E" />
          <Text style={styles.message}>Loading orders…</Text>
        </View>
      ) : (
        <SectionList
          sections={orderSections}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          onRefresh={loadOrders}
          refreshing={loading}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <Text style={styles.dateGroupTitle}>{section.title}</Text>
          )}
          ListEmptyComponent={
            <View style={styles.stateCard}>
              <View style={styles.emptyIcon}>
                <Ionicons name="cube-outline" size={27} color="#FF2E7E" />
              </View>
              <Text numberOfLines={1} style={styles.emptyTitle}>
                {selectedStartDate ? "No orders in this date range" : "No orders yet"}
              </Text>
              <Text style={styles.message}>
                {selectedStartDate
                  ? "Try a wider date range to see more orders."
                  : "You haven't placed any orders yet."}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const firstItem =
              Array.isArray(item.items) && item.items.length ? item.items[0] : null;
            const extraCount =
              Array.isArray(item.items) && item.items.length > 1
                ? item.items.length - 1
                : 0;
            const stepIndex = trackingStepIndex(item.status);
            const cancelled = isCancelledOrReturned(item.status);
            return (
            <View style={styles.card}>
              <View style={styles.headerRow}>
                {firstItem?.image ? (
                  <Image
                    source={{ uri: firstItem.image }}
                    style={styles.thumb}
                    resizeMode="cover"
                    accessibilityLabel={firstItem?.name || "Ordered product"}
                  />
                ) : (
                  <LinearGradient
                    colors={["#FFE8D6", "#FFD6E8", "#E3D7FF"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.thumbPlaceholder}
                  >
                    <Ionicons name="shirt-outline" size={30} color="#FF2E7E" />
                  </LinearGradient>
                )}
                <View style={styles.headerText}>
                  <Text style={styles.orderId} numberOfLines={2}>
                    {Array.isArray(item.items) && item.items.length
                      ? item.items.map((entry: any) => entry?.name || entry?.productName || "Item").join(", ")
                      : "Your order"}
                  </Text>
                  <Text selectable style={styles.itemMeta}>Order #{displayOrderNumber(item)}</Text>
                  {!!firstItem && (
                    <Text style={styles.itemMeta} numberOfLines={1}>
                      {[
                        firstItem.size ? `Size ${firstItem.size}` : null,
                        firstItem.quantity ? `Qty ${firstItem.quantity}` : null,
                        extraCount ? `+${extraCount} more` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  )}
                  <Text numberOfLines={1} style={styles.dateText}>
                    ORDERED · {formatDateTime(item.createdAt)}
                  </Text>
                  {!!orderDeliveryLabel(item.createdAt, item.status) && (
                    <Text numberOfLines={1} style={styles.estimateText}>
                      {orderDeliveryLabel(item.createdAt, item.status)}
                    </Text>
                  )}
                </View>
                  <TouchableOpacity
                    style={styles.moreAction}
                    accessibilityRole="button"
                    accessibilityLabel="More actions for this order"
                    accessibilityState={{ expanded: expandedId === item.id }}
                    hitSlop={10}
                    onPress={() =>
                      setExpandedId((id) => (id === item.id ? null : item.id))
                    }
                  >
                    <Ionicons
                      name={
                        expandedId === item.id ? "close" : "ellipsis-horizontal"
                      }
                      size={18}
                      color="#0B1226"
                    />
                  </TouchableOpacity>
              </View>

              <View style={styles.totalRow}>
                <Text style={styles.total}>₹{Number(item.total || 0).toLocaleString("en-IN")}</Text>
                <View
                  style={[
                    styles.statusChip,
                    { backgroundColor: orderStatusColors(item.status).backgroundColor },
                  ]}
                >
                  <Text
                    style={[
                      styles.status,
                      { color: orderStatusColors(item.status).color },
                    ]}
                  >
                    {item.status || "Pending"}
                  </Text>
                </View>
              </View>

              {cancelled ? (
                <View style={styles.cancelledBanner}>
                  <Ionicons name="close-circle-outline" size={16} color="#B91C1C" />
                  <Text style={styles.cancelledText}>
                    This order was {(item.status || "cancelled").toLowerCase()}.
                  </Text>
                </View>
              ) : (
                <View
                  style={styles.progressWrap}
                  accessibilityLabel={`Delivery progress: ${TRACKING_STEPS[stepIndex]}`}
                >
                  <View style={styles.progressTrack}>
                    <LinearGradient
                      colors={["#FF8A00", "#FF2E7E"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[
                        styles.progressFill,
                        { width: `${(stepIndex / (TRACKING_STEPS.length - 1)) * 100}%` },
                      ]}
                    />
                  </View>
                  <View style={styles.progressSteps}>
                    {TRACKING_STEPS.map((label, index) => (
                      <View key={label} style={styles.progressStep}>
                        <View
                          style={[
                            styles.progressDot,
                            index < stepIndex && styles.progressDotDone,
                            index === stepIndex && styles.progressDotActive,
                          ]}
                        >
                          {index < stepIndex && (
                            <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                          )}
                        </View>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.progressLabel,
                            index === stepIndex && styles.progressLabelActive,
                            index < stepIndex && styles.progressLabelDone,
                          ]}
                        >
                          {label}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
              <TouchableOpacity style={styles.track} accessibilityRole="button" accessibilityLabel="Track this order"
                onPress={() => router.push(`/tracking/${item.id}`)}>
                <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.trackInner}>
                  <Ionicons name="navigate-outline" size={16} color="white" />
                  <Text style={styles.trackText}>Track order</Text>
                  <Ionicons name="chevron-forward" size={16} color="white" />
                </LinearGradient>
              </TouchableOpacity>
              {item.status === "Delivered" && (
                <View style={styles.actions}>
                  {
                    Array.isArray(item.items) &&
                    item.items.map(
                      (
                        product: {
                          id?: string;
                          name?: string;
                          productName?: string;
                          size?: string;
                        },
                        index: number,
                      ) =>
                        typeof product.id === "string" &&
                        product.id &&
                        !product.id.includes("/") ? (
                          <TouchableOpacity
                            key={index}
                            style={styles.action} accessibilityRole="button"
                            onPress={() =>
                              router.push({
                                pathname: "/product/[id]",
                                params: {
                                  id: product.id ?? "",
                                  preferredSize: product.size || "",
                                },
                              })
                            }
                          >
                            <Ionicons name="bag-add-outline" size={16} color="#374151" />
                        <View style={{flexShrink:1}}>
                          <Text numberOfLines={1} style={styles.actionLabel}>Buy again</Text>
                          <Text numberOfLines={1} style={styles.itemName}>{product.name || product.productName || "Item"}</Text>
                        </View>
                          </TouchableOpacity>
                        ) : null,
                    )}
                    <TouchableOpacity
                      style={styles.action} accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: "/returns/[id]",
                          params: { id: item.id },
                        })
                      }
                    >
                  <Ionicons name="swap-horizontal-outline" size={16} color="#374151" />
                  <Text numberOfLines={1} style={styles.actionLabel}>Return / Exchange</Text>
                </TouchableOpacity>
                </View>
              )}
              <TouchableOpacity style={[styles.action,{marginTop:8,flexBasis:"auto",flexGrow:0}]} accessibilityRole="button"
                onPress={() => router.push({pathname:"/store-tools",params:{mode:"support",order:item.id,orderNumber:displayOrderNumber(item)}})}>
                <Ionicons name="help-circle-outline" size={16} color="#374151" />
                <Text numberOfLines={1} style={styles.actionLabel}>Report issue</Text>
              </TouchableOpacity>
              {expandedId === item.id && (
                <View>
                <TouchableOpacity
                  style={styles.secondary}
                  accessibilityRole="button"
                  accessibilityLabel="Download order report as PDF"
                  onPress={() =>
                    download(
                      "Order-" + displayOrderNumber(item).replace(/[^A-Za-z0-9_-]/g, "_") + ".pdf",
                      "application/pdf",
                      receipt(item as any),
                    )
                  }
                >
                  
                  <Text numberOfLines={1} style={styles.actionLabel}>Save order receipt · PDF</Text>
                </TouchableOpacity>
                  {Array.isArray(item.cancelledItems) && item.cancelledItems.map((line: any, index: number) => (
                    <Text key={index} style={styles.actionLabel}>
                      Cancelled · {line.name || line.productName || "Item"} · {line.size} × {line.quantity}
                    </Text>
                  ))}
                  {item.status === "Placed" && item.paymentMethod === "COD" &&
                    item.paymentStatus === "Pending" && Array.isArray(item.items) &&
                    item.items.length > 1 && (
                      <View style={{ marginTop: 12, gap: 6 }}>
                        <Text style={styles.actionLabel}>Cancel one item</Text>
                        {item.couponCode || item.coupon || item.couponDiscount || item.discount || item.discountAmount ? (
                          <Text>For discounted orders, contact support to cancel one item.</Text>
                        ) : item.items.map((line: any, index: number) => {
                          const name = line.name || line.productName || "Item " + (index + 1);
                          const label = name + " · " + line.size + " × " + line.quantity;
                          const newTotalPaise = Math.round(item.total * 100) -
                            Math.round(line.price * 100) * line.quantity;
                          if (!Number.isSafeInteger(newTotalPaise) || newTotalPaise <= 0) {
                            return <Text key={index}>Contact support to cancel {name}.</Text>;
                          }
                          return (
                            <TouchableOpacity key={index} accessibilityRole="button"
                              style={styles.secondary}
                              onPress={() => showPremiumAlert(
                                "Cancel this item?",
                                label + "\nAll units of this line will be cancelled. Other items stay in your order. Delivery charge stays the same.\nNew COD total: ₹" +
                                  (newTotalPaise / 100).toLocaleString("en-IN"),
                                [
                                  { text: "Keep item" },
                                  { text: "Cancel item", style: "destructive", onPress: async () => {
                                    try {
                                      await market("cancelCODItem", {
                                        order: item.id, product: line.id, size: line.size,
                                        quantity: line.quantity, index, count: item.items.length,
                                        total: item.total, newTotalPaise,
                                      });
                                      showPremiumAlert("Item cancelled", label);
                                    } catch (error) {
                                      const reason = (error as { details?: { reason?: string } })?.details?.reason;
                                      showPremiumAlert("Unable to confirm cancellation",
                                        reason === "pricing" ? "Contact support to verify the order total." :
                                        reason === "inventory" ? "Contact support to verify this item's stock." :
                                        "Check the updated order before retrying.");
                                    } finally {
                                      await loadOrders();
                                    }
                                  } },
                                ],
                              )}>
                              <Text style={styles.actionLabel}>Cancel · {label}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  {item.status === "Placed" &&
                    item.paymentMethod === "COD" &&
                    item.paymentStatus === "Pending" && (
                      <TouchableOpacity
                        style={styles.secondary}
                        onPress={() =>
                          showPremiumAlert(
                            "Cancel this order?",
                            "All items will be cancelled.",
                            [
                              { text: "Keep order" },
                              {
                                text: "Cancel order",
                                style: "destructive",
                                onPress: async () => {
                                  try {
                                    await market("cancelCOD", {
                                      order: item.id,
                                    });
                                    await loadOrders();
                                  } catch (error) {
                                    const failure = error as { code?: string; details?: { reason?: string } };
                                    const code = failure?.code;
                                    const reason = failure?.details?.reason;
                                    logger.error("COD cancellation failed", { code, reason });
                                    await loadOrders();
                                    let message = "Check the latest order status or contact store support.";
                                    if (reason === "status") {
                                      message = "The order status changed. Only placed orders can be cancelled.";
                                    } else if (reason === "inventory") {
                                      message = "We couldn't verify stock for every item. Contact store support with your order number.";
                                    } else if (code === "functions/unauthenticated") {
                                      message = "Sign in again and retry.";
                                    } else if (code === "functions/unavailable" || code === "functions/deadline-exceeded") {
                                      message = "Cancellation couldn't be confirmed. Check your connection and refresh before retrying.";
                                    } else if (code === "functions/not-found") {
                                      message = "The cancellation service is unavailable. Contact store support.";
                                    }
                                    showPremiumAlert("Unable to confirm cancellation", message);
                                  }
                                },
                              },
                            ],
                          )
                        }
                      >
                        <Text style={styles.secondaryText}>
                          Cancel entire COD order
                        </Text>
                      </TouchableOpacity>
                    )}
                  {((item.status === "Placed" &&
                    item.paymentMethod === "ONLINE" &&
                    item.paymentStatus === "Paid") ||
                    (item.status === "Cancelled" &&
                      item.paymentMethod === "ONLINE" &&
                      item.paymentStatus === "Refund Pending")) && (
                      <TouchableOpacity
                        style={styles.secondary}
                        accessibilityRole="button"
                        onPress={() =>
                          showPremiumAlert(
                            item.status === "Cancelled"
                              ? "Retry refund?"
                              : "Cancel this order?",
                            item.status === "Cancelled"
                              ? "We will check Razorpay and start your full refund if it has not started."
                              : "All items will be cancelled and the full amount will be refunded to your original payment method.",
                            [
                              { text: "Keep order" },
                              {
                                text:
                                  item.status === "Cancelled"
                                    ? "Retry refund"
                                    : "Cancel & refund",
                                style: "destructive",
                                onPress: async () => {
                                  try {
                                    const result = await cancelOnlineOrder(item.id);
                                    await loadOrders();
                                    showPremiumAlert(
                                      result.paymentStatus === "Refunded"
                                        ? "Refund processed"
                                        : "Refund started",
                                      result.paymentStatus === "Refunded"
                                        ? "Your full refund is processed by Razorpay."
                                        : "Your full refund is started. Razorpay will credit your original payment method.",
                                    );
                                  } catch (error: any) {
                                    await loadOrders().catch(() => undefined);
                                    showPremiumAlert(
                                      "Unable to cancel",
                                      error?.message ||
                                        "Refresh the order or contact store support.",
                                    );
                                  }
                                },
                              },
                            ],
                          )
                        }
                      >
                        <Text style={styles.secondaryText}>
                          {item.status === "Cancelled"
                            ? "Retry refund"
                            : "Cancel order & get refund"}
                        </Text>
                      </TouchableOpacity>
                    )}
                  {item.status === "Cancelled" &&
                    item.paymentStatus === "Refunded" && (
                      <Text style={styles.secondaryText}>
                        Full refund processed to your original payment method.
                      </Text>
                    )}
                  {item.status === "Delivered" &&
                    Array.isArray(item.items) &&
                    item.items.map(
                      (
                        product: {
                          id?: string;
                          name?: string;
                          productName?: string;
                          size?: string;
                        },
                        index: number,
                      ) =>
                        typeof product.id === "string" &&
                        product.id &&
                        !product.id.includes("/") ? (
                          <TouchableOpacity
                            key={index}
                            style={styles.secondary}
                            onPress={() =>
                              router.push({
                                pathname: "/store-tools",
                                params: {
                                  mode: "rate",
                                  order: item.id,
                                  product: product.id,
                                },
                              })
                            }
                          >
                            <Text style={styles.secondaryText}>
                              Rate ·{" "}
                              {product.name || product.productName || "Item"}
                            </Text>
                          </TouchableOpacity>
                        ) : null,
                    )}
                </View>
              )}
            </View>
            );
          }}
        />
      )}

      {/* CUSTOM CALENDAR */}
      <Modal
        visible={showCalendar}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCalendar(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.calendarContainer}>
            <Text style={styles.rangeTitle}>SELECT DATE RANGE</Text>

            <View style={styles.dateInputs}>
              <TouchableOpacity
                style={[
                  styles.dateInput,
                  activeDateField === "start" && styles.activeDateInput,
                ]}
                onPress={() => setActiveDateField("start")}
              >
                <Text style={styles.dateInputText}>
                  {formatDateInput(draftStartDate)}
                </Text>
              </TouchableOpacity>
              <Text style={styles.dateSeparator}>–</Text>
              <TouchableOpacity
                style={[
                  styles.dateInput,
                  activeDateField === "end" && styles.activeDateInput,
                ]}
                onPress={() => setActiveDateField("end")}
              >
                <Text style={styles.dateInputText}>
                  {formatDateInput(draftEndDate)}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.presetRow}>
              {(
                [
                  ["Last week", "week"],
                  ["Last month", "month"],
                  ["Last 3 months", "threeMonths"],
                  ["Last year", "year"],
                ] as const
              ).map(([label, preset]) => (
                <TouchableOpacity
                  key={preset}
                  accessibilityRole="button"
                  style={styles.presetChip}
                  onPress={() => selectPreset(preset)}
                >
                  <Text style={styles.presetText}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* CALENDAR HEADER */}
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                style={styles.monthArrow}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                onPress={() => changeMonth(-1)}
              >
                <Text style={styles.arrowText}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.monthTitle}>
                {calendarMonth.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </Text>

              <TouchableOpacity
                style={styles.monthArrow}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                onPress={() => changeMonth(1)}
              >
                <Text style={styles.arrowText}>›</Text>
              </TouchableOpacity>
            </View>

            {/* WEEK DAYS */}
            <View style={styles.weekRow}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <Text key={day} style={styles.weekDay}>
                  {day}
                </Text>
              ))}
            </View>

            {/* CALENDAR DATES */}
            <View style={styles.daysGrid}>
              {calendarDays.map((date, index) => {
                if (!date) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }

                const isRangeStart =
                  !!draftStartDate && isSameDate(date, draftStartDate);
                const isRangeEnd =
                  !!draftEndDate && isSameDate(date, draftEndDate);
                const rangeStart = draftStartDate
                  ? startOfDay(draftStartDate)
                  : null;
                const rangeEnd = draftEndDate
                  ? endOfDay(draftEndDate)
                  : rangeStart;
                const isInRange =
                  !!rangeStart &&
                  !!rangeEnd &&
                  date >= rangeStart &&
                  date <= rangeEnd;
                const isToday = isSameDate(date, new Date());
                const isFuture = startOfDay(date) > startOfDay(new Date());

                return (
                  <TouchableOpacity
                    key={date.toISOString()}
                    style={[
                      styles.dayCell,
                      isInRange && styles.rangeDay,
                      isRangeStart && styles.rangeStartDay,
                      isRangeEnd && styles.rangeEndDay,
                      !isInRange && isToday && styles.todayDay,
                      isFuture && styles.futureDay,
                    ]}
                    disabled={isFuture}
                    onPress={() => selectDate(date)}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isRangeStart && styles.rangeEndpointText,
                        isRangeEnd && styles.rangeEndpointText,
                        !isInRange && isToday && styles.todayText,
                        isFuture && styles.futureDateText,
                      ]}
                    >
                      {date.getDate()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* CALENDAR FOOTER */}
            <View style={styles.calendarFooter}>
              <TouchableOpacity accessibilityRole="button" style={styles.footerCancelButton} onPress={() => setShowCalendar(false)}>
                <Text style={styles.footerCancel}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.applyButton}
                accessibilityRole="button"
                onPress={applyDateRange}
              >
                <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.applyButtonInner}>
                  <Text style={styles.applyButtonText}>Apply</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    backgroundColor: "transparent",
  },
  eyebrow: { color: "#B04A6B", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 5, lineHeight: 14, },

  title: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -1,
    marginBottom: 18,
    color: "#0B1226", lineHeight: 37, },

  filterContainer: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 15,
  },

  dateButton: {
    backgroundColor: "#0B1226",
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 999,
  },

  dateButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14, lineHeight: 18, },

  lastThreeMonthsButton: {
    backgroundColor: "#FFFFFF",
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 999,
    elevation: 1,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  lastThreeMonthsButtonActive: {
    backgroundColor: "#FFE3EE",
  },

  lastThreeMonthsText: {
    color: "#0B1226",
    fontWeight: "800",
    fontSize: 14, lineHeight: 18, },

  lastThreeMonthsTextActive: {
    color: "#0B1226",
  },

  clearButton: {
    backgroundColor: "#FFFFFF",
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 999,
  },

  clearText: {
    color: "#C81E5B",
    fontWeight: "800", fontSize: 14, lineHeight: 18, },

  resultText: {
    fontSize: 13,
    color: "#5B6478",
    marginBottom: 12,
    fontWeight: "600", lineHeight: 18, },

  listContent: {
    paddingBottom: 100,
    flexGrow: 1,
  },

  dateGroupTitle: {
    color: "#B04A6B",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 7,
    marginBottom: 9,
  },

  card: {
    // Luxury glass over the existing peach -> pink -> purple gradient.
    backgroundColor: "#FFFCFA",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    padding: 16,
    borderRadius: 26,
    marginBottom: 14,
    elevation: 3,
    shadowColor: "#FF2E7E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
  },
  thumb: { width: 72, height: 72, borderRadius: 18, backgroundColor: "#FFE3EE" },
  thumbPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1, minWidth: 0 },
  itemMeta: { color: "#5B6478", fontSize: 12, fontWeight: "700", marginTop: 4 },
  progressWrap: { marginTop: 16, paddingHorizontal: 2 },
  progressTrack: {
    position: "absolute",
    left: "10%",
    right: "10%",
    top: 9,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#F3D9E6",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 999 },
  progressSteps: { flexDirection: "row" },
  progressStep: { flex: 1, alignItems: "center", gap: 6 },
  progressDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#E7C9D8",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  progressDotDone: { backgroundColor: "#FF2E7E", borderColor: "#FF2E7E" },
  progressDotActive: {
    backgroundColor: "#FF8A00",
    borderColor: "#FFFFFF",
    elevation: 3,
    shadowColor: "#FF8A00",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
  },
  progressLabel: { color: "#8A93A6", fontSize: 10, fontWeight: "700", textAlign: "center" },
  progressLabelDone: { color: "#C81E5B" },
  progressLabelActive: { color: "#0B1226", fontWeight: "900" },
  cancelledBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 14,
    backgroundColor: "#FEE2E2",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  cancelledText: { color: "#B91C1C", fontSize: 13, fontWeight: "700", flexShrink: 1 },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 14 },
  statusChip: { backgroundColor: "#FFF1E6", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  stateCard: { alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#FFFFFF", borderRadius: 20, paddingHorizontal: 22, paddingVertical: 34, marginTop: 12, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14 },
  emptyIcon: { width: 62, height: 62, borderRadius: 31, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center" },
  emptyTitle: { color: "#0B1226", fontSize: 17, fontWeight: "900", textAlign: "center" },

  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  secondary: { minHeight: 44, justifyContent: "center" },
  secondaryText: { color: "#374151", fontSize: 14, fontWeight: "600", paddingVertical: 4 },
  orderId: {
    flex: 1,
    fontSize: 16,
    fontWeight: "bold",
    color: "#0B1226",
  },

  dateText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 5,
  },
  estimateText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#C81E5B",
    marginTop: 3,
  },

  total: {
    fontSize: 20,
    fontWeight: "900",
    color: "#0B1226",
  },

  status: {
    color: "#9A4A00",
    fontSize: 12,
    fontWeight: "800",
  },


  track: {marginTop:14, borderRadius:999, overflow:"hidden"},
  trackInner: {minHeight:50, borderRadius:999, flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7,paddingHorizontal:16},
  trackText:{fontSize:15,fontWeight:"700",color:"#fff"},
  actions:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:8},
  action:{flexGrow:1,flexBasis:132,minHeight:48,paddingHorizontal:8,paddingVertical:6,borderWidth:1,borderColor:"#F3D9E6",borderRadius:14,backgroundColor:"#FFF7FA",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:6},
  moreAction:{width:44,height:44,alignItems:"center",justifyContent:"center",borderRadius:22,backgroundColor:"#FFF1E6"},
  actionLabel:{color:"#0B1226",fontWeight:"700",fontSize:12,flexShrink:1},
  itemName:{color:"#4b5563",fontSize:11,marginTop:1},
  message: {
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
    color: "#5B6478",
  },

  // CALENDAR STYLES
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  calendarContainer: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
  },

  rangeTitle: {
    color: "#171728",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.7,
    marginBottom: 12,
  },

  dateInputs: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 11,
  },

  dateInput: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#E7D9E4",
    borderRadius: 12,
    justifyContent: "center",
    paddingHorizontal: 9,
  },

  activeDateInput: {
    borderColor: "#FF2E7E",
    borderWidth: 1.5,
  },

  dateInputText: {
    color: "#252535",
    fontSize: 12,
    fontWeight: "600",
  },

  dateSeparator: {
    color: "#777777",
    marginHorizontal: 8,
  },

  presetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 13,
    rowGap: 8,
    marginBottom: 13,
  },

  presetChip: { minHeight: 44, justifyContent: "center", backgroundColor: "#FFF1E6", borderRadius: 999, paddingHorizontal: 14 },
  presetText: {
    color: "#9A4A00",
    fontSize: 12,
    fontWeight: "800",
  },

  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },

  monthTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#0B1226",
  },

  monthArrow: {
    width: 44,
    height: 44,
    backgroundColor: "#FFF1E6",
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },

  arrowText: {
    fontSize: 28,
    color: "#0B1226",
    lineHeight: 32,
  },

  weekRow: {
    flexDirection: "row",
    marginBottom: 10,
  },

  weekDay: {
    width: "14.2857%",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "bold",
    color: "#6B7280",
  },

  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  dayCell: {
    width: "14.2857%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 30,
    marginBottom: 4,
  },

  dayText: {
    fontSize: 14,
    color: "#0B1226",
  },

  selectedDay: {
    backgroundColor: "#FF2E7E",
  },

  selectedDayText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },

  rangeDay: {
    backgroundColor: "#FFE3EE",
    borderRadius: 8,
  },

  rangeStartDay: {
    backgroundColor: "#FF2E7E",
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
  },

  rangeEndDay: {
    backgroundColor: "#FF2E7E",
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
  },

  rangeEndpointText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },

  futureDay: {
    opacity: 0.35,
  },

  futureDateText: {
    color: "#9CA3AF",
  },

  todayDay: {
    borderWidth: 1.5,
    borderColor: "#FF2E7E",
  },

  todayText: {
    fontWeight: "bold",
  },

  calendarFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginTop: 15,
    paddingTop: 15,
  },

  footerClear: {
    color: "#EF4444",
    fontWeight: "bold",
  },

  footerCancelButton: { minHeight: 48, justifyContent: "center", paddingHorizontal: 14 },
  footerCancel: {
    color: "#0B1226",
    fontWeight: "700",
  },

  applyButton: {
    borderRadius: 999,
    overflow: "hidden",
  },
  applyButtonInner: {
    minWidth: 120,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 20,
  },

  applyButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});



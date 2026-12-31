import { displayOrderNumber } from "../../src/services/orderNumber";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { doc, onSnapshot } from "firebase/firestore";

import { db } from "../../src/config/firebase";
import BottomNavigation from "../../src/components/BottomNavigation";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";
import { orderStatusColors } from "../../src/utils/orderStatusColors";
import { showPremiumAlert } from "../../src/components/PremiumDialog";

const steps = [
  { title: "Order placed", status: "Placed", detail: "We’ve received your order." },
  { title: "Preparing", status: "Packed", detail: "Your items are being prepared." },
  { title: "On the way", status: "Shipped", detail: "Your package has left our facility." },
  { title: "Out for delivery", status: "Out For Delivery", detail: "Your order is close." },
  { title: "Delivered", status: "Delivered", detail: "Enjoy your new gear." },
];

function trackingUrl(value: unknown) {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

function milestoneDate(value: unknown) {
  const date =
    value && typeof value === "object" && "toDate" in value && typeof value.toDate === "function"
      ? value.toDate()
      : typeof value === "string" ? new Date(value) : null;
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date.toLocaleString("en-IN") : "";
}

type OrderedItem = {
  name?: string; productName?: string; image?: string;
  size?: string; quantity?: number; price?: number;
};

function OrderItems({ items }: { items: OrderedItem[] }) {
  if (!items.length) return null;
  return (
    <View style={[styles.timelineCard, { marginBottom: 16 }]}>
      <Text style={[styles.sectionTitle, { marginBottom: 4 }]}>ITEMS IN THIS ORDER</Text>
      {items.map((item, index) => {
        const name = item.name || item.productName || "Item " + (index + 1);
        const price = Number(item.price);
        const details = [
          item.size && "Size " + item.size,
          item.quantity && "Qty " + item.quantity,
          item.price != null && Number.isFinite(price) && price >= 0
            ? "₹" + price.toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " each"
            : null,
        ].filter(Boolean).join(" · ");
        return (
          <View key={index} style={[styles.itemRow, index > 0 && styles.itemDivider]}>
            {item.image ? (
              <Image source={{ uri: item.image }} style={styles.itemPhoto} accessible={false} />
            ) : (
              <View style={styles.itemPhoto}>
                <Ionicons name="cube-outline" size={22} color="#FF2E7E" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{name}</Text>
              {!!details && <Text style={styles.itemDetails}>{details}</Text>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function OrderTracking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [orderNumber, setOrderNumber] = useState("");
  const [items, setItems] = useState<OrderedItem[]>([]);
  const [currentStatus, setCurrentStatus] = useState("Placed");
  const [loading, setLoading] = useState(true);
  const [orderFound, setOrderFound] = useState(true);
  const [milestones, setMilestones] = useState<Record<string, string>>({});
  const [tracking, setTracking] = useState<{ courier: string; number: string; url?: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    setItems([]);
    if (!id) {
      setOrderFound(false);
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, "orders", Array.isArray(id) ? id[0] : id),
      (snapshot) => {
        if (snapshot.exists()) {
          const order = snapshot.data();
          setOrderNumber(displayOrderNumber({ ...order, id: snapshot.id }));
          setItems(Array.isArray(order.items) ? order.items.filter(Boolean) : []);
          setCurrentStatus(order.status || "Placed");
          setMilestones({
            Shipped: milestoneDate(order.shippedAt),
            "Out For Delivery": milestoneDate(order.outForDeliveryAt),
            Delivered: milestoneDate(order.deliveredAt),
          });
          const details = order.tracking;
          if (details && typeof details.courier === "string" && typeof details.number === "string") {
            setTracking({ courier: details.courier, number: details.number, url: trackingUrl(details.url) });
          } else {
            setTracking(null);
          }
          setOrderFound(true);
        } else {
          setOrderFound(false);
        }
        setLoading(false);
      },
      () => {
        setOrderFound(false);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [id]);

  const status = currentStatus.toLowerCase();
  const normalizedStatus = status === "processing" ? "packed" : status === "pending" ? "placed" : status;
  const isCancelled = normalizedStatus === "cancelled";
  const isReturned = normalizedStatus === "returned";
  const isClosed = isCancelled || isReturned;
  const activeStepIndex = steps.findIndex(
    (step) => step.status.toLowerCase() === normalizedStatus,
  );
  const currentStep = steps[Math.max(activeStepIndex, 0)];

  if (loading) {
    return (
      <GradientBackground>
        <SafeAreaView style={styles.centerScreen}>
          <StatusBar style="dark" />
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#FF2E7E" />
            <Text style={styles.centerMessage}>Loading your order…</Text>
          </View>
        </SafeAreaView>
      </GradientBackground>
    );
  }

  if (!orderFound) {
    return (
      <GradientBackground>
        <SafeAreaView style={styles.centerScreen}>
          <StatusBar style="dark" />
          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="cube-outline" size={27} color="#FF2E7E" />
            </View>
            <Text numberOfLines={1} style={styles.emptyTitle}>Order not found</Text>
            <Text style={styles.emptyText}>We couldn’t find tracking details for this order.</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" style={styles.backButton} onPress={() => router.back()}>
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.backButtonInner}>
                <Ionicons name="arrow-back" size={16} color="#FFFFFF" />
                <Text style={styles.backButtonText}>GO BACK</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </GradientBackground>
    );
  }

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.backIcon}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={21} color={colors.black} />
          </TouchableOpacity>
          <Text numberOfLines={1} style={styles.wordmark}>DNA TSHIRT</Text>
          <View style={styles.headerSpacer} />
        </View>

        <Text numberOfLines={1} style={styles.eyebrow}>ORDER TRACKING</Text>
        <Text numberOfLines={1} style={styles.pageTitle}>{isReturned ? "ORDER RETURNED" : isCancelled ? "ORDER CANCELLED" : currentStep.title.toUpperCase()}</Text>
        <Text style={styles.introText}>
          {isReturned ? "The parcel has been returned to the store." : isCancelled ? "This order has been cancelled." : currentStep.detail}
        </Text>

        <View style={styles.orderCard}>
          <View style={styles.orderIcon}>
            <Ionicons name="cube-outline" size={22} color="#FF2E7E" />
          </View>
          <View style={styles.orderInfo}>
            <Text style={styles.cardLabel}>ORDER NUMBER</Text>
            <Text selectable style={styles.orderId}>{orderNumber}</Text>
          </View>
          <View style={[styles.statusChip, { backgroundColor: orderStatusColors(isReturned ? "Returned" : isCancelled ? "Cancelled" : currentStatus).backgroundColor }]}>
            <Text style={[styles.statusChipText, { color: orderStatusColors(isReturned ? "Returned" : isCancelled ? "Cancelled" : currentStatus).color }]}>
              {isReturned ? "Returned" : isCancelled ? "Cancelled" : currentStatus}
            </Text>
          </View>
        </View>

        <OrderItems items={items} />

        {isClosed ? (
          <View style={styles.cancelledCard}>
            <Ionicons name="close-circle-outline" size={23} color={colors.red} />
            <View style={styles.cancelledCopy}>
              <Text style={styles.cancelledTitle}>{isReturned ? "RETURNED" : "CANCELLED"}</Text>
              <Text style={styles.cancelledDetail}>Contact support if you need help with this order.</Text>
            </View>
          </View>
        ) : (
          <View style={styles.timelineCard}>
            <Text numberOfLines={1} style={styles.sectionTitle}>DELIVERY PROGRESS</Text>
            {steps.map((step, index) => {
              const complete = activeStepIndex >= index;
              const active = activeStepIndex === index;
              return (
                <View key={step.status} style={styles.stepRow}>
                  <View style={styles.stepRail}>
                    <View style={[styles.stepDot, complete && styles.stepDotComplete, active && styles.stepDotActive]}>
                      {complete && !active ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
                    </View>
                    {index < steps.length - 1 && (
                      <View style={[styles.stepLine, activeStepIndex > index && styles.stepLineComplete]} />
                    )}
                  </View>
                  <View style={styles.stepCopy}>
                    <Text style={[styles.stepTitle, complete && styles.stepTitleComplete]}>{step.title}</Text>
                    <Text style={styles.stepDetail}>{step.detail}</Text>
                    {milestones[step.status] ? <Text style={styles.stepDate}>{milestones[step.status]}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {!isClosed && tracking && (
          <View style={styles.courierCard}>
            <Text numberOfLines={1} style={styles.sectionTitle}>COURIER TRACKING</Text>
            <Text style={styles.courierName}>{tracking.courier}</Text>
            <Text style={styles.trackingNumber} selectable>{tracking.number}</Text>
            {tracking.url && (
              <TouchableOpacity
                accessibilityRole="link"
                accessibilityLabel={`Open ${tracking.courier} courier tracking`}
                style={styles.trackingLink}
                onPress={() => {
                  const url = tracking.url;
                  if (url) void Linking.openURL(url).catch(() => showPremiumAlert("Could not open tracking link"));
                }}
              >
                <Text style={styles.trackingLinkText}>Open courier tracking</Text>
                <Ionicons name="open-outline" size={15} color="#C81E5B" />
              </TouchableOpacity>
            )}
          </View>
        )}
        <View style={styles.helpCard}><Ionicons name="help-circle-outline" size={20} color="#C81E5B" /><Text style={styles.helpText}>Need help with this order? Contact our support team.</Text></View>
      </ScrollView>
      <BottomNavigation />
    </SafeAreaView>
    </GradientBackground>
  );
}

const colors = {
  background: "#FFFFFF",
  black: "#0B1226",
  gray: "#5B6478",
  light: "#FFF1E6",
  line: "#F3E4EC",
  red: "#C43131",
};


const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 125 },
  header: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20},
  backIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", elevation: 1, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8 },
  wordmark: { color: colors.black, fontSize: 15, fontWeight: "900", letterSpacing: 0.5, lineHeight: 18, },
  headerSpacer: { width: 44 },
  eyebrow: { color: "#B04A6B", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 6, lineHeight: 14, },
  pageTitle: { color: colors.black, fontSize: 30, lineHeight: 36, fontWeight: "900", letterSpacing: -0.8},
  introText: { color: colors.gray, fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 18},
  orderCard: { backgroundColor: "#FFFFFF", borderRadius: 18, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, minHeight: 80, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, marginBottom: 16, gap: 4 },
  orderIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center", marginRight: 12 },
  orderInfo: { flex: 1 },
  cardLabel: { color: "#B04A6B", fontSize: 10, fontWeight: "800", letterSpacing: 1.1, marginBottom: 4 },
  orderId: { color: colors.black, fontSize: 15, fontWeight: "800" },
  statusChip: { backgroundColor: "#FFF1E6", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  statusChipText: { color: "#9A4A00", fontSize: 11, fontWeight: "800" },
  courierCard: { backgroundColor: "#FFFFFF", borderRadius: 18, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, marginTop: 14, padding: 18 },
  courierName: { color: colors.black, fontSize: 15, fontWeight: "800" },
  trackingNumber: { color: colors.gray, marginTop: 5, fontSize: 14, fontWeight: "700" },
  trackingLink: { marginTop: 14, minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#FFE3EE", borderRadius: 999, paddingHorizontal: 16 },
  trackingLinkText: { color: "#C81E5B", fontWeight: "800", fontSize: 13 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  itemDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#D8CBD6" },
  itemPhoto: { width: 54, height: 62, borderRadius: 10, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center" },
  itemName: { color: colors.black, fontSize: 15, fontWeight: "800" },
  itemDetails: { color: "#545D70", fontSize: 13, marginTop: 4 },
  timelineCard: { backgroundColor: "#FFFFFF", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, borderRadius: 20, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 6 },
  sectionTitle: { color: colors.black, fontSize: 12, fontWeight: "900", letterSpacing: 1.1, marginBottom: 19 },
  stepRow: { minHeight: 64, flexDirection: "row" },
  stepRail: { width: 30, alignItems: "center" },
  stepDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: "#D8CBD6", backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", zIndex: 1 },
  stepDotComplete: { backgroundColor: "#FF2E7E", borderColor: "#FF2E7E" },
  stepDotActive: { width: 22, height: 22, borderRadius: 11, borderWidth: 6, borderColor: "#FF2E7E", backgroundColor: "#FFFFFF" },
  stepLine: { position: "absolute", top: 20, bottom: -1, width: 2, borderRadius: 1, backgroundColor: "#F3E4EC" },
  stepLineComplete: { backgroundColor: "#FF8A00" },
  stepCopy: { flex: 1, paddingLeft: 10, paddingBottom: 14 },
  stepTitle: { color: "#8A93A6", fontSize: 14, fontWeight: "600" },
  stepTitleComplete: { color: colors.black, fontWeight: "800" },
  stepDetail: { color: colors.gray, fontSize: 12, lineHeight: 17, marginTop: 4 },
  stepDate: { color: "#C81E5B", fontSize: 11, fontWeight: "700", marginTop: 5 },
  cancelledCard: { borderRadius: 18, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, backgroundColor: "#FFF5F5", flexDirection: "row", alignItems: "flex-start", padding: 18 },
  cancelledCopy: { flex: 1, marginLeft: 11 },
  cancelledTitle: { color: colors.red, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  cancelledDetail: { color: colors.gray, fontSize: 13, lineHeight: 19, marginTop: 5 },
  helpCard: { backgroundColor: "#FFFFFF", borderRadius: 18, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 14, marginTop: 16 },
  helpText: { flex: 1, color: colors.gray, fontSize: 13, lineHeight: 18, fontWeight: "600" },
  centerScreen: { flex: 1, backgroundColor: "transparent", alignItems: "center", justifyContent: "center", padding: 20 },
  stateCard: { backgroundColor: "#FFFFFF", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, borderRadius: 20, alignItems: "center", paddingHorizontal: 26, paddingVertical: 34, alignSelf: "stretch" },
  centerMessage: { color: colors.gray, fontSize: 14, fontWeight: "600", marginTop: 14 },
  emptyIcon: { width: 62, height: 62, borderRadius: 31, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center", marginBottom: 17 },
  emptyTitle: { color: colors.black, fontSize: 19, fontWeight: "900", textAlign: "center" },
  emptyText: { color: colors.gray, fontSize: 14, textAlign: "center", lineHeight: 20, marginTop: 8 },
  backButton: { borderRadius: 999, overflow: "hidden", marginTop: 22, alignSelf: "stretch" },
  backButtonInner: { minHeight: 52, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 22 },
  backButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", letterSpacing: 1 },
});

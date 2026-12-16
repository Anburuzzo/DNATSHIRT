import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

export default function OrderTracking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [currentStatus, setCurrentStatus] = useState("Placed");
  const [loading, setLoading] = useState(true);
  const [orderFound, setOrderFound] = useState(true);
  const [milestones, setMilestones] = useState<Record<string, string>>({});
  const [tracking, setTracking] = useState<{ courier: string; number: string; url?: string } | null>(null);

  useEffect(() => {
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
      <SafeAreaView style={styles.centerScreen}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={colors.black} />
        <Text style={styles.centerMessage}>LOADING ORDER</Text>
      </SafeAreaView>
    );
  }

  if (!orderFound) {
    return (
      <SafeAreaView style={styles.centerScreen}>
        <StatusBar style="dark" />
        <View style={styles.emptyIcon}>
          <Ionicons name="cube-outline" size={25} color={colors.black} />
        </View>
        <Text style={styles.emptyTitle}>ORDER NOT FOUND</Text>
        <Text style={styles.emptyText}>We couldn’t find tracking details for this order.</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>GO BACK</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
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
          <Text style={styles.wordmark}>DNA TSHIRT</Text>
          <View style={styles.headerSpacer} />
        </View>

        <Text style={styles.eyebrow}>ORDER TRACKING</Text>
        <Text style={styles.pageTitle}>{isReturned ? "ORDER RETURNED" : isCancelled ? "ORDER CANCELLED" : currentStep.title.toUpperCase()}</Text>
        <Text style={styles.introText}>
          {isReturned ? "The parcel has been returned to the store." : isCancelled ? "This order has been cancelled." : currentStep.detail}
        </Text>

        <View style={styles.orderCard}>
          <View style={styles.orderIcon}>
            <Ionicons name="cube-outline" size={22} color={colors.black} />
          </View>
          <View style={styles.orderInfo}>
            <Text style={styles.cardLabel}>ORDER NUMBER</Text>
            <Text style={styles.orderId} numberOfLines={1}>{Array.isArray(id) ? id[0] : id}</Text>
          </View>
          <Ionicons name="radio-button-on-outline" size={19} color={isClosed ? colors.red : colors.black} />
        </View>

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
            <Text style={styles.sectionTitle}>DELIVERY PROGRESS</Text>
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
                    {milestones[step.status] ? <Text style={styles.stepDetail}>{milestones[step.status]}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {!isClosed && tracking && (
          <View style={styles.courierCard}>
            <Text style={styles.sectionTitle}>COURIER TRACKING</Text>
            <Text style={styles.orderId}>{tracking.courier}</Text>
            <Text style={styles.trackingNumber} selectable>{tracking.number}</Text>
            {tracking.url && (
              <Text
                accessibilityRole="link"
                style={styles.trackingLink}
                onPress={() => {
                  const url = tracking.url;
                  if (url) void Linking.openURL(url).catch(() => Alert.alert("Could not open tracking link"));
                }}
              >
                Open courier tracking
              </Text>
            )}
          </View>
        )}
        <Text style={styles.helpText}>NEED HELP? Contact our support team.</Text>
      </ScrollView>
      <BottomNavigation />
    </SafeAreaView>
  );
}

const colors = {
  background: "#FFFFFF",
  black: "#111111",
  gray: "#777777",
  light: "#F3F3F3",
  line: "#E5E5E5",
  red: "#C43131",
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 125 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 30 },
  backIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.light, alignItems: "center", justifyContent: "center" },
  wordmark: { color: colors.black, fontSize: 15, fontWeight: "900", letterSpacing: 0.4 },
  headerSpacer: { width: 40 },
  eyebrow: { color: colors.gray, fontSize: 11, fontWeight: "800", letterSpacing: 1.6, marginBottom: 6 },
  pageTitle: { color: colors.black, fontSize: 29, lineHeight: 34, fontWeight: "900", letterSpacing: -0.8 },
  introText: { color: colors.gray, fontSize: 14, marginTop: 7, marginBottom: 23 },
  orderCard: { minHeight: 76, backgroundColor: colors.light, borderRadius: 7, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, marginBottom: 25 },
  orderIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", marginRight: 12 },
  orderInfo: { flex: 1 },
  cardLabel: { color: colors.gray, fontSize: 10, fontWeight: "800", letterSpacing: 1.1, marginBottom: 4 },
  orderId: { color: colors.black, fontSize: 13, fontWeight: "700" },
  courierCard: { marginTop: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 16 },
  trackingNumber: { color: colors.black, marginTop: 4, fontSize: 15, fontWeight: "700" },
  trackingLink: { marginTop: 12, color: colors.black, textDecorationLine: "underline", fontWeight: "700" },
  timelineCard: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 6 },
  sectionTitle: { color: colors.black, fontSize: 12, fontWeight: "900", letterSpacing: 1.1, marginBottom: 19 },
  stepRow: { minHeight: 62, flexDirection: "row" },
  stepRail: { width: 28, alignItems: "center" },
  stepDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: "#BDBDBD", backgroundColor: colors.background, alignItems: "center", justifyContent: "center", zIndex: 1 },
  stepDotComplete: { backgroundColor: colors.black, borderColor: colors.black },
  stepDotActive: { width: 20, height: 20, borderRadius: 10, borderWidth: 5, borderColor: colors.black, backgroundColor: colors.background },
  stepLine: { position: "absolute", top: 18, bottom: -1, width: 1, backgroundColor: colors.line },
  stepLineComplete: { backgroundColor: colors.black },
  stepCopy: { flex: 1, paddingLeft: 10, paddingBottom: 12 },
  stepTitle: { color: "#969696", fontSize: 14, fontWeight: "600" },
  stepTitleComplete: { color: colors.black, fontWeight: "800" },
  stepDetail: { color: colors.gray, fontSize: 11, marginTop: 4 },
  cancelledCard: { backgroundColor: "#FFF5F5", borderWidth: 1, borderColor: "#F1D6D6", borderRadius: 8, flexDirection: "row", alignItems: "flex-start", padding: 16 },
  cancelledCopy: { flex: 1, marginLeft: 11 },
  cancelledTitle: { color: colors.red, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  cancelledDetail: { color: colors.gray, fontSize: 12, lineHeight: 18, marginTop: 5 },
  helpText: { color: colors.gray, fontSize: 11, fontWeight: "600", letterSpacing: 0.3, marginTop: 20 },
  centerScreen: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 24 },
  centerMessage: { color: colors.gray, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: 13 },
  emptyIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.light, alignItems: "center", justifyContent: "center", marginBottom: 17 },
  emptyTitle: { color: colors.black, fontSize: 20, fontWeight: "900", letterSpacing: 0.3 },
  emptyText: { color: colors.gray, fontSize: 14, textAlign: "center", lineHeight: 20, marginTop: 8 },
  backButton: { minWidth: 150, minHeight: 46, backgroundColor: colors.black, alignItems: "center", justifyContent: "center", borderRadius: 5, marginTop: 20 },
  backButtonText: { color: colors.background, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
});

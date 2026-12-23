import {useReviewerState} from "../../src/services/reviews";
import { useContext, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { auth } from "../../src/config/firebase";
import { logoutUser } from "../../src/services/authService";
import { AuthContext } from "../../src/context/AuthContext";
import { openAdminApplication, requestAdminAccess } from "../../src/services/adminAccessService";

import { openAdminDashboard } from "../../src/services/adminDashboardService";

type IconName = keyof typeof Ionicons.glyphMap;

const accountItems: Array<{ label: string; icon: IconName; onPress: () => void }> = [
  {
    label: "Personal information",
    icon: "person-outline",
    onPress: () =>
      Alert.alert("Personal information", "Signed in as " + (auth.currentUser?.email || "your account")),
  },
  { label: "Addresses", icon: "location-outline", onPress: () => router.push("/address") },
  { label: "Notifications", icon: "notifications-outline", onPress: () => router.push("/notification") },
  {
    label: "Admin Dashboard",
    icon: "desktop-outline",
    onPress: () => void openAdminDashboard().catch((error) => Alert.alert("Could not open dashboard", error.message)),
  },
  { label: "Store admin", icon: "briefcase-outline", onPress: () => router.push("/admin") },
];

export default function Profile() {
  const [loggingOut, setLoggingOut] = useState(false);
  const [requestingAdmin, setRequestingAdmin] = useState(false);
  const { accountType } = useContext(AuthContext);
  const user = auth.currentUser;
  const {allowed:reviewer,status:reviewStatus,retry}=useReviewerState();
  const isOwner=user?.uid==="csZYq2Qf9Nf5RihzR4VABKl6MQb2";
 const isAdmin = accountType === "admin";
  const visibleAccountItems = accountItems.filter((item) => isAdmin || !["Store admin", "Admin Dashboard"].includes(item.label));
  const displayName = user?.displayName || user?.email?.split("@")[0] || "there";

  const handleAdminRequest = async () => {
    if (requestingAdmin) return;
    setRequestingAdmin(true);
    try {
      const result = await requestAdminAccess();
      if (result.status === "approved") {
        Alert.alert("Admin approved", "Sign out and back in to open Store Admin.");
      } else if (result.status === "rejected") {
        Alert.alert("Request rejected", "Contact the store admin if you need help.");
      } else {
        const message = result.verificationEmailSent
          ? "Verify your email using the link we sent, then upload your documents for owner review."
          : result.verificationEmailNeeded
            ? "Your request is saved. The verification email could not be sent. Try again shortly."
            : "Your email is verified. Upload your documents for owner review.";
        Alert.alert("Admin request saved", message, [
          { text: "Later", style: "cancel" },
          { text: "Upload documents", onPress: () => void openAdminApplication().catch(() => Alert.alert("Could not open application")) },
        ]);
      }
    } catch (error) {
      Alert.alert("Could not request admin access", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setRequestingAdmin(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutUser();
      router.replace("/login");
    } catch (error: any) {
      Alert.alert("Could not log out", error?.message || "Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Text style={styles.wordmark}>DNA<Text style={styles.wordmarkAccent}>T</Text>SHIRT</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            style={styles.notificationButton}
            onPress={() => router.push("/notification")}
          >
            <Ionicons name="notifications-outline" size={21} color={colors.black} />
          </TouchableOpacity>
        </View>

        <Text style={styles.eyebrow}>MEMBER PROFILE</Text>
        <Text style={styles.pageTitle}>YOUR ACCOUNT</Text>

        <View style={styles.memberRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.memberCopy}>
            <Text style={styles.memberGreeting}>Hey, {displayName}</Text>
            {!!user?.email && <Text style={styles.memberEmail}>{user.email}</Text>}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.gray} />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.ordersCard}
          onPress={() => router.push("/orders")}
          activeOpacity={0.85}
        >
          <View style={styles.ordersIcon}>
            <Ionicons name="cube-outline" size={22} color={colors.black} />
          </View>
          <View style={styles.ordersCopy}>
            <Text style={styles.ordersTitle}>ORDERS & TRACKING</Text>
            <Text style={styles.ordersSubtitle}>Check your latest order</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.quickLinks}>
          <QuickLink
            icon="heart-outline"
            label="WISHLIST"
            onPress={() => router.push("/wishlist")}
          />
          <QuickLink
            icon="pricetag-outline"
            label="COUPONS"
            onPress={() => Alert.alert("Coupons", "There are no coupons available right now.")}
          />
        </View>

        <Text style={styles.sectionTitle}>ACCOUNT SETTINGS</Text>
        <View style={styles.settingsList}>
          {reviewStatus==="offline"&&<TouchableOpacity style={styles.adminRequestCard} onPress={retry}><Text>Couldn’t check staff access · Retry</Text></TouchableOpacity>}
 {reviewer&&<TouchableOpacity style={styles.adminRequestCard} onPress={()=>router.push("/product-reviews")}><Ionicons name="clipboard-outline" size={22}/><Text style={styles.adminRequestTitle}>  Product reviews</Text></TouchableOpacity>}
          {[["support","Store support"],...(reviewer?[["history","Review activity"]]:[]),...(isOwner?[["owner","Team & moderation"]]:[])].map(([mode,label])=><SettingsRow key={mode} label={label} icon="chatbox-outline" last={false} onPress={()=>router.push({pathname:"/store-tools",params:{mode}})}/>)}
 {visibleAccountItems.map((item, index) => (
            <SettingsRow
              key={item.label}
              icon={item.icon}
              label={item.label}
              onPress={item.onPress}
              last={index === visibleAccountItems.length - 1}
            />
          ))}
        </View>

        {!isAdmin && !reviewer && (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.adminRequestCard}
            onPress={handleAdminRequest}
            disabled={requestingAdmin}
          >
            <Ionicons name="briefcase-outline" size={21} color={colors.black} />
            <View style={styles.adminRequestCopy}>
              <Text style={styles.adminRequestTitle}>Request admin access</Text>
              <Text style={styles.adminRequestSubtitle}>Ask the store owner to approve your account</Text>
            </View>
            {requestingAdmin ? <ActivityIndicator size="small" color={colors.black} /> : <Ionicons name="chevron-forward" size={18} color={colors.gray} />}
          </TouchableOpacity>
        )}

        <Text style={[styles.sectionTitle, styles.activityTitle]}>MY ACTIVITY</Text>
        <SettingsRow
          icon="receipt-outline"
          label="Order history"
          onPress={() => router.push("/orders")}
          last
        />

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.logoutButton}
          onPress={handleLogout}
          disabled={loggingOut}
          activeOpacity={0.7}
        >
          <Ionicons name="log-out-outline" size={19} color={colors.black} />
          <Text style={styles.logoutText}>{loggingOut ? "SIGNING OUT…" : "LOG OUT"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function QuickLink({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={styles.quickLink}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Ionicons name={icon} size={19} color={colors.black} />
      <Text style={styles.quickLinkLabel}>{label}</Text>
      <Ionicons name="arrow-forward" size={16} color={colors.gray} />
    </TouchableOpacity>
  );
}

function SettingsRow({
  icon,
  label,
  onPress,
  last = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={[styles.settingsRow, !last && styles.settingsDivider]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons name={icon} size={20} color={colors.black} />
      <Text style={styles.settingsLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.gray} />
    </TouchableOpacity>
  );
}

const colors = {
  background: "#FFFFFF",
  black: "#111111",
  gray: "#777777",
  lightGray: "#F2F2F2",
  divider: "#E6E6E6",
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 130 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 27 },
  wordmark: { color: colors.black, fontSize: 21, fontWeight: "900", letterSpacing: -0.8 },
  wordmarkAccent: { color: colors.gray },
  notificationButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lightGray, alignItems: "center", justifyContent: "center" },
  eyebrow: { color: colors.gray, fontSize: 11, fontWeight: "700", letterSpacing: 1.7, marginBottom: 5 },
  pageTitle: { color: colors.black, fontSize: 31, lineHeight: 36, fontWeight: "900", letterSpacing: -1.1, marginBottom: 21 },
  memberRow: { flexDirection: "row", alignItems: "center", marginBottom: 22 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.lightGray, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.black, fontSize: 18, fontWeight: "800" },
  memberCopy: { flex: 1, marginLeft: 12 },
  memberGreeting: { color: colors.black, fontSize: 16, fontWeight: "700" },
  memberEmail: { color: colors.gray, fontSize: 12, marginTop: 3 },
  ordersCard: { minHeight: 82, backgroundColor: colors.black, borderRadius: 7, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, marginBottom: 11 },
  ordersIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", marginRight: 13 },
  ordersCopy: { flex: 1 },
  ordersTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", letterSpacing: 0.7 },
  ordersSubtitle: { color: "#C9C9C9", fontSize: 12, marginTop: 5 },
  quickLinks: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  quickLink: { width: "48.5%", minHeight: 54, backgroundColor: colors.lightGray, borderRadius: 6, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  quickLinkLabel: { flex: 1, color: colors.black, fontSize: 11, fontWeight: "800", letterSpacing: 0.45 },
  sectionTitle: { color: colors.black, fontSize: 13, fontWeight: "800", letterSpacing: 0.9, marginBottom: 5 },
  settingsList: { marginBottom: 23 },
  adminRequestCard: { minHeight: 64, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.divider, borderRadius: 6, marginTop: -9, marginBottom: 22 },
  adminRequestCopy: { flex: 1, marginLeft: 12 },
  adminRequestTitle: { color: colors.black, fontSize: 13, fontWeight: "700" },
  adminRequestSubtitle: { color: colors.gray, fontSize: 11, marginTop: 4 },
  settingsRow: { minHeight: 53, flexDirection: "row", alignItems: "center" },
  settingsDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  settingsLabel: { flex: 1, color: colors.black, fontSize: 14, fontWeight: "500", marginLeft: 13 },
  activityTitle: { marginBottom: 5 },
  logoutButton: { minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider, marginTop: 17, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  logoutText: { color: colors.black, fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
});


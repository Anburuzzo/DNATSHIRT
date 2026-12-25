import {useReviewerState} from "../../src/services/reviews";
import { useContext, useState } from "react";
import {
  ActivityIndicator,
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
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";
import GradientBackground from "../../src/components/GradientBackground";

import { auth } from "../../src/config/firebase";
import { logoutUser } from "../../src/services/authService";
import { AuthContext } from "../../src/context/AuthContext";
import { openAdminApplication, requestAdminAccess } from "../../src/services/adminAccessService";

import { openAdminDashboard } from "../../src/services/adminDashboardService";

type IconName = keyof typeof Ionicons.glyphMap;
import { showPremiumAlert } from "../../src/components/PremiumDialog";

const accountItems: Array<{ label: string; icon: IconName; onPress: () => void }> = [
  {
    label: "Personal information",
    icon: "person-outline",
    onPress: () =>
      showPremiumAlert("Personal information", "Signed in as " + (auth.currentUser?.email || "your account")),
  },
  { label: "Addresses", icon: "location-outline", onPress: () => router.push("/address") },
  { label: "Notifications", icon: "notifications-outline", onPress: () => router.push("/notification") },
  {
    label: "Admin Dashboard",
    icon: "desktop-outline",
    onPress: () => void openAdminDashboard().catch((error) => showPremiumAlert("Could not open dashboard", error.message)),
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
        showPremiumAlert("Admin approved", "Sign out and back in to open Store Admin.");
      } else if (result.status === "rejected") {
        showPremiumAlert("Request rejected", "Contact the store admin if you need help.");
      } else {
        const message = result.verificationEmailSent
          ? "Verify your email using the link we sent, then upload your documents for owner review."
          : result.verificationEmailNeeded
            ? "Your request is saved. The verification email could not be sent. Try again shortly."
            : "Your email is verified. Upload your documents for owner review.";
        showPremiumAlert("Admin request saved", message, [
          { text: "Later", style: "cancel" },
          { text: "Upload documents", onPress: () => void openAdminApplication().catch(() => showPremiumAlert("Could not open application")) },
        ]);
      }
    } catch (error) {
      showPremiumAlert("Could not request admin access", error instanceof Error ? error.message : "Please try again.");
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
      showPremiumAlert("Could not log out", error?.message || "Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View accessibilityLabel="DNA TSHIRT">
            <Svg width={92} height={38} viewBox="0 0 118 46">
              <Defs>
                <SvgLinearGradient id="dnaAProfile" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FF8A00" />
                  <Stop offset="1" stopColor="#FF2E7E" />
                </SvgLinearGradient>
              </Defs>
              <SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">
                DN<TSpan fill="url(#dnaAProfile)">A</TSpan>
              </SvgText>
            </Svg>
            <Text style={styles.logoSub}>T S H I R T</Text>
          </View>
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
        <Text style={styles.pageTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>YOUR ACCOUNT</Text>

        <View style={styles.memberRow}>
          <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
            <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
          </LinearGradient>
          <View style={styles.memberCopy}>
            <Text style={styles.memberGreeting}>Hey, {displayName}</Text>
            {!!user?.email && <Text style={styles.memberEmail}>{user.email}</Text>}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.gray} />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Orders and tracking"
          style={styles.ordersCard}
          onPress={() => router.push("/orders")}
          activeOpacity={0.85}
        >
          <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.ordersGradient}>
          <View style={styles.ordersIcon}>
            <Ionicons name="cube-outline" size={22} color={colors.black} />
          </View>
          <View style={styles.ordersCopy}>
            <Text style={styles.ordersTitle}>ORDERS & TRACKING</Text>
            <Text style={styles.ordersSubtitle}>Check your latest order</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </LinearGradient>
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
            onPress={() => showPremiumAlert("Coupons", "There are no coupons available right now.")}
          />
        </View>

        <Text style={styles.sectionTitle}>ACCOUNT SETTINGS</Text>
        <View style={styles.settingsList}>
          {reviewStatus==="offline"&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry checking staff access" style={styles.adminRequestCard} onPress={retry}><Text style={styles.adminRequestTitle}>Couldn’t check staff access · Retry</Text></TouchableOpacity>}
 {reviewer&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Product reviews" style={styles.adminRequestCard} onPress={()=>router.push("/product-reviews")}><Ionicons name="clipboard-outline" size={22} color="#C2185B"/><Text style={styles.adminRequestTitle}>  Product reviews</Text></TouchableOpacity>}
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
            <Ionicons name="briefcase-outline" size={21} color="#C2185B" />
            <View style={styles.adminRequestCopy}>
              <Text style={styles.adminRequestTitle}>Request admin access</Text>
              <Text style={styles.adminRequestSubtitle}>Ask the store owner to approve your account</Text>
            </View>
            {requestingAdmin ? <ActivityIndicator size="small" color={colors.black} /> : <Ionicons name="chevron-forward" size={18} color={colors.gray} />}
          </TouchableOpacity>
        )}

        <Text style={[styles.sectionTitle, styles.activityTitle]}>HELP & LEGAL</Text>
        <View style={styles.settingsList}>
          <SettingsRow icon="shield-checkmark-outline" label="Privacy Policy" onPress={() => router.push("/privacy")} />
          <SettingsRow icon="document-text-outline" label="Terms & Conditions" onPress={() => router.push("/terms")} />
          <SettingsRow icon="resize-outline" label="Size guide" onPress={() => router.push("/size-guide")} />
          <SettingsRow icon="trash-outline" label="Delete account" last onPress={() => showPremiumAlert(
            "Delete account?",
            "Account deletion is handled by store support so your orders and refunds stay safe. Send a message saying \"Delete my account\" and we will confirm and delete your account and personal information. Order records we must keep by law may be retained.",
            [
              { text: "Cancel", style: "cancel" },
              { text: "Contact support", style: "destructive", onPress: () => router.push({ pathname: "/store-tools", params: { mode: "support" } }) },
            ],
          )} />
        </View>

        <Text style={[styles.sectionTitle, styles.activityTitle]}>MY ACTIVITY</Text>
        <View style={styles.activityCard}>
        <SettingsRow
          icon="receipt-outline"
          label="Order history"
          onPress={() => router.push("/orders")}
          last
        />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.logoutButton}
          onPress={handleLogout}
          disabled={loggingOut}
          activeOpacity={0.7}
        >
          <Ionicons name="log-out-outline" size={19} color="#C2185B" />
          <Text style={styles.logoutText}>{loggingOut ? "SIGNING OUT…" : "LOG OUT"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
    </GradientBackground>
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
      accessibilityLabel={label}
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
      accessibilityLabel={label}
      style={[styles.settingsRow, !last && styles.settingsDivider]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.settingsIcon}>
        <Ionicons name={icon} size={19} color="#C2185B" />
      </View>
      <Text style={styles.settingsLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.gray} />
    </TouchableOpacity>
  );
}

const colors = {
  background: "transparent",
  black: "#0B1226",
  gray: "#5B6478",
  lightGray: "#FFF0F6",
  divider: "#EEF0F6",
  card: "#FFFFFF",
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 130 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24 },
  logoSub: { color: colors.black, fontSize: 11, fontWeight: "800", letterSpacing: 4.5, marginTop: -2 },
  notificationButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: "center", justifyContent: "center",
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 14, elevation: 3,
  },
  eyebrow: { color: "#FF2E7E", fontSize: 11, fontWeight: "800", letterSpacing: 1.7, marginBottom: 5 },
  pageTitle: { color: colors.black, fontSize: 30, lineHeight: 36, fontWeight: "900", letterSpacing: -0.6, marginBottom: 18 },
  memberRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: 20, padding: 16, marginBottom: 14,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 3,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  memberCopy: { flex: 1, marginLeft: 13 },
  memberGreeting: { color: colors.black, fontSize: 16, fontWeight: "800" },
  memberEmail: { color: colors.gray, fontSize: 13, marginTop: 3 },
  ordersCard: { borderRadius: 20, overflow: "hidden", marginBottom: 12 },
  ordersGradient: { minHeight: 84, flexDirection: "row", alignItems: "center", paddingHorizontal: 16 },
  ordersIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", marginRight: 13 },
  ordersCopy: { flex: 1 },
  ordersTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "900", letterSpacing: 0.7 },
  ordersSubtitle: { color: "#FFE8F1", fontSize: 12, marginTop: 4 },
  quickLinks: { flexDirection: "row", justifyContent: "space-between", marginBottom: 26 },
  quickLink: {
    width: "48.5%", minHeight: 56, backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14,
    flexDirection: "row", alignItems: "center", gap: 8,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 2,
  },
  quickLinkLabel: { flex: 1, color: colors.black, fontSize: 11, fontWeight: "800", letterSpacing: 0.45 },
  sectionTitle: { color: colors.black, fontSize: 13, fontWeight: "900", letterSpacing: 0.9, marginBottom: 10 },
  settingsList: {
    backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6, marginBottom: 16,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 3,
  },
  activityCard: {
    backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 3,
  },
  adminRequestCard: {
    minHeight: 60, paddingHorizontal: 14, flexDirection: "row", alignItems: "center",
    borderWidth: 1.5, borderColor: "#FFD1E3", backgroundColor: "#FFF5F9", borderRadius: 16, marginVertical: 8,
  },
  adminRequestCopy: { flex: 1, marginLeft: 12 },
  adminRequestTitle: { color: colors.black, fontSize: 14, fontWeight: "700" },
  adminRequestSubtitle: { color: colors.gray, fontSize: 12, marginTop: 3 },
  settingsRow: { minHeight: 56, flexDirection: "row", alignItems: "center" },
  settingsDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  settingsIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.lightGray, alignItems: "center", justifyContent: "center" },
  settingsLabel: { flex: 1, color: colors.black, fontSize: 14, fontWeight: "600", marginLeft: 12 },
  activityTitle: { marginBottom: 10 },
  logoutButton: {
    minHeight: 54, backgroundColor: colors.card, borderRadius: 16, marginTop: 18,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 2,
  },
  logoutText: { color: "#C2185B", fontSize: 13, fontWeight: "900", letterSpacing: 0.8 },
});

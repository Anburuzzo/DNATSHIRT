import { CartContext } from "../../src/context/CartContext";
import { TextInput, KeyboardFrame, FormScroll } from "../../src/components/KeyboardForm";
import { StaffChatLink } from "../../src/components/StaffChatLink";
import {useReviewerState} from "../../src/services/reviews";
import { useContext, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  StatusBar as NativeStatusBar,
  Modal,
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
import { changePassword, getProfileDetails, hasPasswordProvider, logoutUser, updateProfileDetails } from "../../src/services/authService";
import { isValidPhone, normalizePhone } from "../../src/utils/validation";
import { AuthContext } from "../../src/context/AuthContext";
import { openAdminApplication, requestAdminAccess } from "../../src/services/adminAccessService";

import { openAdminDashboard } from "../../src/services/adminDashboardService";
import { deleteMyAccount } from "../../src/services/accountDeletion";

type IconName = keyof typeof Ionicons.glyphMap;
import { showPremiumAlert } from "../../src/components/PremiumDialog";

const accountItems: Array<{ label: string; icon: IconName; onPress: () => void }> = [
  { label: "Addresses", icon: "location-outline", onPress: () => router.push("/address") },
  { label: "My Following Stores", icon: "storefront-outline", onPress: () => router.push("/following") },
  { label: "Notifications", icon: "notifications-outline", onPress: () => router.push("/notification") },
  {
    label: "Admin Dashboard",
    icon: "desktop-outline",
    onPress: () => void openAdminDashboard().catch((error) => showPremiumAlert("Could not open dashboard", error.message)),
  },
  { label: "Store admin", icon: "briefcase-outline", onPress: () => router.push("/admin") },
];

// Android dialogs can resize independently of the activity. Reserve only
// the part of this dialog still covered after native window resizing.
function editOverlap(height: number, keyboardTop: number | undefined, statusBar: number) {
  if (!height || keyboardTop == null || keyboardTop <= 0) return 0;
  return Math.max(0, height + statusBar - keyboardTop + 8);
}

function useEditInset(visible: boolean) {
  const [height, setHeight] = useState(0);
  const [top, setTop] = useState<number>();
  useEffect(() => {
    if (!visible || Platform.OS !== "android") return;
    setTop(Keyboard.metrics()?.screenY);
    const show = Keyboard.addListener("keyboardDidShow", event => setTop(event.endCoordinates.screenY));
    const hide = Keyboard.addListener("keyboardDidHide", () => setTop(undefined));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [visible]);
  const inset = visible && Platform.OS === "android"
    ? editOverlap(height, top, NativeStatusBar.currentHeight ?? 0)
    : 0;
  return { inset, setHeight };
}

export default function Profile() {
  const [loggingOut, setLoggingOut] = useState(false);
  const [requestingAdmin, setRequestingAdmin] = useState(false);
  const { cartItems } = useContext(CartContext);
  const { accountType } = useContext(AuthContext);
  const user = auth.currentUser;
  const {allowed:reviewer,status:reviewStatus,retry}=useReviewerState();
  const isOwner=accountType === "admin" && user?.uid==="csZYq2Qf9Nf5RihzR4VABKl6MQb2";
 const isAdmin = accountType === "admin";
  const visibleAccountItems = accountItems.filter((item) => isAdmin || !["Store admin", "Admin Dashboard"].includes(item.label));
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [editVisible, setEditVisible] = useState(false);
  const editKeyboard = useEditInset(editVisible);
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const confirmDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteMyAccount(deletePassword || undefined);
      setDeleteVisible(false);
      showPremiumAlert("Account deleted", "Your account and personal information have been deleted.");
      router.replace("/login");
    } catch (error: any) {
      showPremiumAlert("Could not delete account", error?.message || "Try again or contact store support.");
    } finally {
      setDeleting(false);
    }
  };
  const displayName = profileName || user?.displayName || user?.email?.split("@")[0] || "there";

  useEffect(() => {
    let active = true;
    getProfileDetails().then((details) => {
      if (!active) return;
      setProfileName(details.name);
      setProfilePhone(details.phone);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const saveProfile = async () => {
    if (!profileName.trim()) { showPremiumAlert("Name needed", "Enter your name."); return; }
    if (profilePhone.trim() && !isValidPhone(profilePhone)) {
      showPremiumAlert("Check phone number", "Enter a valid phone number (7 to 15 digits), or leave it empty.");
      return;
    }
    if (newPassword || currentPassword || confirmPassword) {
      if (!currentPassword) { showPremiumAlert("Current password needed", "Enter your current password to change it."); return; }
      if (newPassword.length < 6) { showPremiumAlert("Password too short", "New password must be at least 6 characters."); return; }
      if (newPassword !== confirmPassword) { showPremiumAlert("Passwords do not match", "New password and confirm password must match."); return; }
    }
    try {
      setSavingProfile(true);
      if (newPassword) await changePassword(currentPassword, newPassword);
      await updateProfileDetails(profileName, normalizePhone(profilePhone));
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setEditVisible(false);
      showPremiumAlert("Profile saved", newPassword ? "Your profile and password are updated." : "Your profile is updated.");
    } catch (error: any) {
      showPremiumAlert("Could not save profile", error?.message || "Please try again.");
    } finally { setSavingProfile(false); }
  };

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

        <Text numberOfLines={1} style={styles.eyebrow}>YOUR ACCOUNT</Text>
        <Text style={styles.pageTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>My Profile</Text>

        <View style={styles.memberRow}>
          <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
            <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
          </LinearGradient>
          <View style={styles.memberCopy}>
            <Text style={styles.memberGreeting} numberOfLines={1}>Hey, {displayName}</Text>
            {!!user?.email && <Text style={styles.memberEmail} numberOfLines={1}>{user.email}</Text>}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Edit Profile"
              style={styles.editProfileButton}
              onPress={() => setEditVisible(true)}
              activeOpacity={0.85}
            >
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.editProfileInner}>
                <Ionicons name="create-outline" size={14} color="#FFFFFF" />
                <Text style={styles.editProfileText}>Edit Profile</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.tilesRow}>
          <Tile icon="cube-outline" label="My Orders" onPress={() => router.push("/orders")} />
          <Tile icon="heart-outline" label="Wishlist" onPress={() => router.push("/wishlist")} />
          <Tile icon="location-outline" label="Addresses" onPress={() => router.push("/address")} />
          <Tile
            icon="pricetag-outline"
            label="Coupons"
            onPress={() => cartItems.length
              ? router.push({ pathname: "/checkout", params: { offers: "1" } })
              : showPremiumAlert("Coupons", "Add a product to your cart to check eligible offers at checkout.")}
          />
        </View>

        <Text numberOfLines={1} style={styles.sectionTitle}>ACCOUNT SETTINGS</Text>
        <View style={styles.settingsList}>
          {!!user && !isAdmin && <StaffChatLink key={user.uid} uid={user.uid} />}
          {reviewStatus==="offline"&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry checking staff access" style={styles.adminRequestCard} onPress={retry}><Text numberOfLines={1} style={styles.adminRequestTitle}>Couldn’t check staff access · Retry</Text></TouchableOpacity>}
 {reviewer&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Product reviews" style={styles.adminRequestCard} onPress={()=>router.push("/product-reviews")}><Ionicons name="clipboard-outline" size={22} color="#C2185B"/><Text numberOfLines={1} style={styles.adminRequestTitle}>  Product reviews</Text></TouchableOpacity>}
          {[["support","Store support"],...(reviewer?[["history","Review activity"]]:[]),...(isOwner?[["owner","Team & moderation"]]:[])].map(([mode,label])=><SettingsRow key={mode} label={label} icon="chatbox-outline" last={false} onPress={()=>router.push({pathname:"/store-tools",params:{mode}})}/>)}
 <SettingsRow icon="person-outline" label="Personal information" onPress={() => setEditVisible(true)} />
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
              <Text numberOfLines={1} style={styles.adminRequestTitle}>Request admin access</Text>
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
          <SettingsRow icon="trash-outline" label="Delete account" last onPress={() => setDeleteVisible(true)} />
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
          <Text numberOfLines={1} style={styles.logoutText}>{loggingOut ? "SIGNING OUT…" : "LOG OUT"}</Text>
        </TouchableOpacity>
      </ScrollView>
        <Modal visible={editVisible} transparent animationType="slide" onRequestClose={() => setEditVisible(false)}>
          <KeyboardFrame style={styles.modalOverlay}>
            <View style={{ flex: 1 }} onLayout={event => editKeyboard.setHeight(event.nativeEvent.layout.height)}>
              <View style={{ flex: 1, justifyContent: "flex-end", marginBottom: editKeyboard.inset }}>
                <View style={styles.modalCard}>
                  <View style={styles.modalHeader}>
                    <Text numberOfLines={1} style={styles.modalTitle}>Personal information</Text>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close personal information" style={styles.closeButton} onPress={() => setEditVisible(false)}>
                      <Ionicons name="close" size={20} color={colors.black} />
                    </TouchableOpacity>
                  </View>
                  <FormScroll style={{ flexShrink: 1 }} keyboardDismissMode="none" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
                    <Text style={styles.fieldLabel}>EMAIL</Text>
                    <Text style={styles.emailText}>{user?.email || ""}</Text>
                    <Text style={styles.fieldLabel}>NAME</Text>
                    <TextInput accessibilityLabel="Name" style={styles.input} value={profileName} onChangeText={setProfileName} placeholder="Your name" placeholderTextColor="#9CA3AF" autoCorrect={false} />
                    <Text style={styles.fieldLabel}>PHONE NUMBER</Text>
                    <TextInput accessibilityLabel="Phone number" style={styles.input} value={profilePhone} onChangeText={setProfilePhone} placeholder="Phone number" placeholderTextColor="#9CA3AF" keyboardType="phone-pad" autoCorrect={false} />
                    {hasPasswordProvider() ? (
                      <>
                        <Text numberOfLines={1} style={styles.sectionTitle}>CHANGE PASSWORD</Text>
                        <Text style={styles.fieldLabel}>CURRENT PASSWORD</Text>
                        <TextInput accessibilityLabel="Current password" style={styles.input} value={currentPassword} onChangeText={setCurrentPassword} placeholder="Current password" placeholderTextColor="#9CA3AF" secureTextEntry autoCorrect={false} />
                        <Text style={styles.fieldLabel}>NEW PASSWORD</Text>
                        <TextInput accessibilityLabel="New password" style={styles.input} value={newPassword} onChangeText={setNewPassword} placeholder="New password" placeholderTextColor="#9CA3AF" secureTextEntry autoCorrect={false} />
                        <Text style={styles.fieldLabel}>CONFIRM NEW PASSWORD</Text>
                        <TextInput accessibilityLabel="Confirm new password" style={styles.input} value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirm new password" placeholderTextColor="#9CA3AF" secureTextEntry autoCorrect={false} />
                      </>
                    ) : (
                      <Text style={styles.emailText}>Password change is not available for Google/Apple sign-in.</Text>
                    )}
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Save profile" accessibilityState={{ disabled: savingProfile, busy: savingProfile }} style={[styles.saveButton, savingProfile && styles.buttonDisabled]} onPress={saveProfile} disabled={savingProfile}>
                      <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveButtonInner}>
                        {savingProfile ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>SAVE</Text>}
                      </LinearGradient>
                    </TouchableOpacity>
                  </FormScroll>
                </View>
              </View>
            </View>
          </KeyboardFrame>
        </Modal>
        <Modal visible={deleteVisible} transparent animationType="slide" onRequestClose={() => setDeleteVisible(false)}>
          <KeyboardFrame style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text numberOfLines={1} style={styles.modalTitle}>Delete account?</Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close delete account" style={styles.closeButton} onPress={() => setDeleteVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.black} />
                </TouchableOpacity>
              </View>
              <FormScroll keyboardShouldPersistTaps="handled">
              <Text style={styles.emailText}>This permanently deletes your account, addresses and personal information. Order records we must keep by law are anonymised. This cannot be undone.</Text>
              {hasPasswordProvider() ? (
                <>
                  <Text style={styles.fieldLabel}>CURRENT PASSWORD</Text>
                  <TextInput accessibilityLabel="Current password to delete account" style={styles.input} value={deletePassword} onChangeText={setDeletePassword} placeholder="Current password" placeholderTextColor="#9CA3AF" secureTextEntry autoCorrect={false} />
                </>
              ) : null}
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Permanently delete my account" accessibilityState={{ disabled: deleting, busy: deleting }} style={[styles.saveButton, deleting && styles.buttonDisabled]} onPress={confirmDeleteAccount} disabled={deleting}>
                <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveButtonInner}>
                  {deleting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>DELETE MY ACCOUNT</Text>}
                </LinearGradient>
              </TouchableOpacity>
              </FormScroll>
            </View>
          </KeyboardFrame>
        </Modal>
    </SafeAreaView>
    </GradientBackground>
  );
}

function Tile({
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
      style={styles.tile}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tileIcon}>
        <Ionicons name={icon} size={20} color="#FFFFFF" />
      </LinearGradient>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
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
      <Text numberOfLines={1} style={styles.settingsLabel}>{label}</Text>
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
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 130 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20},
  logoSub: { color: colors.black, fontSize: 11, fontWeight: "800", letterSpacing: 4.5, marginTop: -2, lineHeight: 14, },
  notificationButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: "center", justifyContent: "center",
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 14, elevation: 3,
  },
  eyebrow: { color: "#B04A6B", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 5, lineHeight: 14, },
  pageTitle: { color: colors.black, fontSize: 32, lineHeight: 37, fontWeight: "900", letterSpacing: -1, marginBottom: 18 },
  memberRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, padding: 18, marginBottom: 14,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 3,
  },
  avatar: { width: 62, height: 62, borderRadius: 31, borderWidth: 2, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#FFFFFF", fontSize: 24, fontWeight: "900" },
  memberCopy: { flex: 1, marginLeft: 13 },
  memberGreeting: { color: colors.black, fontSize: 18, fontWeight: "800" },
  memberEmail: { color: colors.gray, fontSize: 13, marginTop: 3 },
  editProfileButton: { alignSelf: "flex-start", borderRadius: 999, overflow: "hidden", marginTop: 10 },
  editProfileInner: { minHeight: 36, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999 },
  editProfileText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  tilesRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 26 },
  tile: {
    width: "23.5%", minHeight: 86, backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)",
    borderRadius: 20, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 2,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 2,
  },
  tileIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  tileLabel: { color: colors.black, fontSize: 11, fontWeight: "800", lineHeight: 14, },
  sectionTitle: { color: colors.black, fontSize: 13, fontWeight: "900", letterSpacing: 0.9, marginBottom: 10 },
  settingsList: {
    backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, paddingHorizontal: 16, paddingVertical: 6, marginBottom: 16,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 3,
  },
  activityCard: {
    backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, paddingHorizontal: 16, paddingVertical: 6,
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
  settingsLabel: { flex: 1, color: colors.black, fontSize: 14, fontWeight: "600", marginLeft: 12, lineHeight: 18, },
  activityTitle: { marginBottom: 10 },
  logoutButton: {
    minHeight: 54, backgroundColor: colors.card, borderRadius: 16, marginTop: 18,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 2,
  },
  logoutText: { color: "#C2185B", fontSize: 13, fontWeight: "900", letterSpacing: 0.8 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(11,18,38,0.45)" },
  modalCard: { maxHeight: "92%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  modalTitle: { color: colors.black, fontSize: 20, fontWeight: "900" },
  closeButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFF1E6", alignItems: "center", justifyContent: "center" },
  fieldLabel: { color: colors.black, fontSize: 10, fontWeight: "900", letterSpacing: 0.7, marginBottom: 7, marginTop: 10 },
  emailText: { color: colors.gray, fontSize: 14, marginBottom: 6 },
  input: { minHeight: 50, borderWidth: 1, borderColor: "#E7D9E4", borderRadius: 14, paddingHorizontal: 14, color: colors.black, fontSize: 14, backgroundColor: "#FFF7FA" },
  saveButton: { borderRadius: 999, overflow: "hidden", marginTop: 16 },
  saveButtonInner: { minHeight: 54, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  buttonDisabled: { opacity: 0.55 },
  saveButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", letterSpacing: 0.7 },
});

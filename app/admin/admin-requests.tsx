import {auth} from "../../src/config/firebase";import {Redirect} from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AdminRequest, getPendingAdminRequests, reviewAdminRequest } from "../../src/services/adminAccessService";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";
import { showPremiumAlert } from "../../src/components/PremiumDialog";

export default function AdminRequestsScreen(){return auth.currentUser?.uid==="csZYq2Qf9Nf5RihzR4VABKl6MQb2"?<OwnerRequests/>:<Redirect href="/profile"/>}
function OwnerRequests(){
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      setError("");
      setRequests(await getPendingAdminRequests());
    } catch (e: any) {
      setError(e?.message || "Admin requests could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadRequests(); }, [loadRequests]));

  const review = (item: AdminRequest, decision: "approve" | "reject") => {
    const action = decision === "approve" ? "Approve" : "Reject";
    showPremiumAlert(`${action} admin access?`, `${action} ${item.email}'s request?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: action,
        style: decision === "reject" ? "destructive" : "default",
        onPress: async () => {
          try {
            setBusyUid(item.uid);
            await reviewAdminRequest(item.uid, decision);
            setRequests((current) => current.filter((request) => request.uid !== item.uid));
            showPremiumAlert(decision === "approve" ? "Admin approved" : "Request rejected", decision === "approve" ? `${item.email} can access Store Admin after signing in again.` : "The request has been rejected.");
          } catch (e: any) {
            showPremiumAlert("Could not review request", e?.message || "Please try again.");
          } finally {
            setBusyUid(null);
          }
        },
      },
    ]);
  };

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" style={styles.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#0B1226" />
        </TouchableOpacity>
        <View style={styles.headerCopy}><Text numberOfLines={1} style={styles.eyebrow}>STORE MANAGEMENT</Text><Text numberOfLines={1} style={styles.title}>Admin requests</Text></View>
      </View>
      <ScrollView
        contentContainerStyle={requests.length ? styles.list : styles.emptyList}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadRequests(true)} tintColor="#FF3D8A" colors={["#FF3D8A"]} />}
      >
        {loading ? <View style={styles.empty}><ActivityIndicator color="#FF3D8A" size="large" /><Text style={styles.emptyText}>Loading requests…</Text></View> : error ? <Text style={styles.error}>{error}</Text> : requests.length === 0 ? (
          <View style={styles.empty}><Text numberOfLines={1} style={styles.emptyTitle}>All caught up</Text><Text style={styles.emptyText}>New admin access requests will appear here.</Text></View>
        ) : requests.map((item) => (
          <View key={item.uid} style={styles.card}>
            <View style={styles.cardHeading}><View style={styles.avatar}><Ionicons name="person-outline" size={20} color="#B23A6B" /></View><View style={styles.details}><Text numberOfLines={1} style={styles.email}>{item.email}</Text><Text style={styles.meta}>{item.createdAt ? `Requested ${new Date(item.createdAt).toLocaleDateString("en-IN")}` : "Admin access requested"}</Text><Text style={[styles.meta, item.emailVerified ? styles.verified : styles.unverified]}>{item.emailVerified ? "EMAIL VERIFIED" : "EMAIL VERIFICATION REQUIRED"}</Text></View><View style={styles.pending}><Text numberOfLines={1} style={styles.pendingText}>PENDING</Text></View></View>
            <Text style={styles.note}>Approving grants this account access to store orders, products and settings.</Text>
            <View style={styles.actions}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={"Reject " + item.email} style={styles.rejectButton} onPress={() => review(item, "reject")} disabled={busyUid !== null}><Text style={styles.rejectText}>Reject</Text></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={"Approve " + item.email} style={[styles.approveButton, !item.emailVerified && styles.disabledButton]} onPress={() => review(item, "approve")} disabled={busyUid !== null || !item.emailVerified}>
                <LinearGradient colors={item.emailVerified ? ["#FF8A3D", "#FF3D8A"] : ["#C9C2CE", "#C9C2CE"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.approveGradient}>
                  {busyUid === item.uid ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.approveText}>Approve</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.5, color: "#B23A6B", lineHeight: 14, },
  title: { marginTop: 2, fontSize: 22, fontWeight: "800", color: "#0B1226", lineHeight: 27, },
  list: { padding: 16, gap: 12, paddingBottom: 32, paddingHorizontal: 16, paddingTop: 4, },
  emptyList: { flexGrow: 1, justifyContent: "center", padding: 24 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16, shadowColor: "#7A4A6B", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  cardHeading: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFE4F0", alignItems: "center", justifyContent: "center", marginRight: 11 },
  details: { flex: 1 },
  email: { color: "#0B1226", fontSize: 15, fontWeight: "800" },
  meta: { color: "#606571", fontSize: 12, marginTop: 4 },
  pending: { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: "#FFF1D6", borderRadius: 999 },
  pendingText: { color: "#904212", fontSize: 10, fontWeight: "900", letterSpacing: 0.7 },
  note: { color: "#606571", fontSize: 13, lineHeight: 19, marginTop: 14 },
  verified: { color: "#126342", fontWeight: "800" },
  unverified: { color: "#904212", fontWeight: "800" },
  actions: { flexDirection: "row", gap: 9, marginTop: 15 },
  rejectButton: { flex: 1, minHeight: 50, borderWidth: 1.5, borderColor: "#F3B8C2", backgroundColor: "#FFFFFF", borderRadius: 16, alignItems: "center", justifyContent: "center" },
  rejectText: { color: "#B32135", fontSize: 14, fontWeight: "800" },
  approveButton: { flex: 1, minHeight: 50, borderRadius: 16, overflow: "hidden" },
  approveGradient: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center" },
  disabledButton: { opacity: 0.6 },
  approveText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  empty: { alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 20, padding: 28, gap: 8, shadowColor: "#7A4A6B", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  emptyTitle: { color: "#0B1226", fontSize: 18, fontWeight: "800" },
  emptyText: { color: "#606571", fontSize: 13, marginTop: 4, textAlign: "center", lineHeight: 19 },
  error: { color: "#B32135", backgroundColor: "#FFE8EA", borderRadius: 14, padding: 14, textAlign: "center", fontWeight: "700", overflow: "hidden" },
});

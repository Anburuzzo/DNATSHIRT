import {auth} from "../../src/config/firebase";import {Redirect} from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AdminRequest, getPendingAdminRequests, reviewAdminRequest } from "../../src/services/adminAccessService";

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
    Alert.alert(`${action} admin access?`, `${action} ${item.email}'s request?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: action,
        style: decision === "reject" ? "destructive" : "default",
        onPress: async () => {
          try {
            setBusyUid(item.uid);
            await reviewAdminRequest(item.uid, decision);
            setRequests((current) => current.filter((request) => request.uid !== item.uid));
            Alert.alert(decision === "approve" ? "Admin approved" : "Request rejected", decision === "approve" ? `${item.email} can access Store Admin after signing in again.` : "The request has been rejected.");
          } catch (e: any) {
            Alert.alert("Could not review request", e?.message || "Please try again.");
          } finally {
            setBusyUid(null);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" style={styles.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#111111" />
        </TouchableOpacity>
        <View style={styles.headerCopy}><Text style={styles.eyebrow}>STORE MANAGEMENT</Text><Text style={styles.title}>ADMIN REQUESTS</Text></View>
      </View>
      <ScrollView
        contentContainerStyle={requests.length ? styles.list : styles.emptyList}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadRequests(true)} tintColor="#111111" colors={["#111111"]} />}
      >
        {loading ? <ActivityIndicator color="#111111" /> : error ? <Text style={styles.error}>{error}</Text> : requests.length === 0 ? (
          <View style={styles.empty}><Text style={styles.emptyTitle}>ALL CAUGHT UP</Text><Text style={styles.emptyText}>New admin access requests will appear here.</Text></View>
        ) : requests.map((item) => (
          <View key={item.uid} style={styles.card}>
            <View style={styles.cardHeading}><View style={styles.avatar}><Ionicons name="person-outline" size={19} color="#111111" /></View><View style={styles.details}><Text style={styles.email}>{item.email}</Text><Text style={styles.meta}>{item.createdAt ? `Requested ${new Date(item.createdAt).toLocaleDateString("en-IN")}` : "Admin access requested"}</Text><Text style={[styles.meta, item.emailVerified ? styles.verified : styles.unverified]}>{item.emailVerified ? "EMAIL VERIFIED" : "EMAIL VERIFICATION REQUIRED"}</Text></View><View style={styles.pending}><Text style={styles.pendingText}>PENDING</Text></View></View>
            <Text style={styles.note}>Approving grants this account access to store orders, products and settings.</Text>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.rejectButton} onPress={() => review(item, "reject")} disabled={busyUid !== null}><Text style={styles.rejectText}>REJECT</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.approveButton, !item.emailVerified && styles.disabledButton]} onPress={() => review(item, "approve")} disabled={busyUid !== null || !item.emailVerified}>
                {busyUid === item.uid ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.approveText}>APPROVE</Text>}
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  header: { flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 20, paddingVertical: 17, borderBottomWidth: 1, borderColor: "#EEEEEE" },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#F2F2F2", alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1 },
  eyebrow: { fontSize: 9, fontWeight: "800", letterSpacing: 1.4, color: "#737373" },
  title: { marginTop: 4, fontSize: 21, fontWeight: "900", color: "#111111", letterSpacing: -0.4 },
  list: { padding: 17, gap: 12 },
  emptyList: { flexGrow: 1, justifyContent: "center", padding: 24 },
  card: { borderWidth: 1, borderColor: "#E7E7E7", borderRadius: 7, padding: 15 },
  cardHeading: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 39, height: 39, borderRadius: 20, backgroundColor: "#F2F2F2", alignItems: "center", justifyContent: "center", marginRight: 11 },
  details: { flex: 1 },
  email: { color: "#111111", fontSize: 14, fontWeight: "800" },
  meta: { color: "#737373", fontSize: 11, marginTop: 4 },
  pending: { paddingHorizontal: 8, paddingVertical: 5, backgroundColor: "#F2F2F2", borderRadius: 3 },
  pendingText: { color: "#555555", fontSize: 8, fontWeight: "900", letterSpacing: 0.7 },
  note: { color: "#737373", fontSize: 12, lineHeight: 17, marginTop: 14 },
  verified: { color: "#15803D", fontWeight: "800" },
  unverified: { color: "#B45309", fontWeight: "800" },
  actions: { flexDirection: "row", gap: 9, marginTop: 15 },
  rejectButton: { flex: 1, minHeight: 43, borderWidth: 1, borderColor: "#D8D8D8", borderRadius: 4, alignItems: "center", justifyContent: "center" },
  rejectText: { color: "#111111", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  approveButton: { flex: 1, minHeight: 43, backgroundColor: "#111111", borderRadius: 4, alignItems: "center", justifyContent: "center" },
  disabledButton: { backgroundColor: "#A3A3A3" },
  approveText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  empty: { alignItems: "center" },
  emptyTitle: { color: "#111111", fontSize: 18, fontWeight: "900", letterSpacing: 0.7 },
  emptyText: { color: "#737373", fontSize: 13, marginTop: 8, textAlign: "center" },
  error: { color: "#B91C1C", textAlign: "center" },
});

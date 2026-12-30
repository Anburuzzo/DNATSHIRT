import { useCallback, useContext, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { httpsCallable } from "firebase/functions";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthContext } from "../../src/context/AuthContext";
import { functions } from "../../src/config/firebase";
import { isApprovedAdminEmail } from "../../src/config/accountRoles";

type Permission = "reviewer" | "support";
type Member = {
  uid: string; name: string; staffId: string; email: string; lastLogin: string | null;
  reviewer: boolean; support: boolean; external: boolean; role: string;
  admin: boolean; blocked: boolean; verified: boolean;
  activity: null | { today: number; approved: number; rejected: number; changes: number; replies: number;
    history: { action: string; target: string; at: string }[] };
};
const call = httpsCallable<Record<string, unknown>, Member[] | boolean>(functions, "staffManagement");
const names = { reviewer: "Product review", support: "Seller chat" };
const time = (date: string) => new Date(date).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
});

export default function Team() {
  const { user, accountType } = useContext(AuthContext);
  if (accountType !== "admin" || !user?.emailVerified || !isApprovedAdminEmail(user.email) ||
    user.uid !== "csZYq2Qf9Nf5RihzR4VABKl6MQb2") return <Redirect href="/profile" />;
  return <Directory />;
}

function Directory() {
  const [members, setMembers] = useState<Member[]>([]);
  const [query, search] = useState("");
  const [email, edit] = useState("");
  const [expanded, expand] = useState("");
  const [adding, add] = useState(false);
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const request = ++generation.current;
    wait(true);
    fail(false);
    try {
      const { data } = await call({ action: "list" });
      if (!Array.isArray(data)) throw Error();
      if (request === generation.current) setMembers(data);
    } catch {
      if (request === generation.current) { setMembers([]); fail(true); }
    } finally {
      if (request === generation.current) wait(false);
    }
  }, []);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { generation.current++; };
  }, [load]));

  function change(action: Permission, member?: Member) {
    const address = (member?.email || email).trim().toLowerCase();
    const enabled = !member?.[action];
    if (busy) return;
    if (enabled && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) return Alert.alert("Enter the staff email");
    Alert.alert((enabled ? "Grant " : "Remove ") + names[action] + " access?",
      (address || member?.staffId) + "\n" + (action === "support" ? "Read and reply to seller conversations." :
        "Review product photos and approve, reject or request changes."), [
        { text: "Cancel", style: "cancel" },
        { text: enabled ? "Grant" : "Remove", onPress: async () => {
          wait(true);
          try {
            await call({ action, email: address, enabled, ...(member ? { uid: member.uid } : {}) });
            edit(""); add(false); search("");
            await load();
          } catch (e: any) {
            wait(false);
            Alert.alert("Access update failed", e?.code === "functions/failed-precondition" ?
              e.message : "Check the verified account email and your owner access, then retry.");
          }
        } },
      ]);
  }
  const visible = members.filter(m => [m.name, m.email, m.staffId].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <SafeAreaView style={s.page}>
    <View style={s.row}>
      <Pressable hitSlop={12} accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace("/admin")}>
        <Ionicons name="arrow-back" size={24} />
      </Pressable>
      <Text style={s.title}>Staff management</Text>
      <Pressable onPress={() => add(!adding)} hitSlop={10} accessibilityLabel="Add staff">
        <Ionicons name={adding ? "close" : "person-add-outline"} size={24} />
      </Pressable>
    </View>
    <FlatList keyboardDismissMode="on-drag" data={visible} refreshing={busy} onRefresh={() => { if (!busy) void load(); }}
      keyboardShouldPersistTaps="handled" keyExtractor={item => item.uid}
      ListHeaderComponent={<>
    {adding && <View style={s.card}>
      <Text style={s.bold}>Grant one permission</Text>
      <Text style={s.sub}>Use an existing verified account. Seller chat requires a non-admin account.</Text>
      <TextInput style={s.input} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" returnKeyType="done"
        value={email} onChangeText={edit} placeholder="Staff email" accessibilityLabel="Staff email" />
      <View style={s.row}>{(["reviewer", "support"] as const).map(key =>
        <Pressable key={key} disabled={busy} style={s.button} onPress={() => change(key)}><Text style={s.white}>{names[key]}</Text></Pressable>)}</View>
    </View>}
    <TextInput style={s.input} returnKeyType="search" placeholder="Search name, email or staff ID" accessibilityLabel="Search staff" value={query} onChangeText={search} />
    <Text style={s.sub}>{members.length} staff records · Daily totals in IST · Pull to refresh</Text>
      </>}
      ListEmptyComponent={busy ? <ActivityIndicator /> : <Pressable style={s.card} onPress={load}>
        <Text>{failed ? "Staff list unavailable. Tap to retry." : query ? "No matching staff." : "No staff yet. Tap the person icon to add someone."}</Text>
      </Pressable>}
      renderItem={({ item: m }) => {
        const a = m.activity;
        const open = expanded === m.uid;
        return <View style={s.card}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => expand(open ? "" : m.uid)}>
            <View style={s.row}>
              <Text style={[s.bold, { flex: 1 }]}>{m.name || m.email || m.staffId}</Text>
              <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} />
            </View>
            {!!m.name && <Text style={s.sub}>{m.email}</Text>}
            <Text selectable style={s.sub}>{m.staffId} · {m.blocked ? "Unavailable" : !m.verified ? "Email unverified" :
              [m.reviewer && "Reviewer", m.support && "Seller chat", m.external && m.role].filter(Boolean).join(" · ") || "No permissions"}</Text>
            <Text style={s.accent}>{a?.today || 0} reviews and replies today</Text>
          </Pressable>
          {open && <>
            <Text style={s.sub}>Last sign-in · {m.lastLogin ? time(m.lastLogin) + " IST" : "Unavailable"}</Text>
            {(["reviewer","support"] as const).map(key => {
              if (key === "support" && m.external) return <Text key={key} style={s.sub}>Existing web role · Manage chat access in web admin.</Text>;
              const disabled = busy || (!m[key] && (m.blocked || !m.verified || (key === "support" && m.admin)));
              return <Pressable key={key} disabled={disabled} onPress={() => change(key)}
                style={[s.button, { opacity: disabled ? 0.45 : 1 }]}>
                <Text style={s.white}>{m[key] ? "Remove" : "Grant"} · {names[key]}</Text>
              </Pressable>;
            })}
            <Text style={s.bold}>Last 30 days</Text>
            <Text style={s.sub}>Approved {a?.approved || 0} · Rejected {a?.rejected || 0} · Changes {a?.changes || 0} · Replies {a?.replies || 0}</Text>
            <Text style={s.bold}>Latest activity · IST</Text>
            {!a?.history.length && <Text style={s.sub}>No recorded activity.</Text>}
            {a?.history.map((row, i) => <Text style={s.sub} key={i}>
              {time(row.at)} · {row.action}{row.target ? " · #" + row.target.slice(0, 8) : ""}
            </Text>)}
          </>}
        </View>;
      }} />
  </SafeAreaView>;
}
const s = StyleSheet.create({
  page: { flex: 1, padding: 16, gap: 12, backgroundColor: "#FFF5EF" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { fontWeight: "900", fontSize: 21, color: "#10192F" },
  bold: { fontWeight: "800", color: "#10192F", fontSize: 16 },
  sub: { color: "#545D70", lineHeight: 21 },
  accent: { color: "#A53740", fontWeight: "700", marginTop: 6 },
  card: { backgroundColor: "white", borderRadius: 18, padding: 16, gap: 10, marginBottom: 12 },
  button: { flexGrow: 1, backgroundColor: "#10192F", paddingVertical: 14, borderRadius: 13, alignItems: "center" },
  white: { color: "white", fontWeight: "700" },
  input: { backgroundColor: "white", color: "#10192F", borderRadius: 14, padding: 13, borderColor: "#DDDDE5", borderWidth: 1 },
});

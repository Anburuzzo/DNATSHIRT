import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { addDoc, collection, limit, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../src/config/firebase";
import { AuthContext } from "../src/context/AuthContext";

type Item = { id: string; text: string; team: boolean };

export default function SellerInbox() {
  const { user } = useContext(AuthContext);
  return user ? <Inbox key={user.uid} uid={user.uid} /> : null;
}

function Inbox({ uid }: { uid: string }) {
  const [thread, select] = useState<Item>();
  const [items, set] = useState<Item[]>();
  const [error, fail] = useState(false);
  const [draft, edit] = useState("");
  const [busy, wait] = useState(false);
  const [retry, tryAgain] = useState(0);
  useEffect(() => {
    let active = true;
    fail(false); set(undefined);
    const source = thread ? query(collection(db, "sellerConversations", thread.id, "messages"),
      orderBy("createdAt", "desc"), limit(100)) : collection(db, "sellerConversations");
    const stop = onSnapshot(source, { includeMetadataChanges: true }, snap => {
      if (!active) return;
      if (snap.metadata.fromCache) { set(undefined); return; }
      set(snap.docs.map(row => {
        const d = row.data();
        return { id: row.id, text: String(thread ? d.text || "" : d.shopName || "Seller #" + row.id.slice(0, 8)),
          team: d.senderRole === "team" };
      }));
    }, () => { if (active) { fail(true); set(undefined); } });
    return () => { active = false; stop(); };
  }, [thread, retry]);
  function open(item?: Item) {
    if (busy) return;
    set(undefined); edit(""); select(item);
  }
  async function send() {
    if (!draft.trim() || !thread || busy || !items) return;
    wait(true);
    try {
      await addDoc(collection(db, "sellerConversations", thread.id, "messages"), {
        senderId: uid, senderRole: "team", senderName: "DNA Support",
        text: draft.trim(), createdAt: serverTimestamp(),
      });
      edit("");
    } catch { Alert.alert("Reply not sent", "Check your access and connection."); }
    finally { wait(false); }
  }
  return <SafeAreaView style={s.page}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pressable disabled={busy} onPress={() => thread ? open() : router.back()} style={{ paddingVertical: 16 }}>
        <Text style={s.heading}>‹  {thread?.text || "Seller conversations"}</Text>
      </Pressable>
      {error ? <Pressable onPress={() => tryAgain(i => i + 1)}><Text>Access or connection unavailable. Tap to retry.</Text></Pressable>
        : !items ? <ActivityIndicator /> : <>
          <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" key={thread?.id || "stores"} data={items} inverted={!!thread} keyExtractor={item => item.id}
            ListEmptyComponent={<Text>{thread ? "No messages yet." : "No conversations yet."}</Text>}
            renderItem={({ item }) => thread ?
              <View style={[s.card, { backgroundColor: item.team ? "#DDEBF9" : "white" }]}>
                <Text style={{ fontWeight: "700" }}>{item.team ? "Team" : "Seller"}</Text>
                <Text selectable>{item.text}</Text>
              </View> :
              <Pressable style={s.card} onPress={() => open(item)}><Text>{item.text} →</Text></Pressable>} />
          {thread && <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <TextInput style={[s.card, { flex: 1, maxHeight: 120 }]} multiline maxLength={1000}
              placeholder="Reply to seller" value={draft} onChangeText={edit} editable={!busy} />
            <Pressable disabled={!draft.trim() || busy} style={{ padding: 10 }} onPress={send}>
              <Text style={{ color: "#A53740", fontWeight: "800" }}>{busy ? "Sending…" : "Send"}</Text>
            </Pressable>
          </View>}
        </>}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FFF5EF", paddingHorizontal: 16 },
  card: { backgroundColor: "white", borderRadius: 16, padding: 14, gap: 6, marginVertical: 5 },
  heading: { fontWeight: "900", fontSize: 21, color: "#10192F" },
});

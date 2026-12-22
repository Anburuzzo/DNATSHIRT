import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../config/firebase";

export default function SellerShopName({ uid, email }: { uid: string; email: string }) {
  const [savedName, setSavedName] = useState<string>();
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => onSnapshot(doc(db, "sellerConversations", uid), (snapshot) => {
    const name = snapshot.data()?.shopName;
    setSavedName(typeof name === "string" ? name : "");
    setError("");
  }, () => {
    setSavedName(undefined);
    setError("Could not load your shop name. Reopen this page to try again.");
  }), [uid]);

  const input = draft ?? savedName ?? "";
  const shopName = input.trim();
  const canSave = savedName !== undefined && shopName.length > 0 && shopName !== savedName && !saving;

  async function save() {
    if (!canSave) return;
    const ref = doc(db, "sellerConversations", uid);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await runTransaction(db, async (transaction) => {
        const existing = await transaction.get(ref);
        if (existing.exists()) {
          transaction.update(ref, { shopName });
        } else {
          transaction.set(ref, { shopName, email, createdAt: serverTimestamp() });
        }
      });
      setSavedName(shopName);
      setDraft(undefined);
      setNotice("Shop name saved.");
    } catch {
      setError("Could not save your shop name. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return <View style={styles.card}>
    <Text style={styles.title}>Shop name</Text>
    <Text style={styles.description}>The store team can find your shop by this name in Seller Chat.</Text>
    {savedName === undefined && !error && <ActivityIndicator size="small" />}
    <TextInput accessibilityLabel="Shop name" autoCapitalize="words" editable={savedName !== undefined && !saving}
      maxLength={80} onChangeText={(value) => { setDraft(value); setNotice(""); }} placeholder="Enter your shop name"
      placeholderTextColor="#64748B" style={styles.input} value={input} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
    <Pressable accessibilityRole="button" disabled={!canSave} onPress={() => void save()}
      style={[styles.button, !canSave && styles.disabled]}>
      <Text style={styles.buttonText}>{saving ? "Saving…" : "Save shop name"}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderColor: "#E2E8F0", borderWidth: 1, borderRadius: 14, backgroundColor: "#F8FAFC", padding: 16, marginBottom: 16, gap: 8 },
  title: { color: "#0F172A", fontSize: 17, fontWeight: "700" },
  description: { color: "#475569", fontSize: 13 },
  input: { borderColor: "#CBD5E1", borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, color: "#0F172A", backgroundColor: "#FFFFFF" },
  button: { backgroundColor: "#0F172A", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, alignSelf: "flex-start" },
  buttonText: { color: "#FFFFFF", fontWeight: "700" },
  disabled: { opacity: 0.5 },
  notice: { color: "#166534", fontSize: 13 },
  error: { color: "#B91C1C", fontSize: 13 },
});

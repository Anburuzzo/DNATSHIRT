import { TextInput } from "./KeyboardForm";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../config/firebase";
import { LinearGradient } from "expo-linear-gradient";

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
    {savedName === undefined && !error && <ActivityIndicator size="small" color="#FF2E7E" />}
    <TextInput accessibilityLabel="Shop name" autoCapitalize="words" editable={savedName !== undefined && !saving}
      maxLength={80} onChangeText={(value) => { setDraft(value); setNotice(""); }} placeholder="Enter your shop name"
      placeholderTextColor="#8A93A6" style={styles.input} value={input} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canSave }} disabled={!canSave} onPress={() => void save()}
      style={[styles.button, !canSave && styles.disabled]}>
      <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.buttonInner}>
        <Text style={styles.buttonText}>{saving ? "Saving…" : "Save shop name"}</Text>
      </LinearGradient>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, backgroundColor: "#FFFFFF", padding: 18, marginBottom: 16, gap: 10, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14 },
  title: { color: "#0B1226", fontSize: 17, fontWeight: "700" },
  description: { color: "#5B6478", fontSize: 13, lineHeight: 19 },
  input: { borderColor: "#E7D9E4", borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, color: "#0B1226", backgroundColor: "#FFFFFF", fontSize: 15 },
  button: { borderRadius: 999, overflow: "hidden", alignSelf: "flex-start" },
  buttonInner: { minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 22, borderRadius: 999 },
  buttonText: { color: "#FFFFFF", fontWeight: "700" },
  disabled: { opacity: 0.5 },
  notice: { color: "#166534", fontSize: 13 },
  error: { color: "#B91C1C", fontSize: 13 },
});

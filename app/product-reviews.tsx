import React, { useState, useEffect } from "react";
import {
  Text,
  View,
  Image,
  ScrollView,
  Alert,
  TextInput,
  Pressable,
  Modal,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  checks,
  decide,
  useReviewerState,
  watchPending,
  validProduct,
  type Decision,
} from "../src/services/reviews";
import { PRODUCT_SIZES, type Product } from "../src/types/Product";
import { auth } from "../src/config/firebase";

export default function Reviews() {
  const {allowed,status,retry}=useReviewerState();
  const [items, setItems] = useState<Product[]>([]);
  const [selected, select] = useState("");
  const [message, setMessage] = useState("Loading submissions…");
  useEffect(() => {
    if (!allowed) return;
    return watchPending(
      (list) => {
        setItems(list);
        setMessage(list.length ? "" : "No products waiting for review.");
      },
      () => {
        setItems([]);
        setMessage(
          "Could not load submissions. Check reviewer access and reopen.",
        );
      },
    );
  }, [allowed]);
  const p = items.find((x) => x.id === selected);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f4f5f7" }}>
      <View style={s.header}>
        <Pressable
          onPress={() => (selected ? select("") : router.back())}
          hitSlop={10}
        >
          <Text style={s.title}>
            ‹ {p ? "Review product" : "Product reviews"}
          </Text>
        </Pressable>
      </View>
      {!allowed ? (
        <Pressable onPress={retry}><Text style={s.card}>{status==="checking"?"Checking access…":status==="offline"?"Access unavailable · Retry":"Reviewer access required · Retry"}</Text></Pressable>
      ) : p ? (
        <Details
          key={p.id + p.submissionId + JSON.stringify(p.stockBySize)}
          p={p}
          close={() => select("")}
        />
      ) : (
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.tag}>PENDING REVIEW · {items.length}</Text>
          {!!message && <Text>{message}</Text>}
          {items.map((item) => (
            <Pressable
              key={item.id}
              style={[s.card, s.row]}
              onPress={() => select(item.id)}
            >
              <Image source={{ uri: item.image }} style={s.thumb} />
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={s.name}>{item.name}</Text>
                <Text>{item.sellerName || item.ownerId}</Text>
                <Text>
                  {item.category} · ₹{item.price}
                </Text>
                <Text style={s.tag}>
                  {item.ownerId === auth.currentUser?.uid
                    ? "Needs another reviewer"
                    : "Review listing →"}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Details({ p, close }: { p: Product; close: () => void }) {
  const [marked, set] = useState(checks.map(() => false));
  const [reason, note] = useState("");
  const [busy, wait] = useState(false);
  const [photo, zoom] = useState("");
  const [seen, markSeen] = useState<string[]>([]);
  const photos = p.images?.length ? p.images : p.image ? [p.image] : [];
  const allSeen =
    photos.length > 0 && photos.every((uri) => seen.includes(uri));
  const own = auth.currentUser?.uid === p.ownerId;
  const ready = validProduct(p) && marked.every(Boolean) && allSeen;
  function submit(action: Decision) {
    if (action !== "Approved" && !reason.trim())
      return Alert.alert(
        "Add a reason",
        "Explain what the seller needs to fix.",
      );
    Alert.alert(
      action === "Approved" ? "Approve listing?" : action + "?",
      p.name,
      [
        { text: "Cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            wait(true);
            try {
              await decide(p, action, reason, marked);
              close();
            } catch (e) {
              Alert.alert(
                "Review failed",
                e instanceof Error ? e.message : "Try again.",
              );
            } finally {
              wait(false);
            }
          },
        },
      ],
    );
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.body}
      >
        <View style={s.card}>
          <Text style={s.title}>{p.name}</Text>
          <Text style={s.tag}>{p.sellerName || "Store name unavailable"}</Text>
          <Text selectable>Seller ID · {p.ownerId}</Text>
          <Text>
            {p.category} · ₹{p.price} (original ₹{p.originalPrice})
          </Text>
          <Text>{p.description || "No description supplied"}</Text>
          <Text style={s.name}>Stock · {p.stock}</Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {PRODUCT_SIZES.map((k) => (
              <Text key={k}>
                {k} · {p.stockBySize?.[k] ?? 0}
              </Text>
            ))}
          </View>
          {!!p.chestBySizeInches && (
            <Text>
              Chest (inches) ·{" "}
              {PRODUCT_SIZES.map(
                (k) => k + " " + (p.chestBySizeInches?.[k] ?? "–"),
              ).join(" / ")}
            </Text>
          )}
          <Text style={s.name}>Open each photo to check it</Text>
          <ScrollView horizontal contentContainerStyle={s.row}>
            {photos.map((uri, i) => (
              <Pressable key={i} onPress={() => zoom(uri)}>
                <Image source={{ uri }} style={s.thumb} />
                <Text>
                  {seen.includes(uri) ? "✓ Viewed" : "Photo " + (i + 1)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <View style={s.card}>
          <Text style={s.name}>
            Verification checklist · {marked.filter(Boolean).length}/
            {checks.length}
          </Text>
          {!validProduct(p) && (
            <Text style={s.red}>
              Invalid listing details. Request corrections.
            </Text>
          )}
          {checks.map((label, i) => (
            <Pressable
              key={label}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: marked[i] }}
              disabled={busy || (!i && !allSeen)}
              style={[
                s.row,
                { minHeight: 44, opacity: !i && !allSeen ? 0.45 : 1 },
              ]}
              onPress={() =>
                set((old) => old.map((v, k) => (k === i ? !v : v)))
              }
            >
              <Text style={s.name}>{marked[i] ? "☑" : "☐"}</Text>
              <Text style={{ flex: 1 }}>{label}</Text>
            </Pressable>
          ))}
          <TextInput
            style={s.input}
            multiline
            placeholderTextColor="#646871"
            placeholder="Reason for changes or rejection"
            maxLength={500}
            value={reason}
            onChangeText={note}
          />
          {busy ? (
            <ActivityIndicator />
          ) : own ? (
            <Text>Another reviewer must check your listing.</Text>
          ) : (
            <>
              <Pressable
                disabled={!ready}
                style={[s.button, { opacity: ready ? 1 : 0.4 }]}
                onPress={() => submit("Approved")}
              >
                <Text style={{ color: "white", fontWeight: "700" }}>
                  {p.stock ? "Approve & publish" : "Approve · out of stock"}
                </Text>
              </Pressable>
              <View style={[s.row, { justifyContent: "space-around" }]}>
                <Pressable
                  style={s.link}
                  onPress={() => submit("Changes requested")}
                >
                  <Text style={s.tag}>Request changes</Text>
                </Pressable>
                <Pressable style={s.link} onPress={() => submit("Rejected")}>
                  <Text style={s.red}>Reject</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </ScrollView>
      <Modal visible={!!photo} onRequestClose={() => zoom("")}>
        <SafeAreaView style={{ flex: 1, backgroundColor: "#111" }}>
          <Pressable style={s.button} onPress={() => zoom("")}>
            <Text style={{ color: "white" }}>Close photo ✕</Text>
          </Pressable>
          {!!photo && (
            <Image
              key={photo}
              source={{ uri: photo }}
              resizeMode="contain"
              style={{ flex: 1 }}
              onLoad={() =>
                markSeen((prev) =>
                  prev.includes(photo) ? prev : [...prev, photo],
                )
              }
              onError={() => {
                zoom("");
                Alert.alert(
                  "Image unavailable",
                  "Ask the seller for a replacement.",
                );
              }}
            />
          )}
        </SafeAreaView>
      </Modal>
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({
  header: { padding: 18, backgroundColor: "white" },
  body: { padding: 14, gap: 12 },
  card: { backgroundColor: "white", padding: 16, gap: 10, borderRadius: 16 },
  title: { fontSize: 21, fontWeight: "800", color: "#121315" },
  name: { fontSize: 17, fontWeight: "700", color: "#141519" },
  tag: { fontWeight: "700", color: "#136345" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 84, height: 100, borderRadius: 10, backgroundColor: "#eee" },
  input: {
    borderColor: "#ddd",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 78,
    color: "#111",
  },
  button: {
    padding: 16,
    backgroundColor: "#111",
    borderRadius: 12,
    alignItems: "center",
  },
  link: { paddingVertical: 15 },
  red: { color: "#B32135", fontWeight: "700" },
});

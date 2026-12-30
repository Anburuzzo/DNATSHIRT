import { TextInput, FormScroll } from "../src/components/KeyboardForm";
import React, { useState, useEffect } from "react";
import {
  Text,
  View,
  Image,
  ScrollView,
  Pressable,
  Modal,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import {
  checks,
  decide,
  useReviewerState,
  watchPending,
  validProduct,
  type Decision,
} from "../src/services/reviews";
import { PRODUCT_SIZES, sizesForCategory, type Product } from "../src/types/Product";
import { auth } from "../src/config/firebase";
import GradientBackground from "../src/components/GradientBackground";
import { showPremiumAlert } from "../src/components/PremiumDialog";

const sellerLabel = (p: Product) =>
  p.sellerName || p.sellerEmail || "Seller";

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
    <GradientBackground>
    <SafeAreaView style={{ flex: 1 }}>
      <View style={s.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={s.backBtn}
          onPress={() => (selected ? select("") : router.back())}
          hitSlop={10}
        >
          <Ionicons name="arrow-back" size={22} color="#0B1226" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={s.headerTitle}>
            {p ? "Review product" : "Product reviews"}
          </Text>
          <Text numberOfLines={1} style={s.headerSub}>
            {p ? "Check photos & details, then decide" : "Seller listings waiting for staff review"}
          </Text>
        </View>
      </View>
      {!allowed ? (
        <Pressable onPress={retry} style={s.body}><Text style={s.card}>{status==="checking"?"Checking access…":status==="offline"?"Access unavailable · Retry":"Reviewer access required · Retry"}</Text></Pressable>
      ) : p ? (
        <Details
          key={p.id + p.submissionId + JSON.stringify(p.stockBySize)}
          p={p}
          close={() => select("")}
        />
      ) : (
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.tag}>PENDING REVIEW · {items.length}</Text>
          {!!message && <View style={s.card}><Text style={s.muted}>{message}</Text></View>}
          {items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={"Review " + item.name}
              style={[s.card, s.row]}
              onPress={() => select(item.id)}
            >
              <Image source={{ uri: item.image }} style={s.thumb} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.name} numberOfLines={2}>{item.name}</Text>
                <Text style={s.muted}>{sellerLabel(item)}</Text>
                <Text style={s.price}>
                  {item.category} · ₹{item.price}
                </Text>
                <Text style={s.tag}>
                  {item.ownerId === auth.currentUser?.uid
                    ? "Needs another reviewer"
                    : "Review listing →"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#9AA0AE" />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
    </GradientBackground>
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
  const doneCount = marked.filter(Boolean).length;
  const chestEntries = PRODUCT_SIZES.filter(
    (k) => Number(p.chestBySizeInches?.[k]) > 0,
  );
  function submit(action: Decision) {
    if (action !== "Approved" && !reason.trim())
      return showPremiumAlert(
        "Add a reason",
        "Explain what the seller needs to fix.",
      );
    showPremiumAlert(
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
              showPremiumAlert(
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
      <FormScroll
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.body}
      >
        <View style={s.card}>
          {!!photos[0] && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open main product photo"
              onPress={() => zoom(photos[0])}
            >
              <Image source={{ uri: photos[0] }} style={s.hero} />
            </Pressable>
          )}
          <Text numberOfLines={1} style={s.title}>{p.name}</Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <View style={s.sellerPill}>
              <Ionicons name="storefront-outline" size={14} color="#B23A6B" />
              <Text style={s.sellerText}>{sellerLabel(p)}</Text>
            </View>
            <View style={s.catPill}>
              <Text style={s.catText}>{p.category}</Text>
            </View>
          </View>
          <Text style={s.bigPrice}>
            ₹{p.price}
            {!!p.originalPrice && p.originalPrice !== p.price && (
              <Text style={s.originalPrice}>  ₹{p.originalPrice}</Text>
            )}
          </Text>
          {!!p.description && <Text style={s.muted}>{p.description}</Text>}
          <Text style={s.section}>Stock · {p.stock}</Text>
          <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
            {sizesForCategory(p.category).map((k) => {
              const qty = p.stockBySize?.[k] ?? 0;
              return (
                <View key={k} style={[s.chip, qty > 0 ? s.chipOn : s.chipOff]}>
                  <Text style={qty > 0 ? s.chipTextOn : s.chipTextOff}>
                    {k} · {qty}
                  </Text>
                </View>
              );
            })}
          </View>
          {chestEntries.length > 0 && (
            <>
              <Text style={s.section}>Chest (inches)</Text>
              <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
                {chestEntries.map((k) => (
                  <View key={k} style={[s.chip, s.chipOff]}>
                    <Text style={s.chipTextOff}>
                      {k} · {p.chestBySizeInches?.[k]}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}
          <Text style={s.section}>
            Photos · {seen.length}/{photos.length} viewed
          </Text>
          <Text style={s.muted}>Open each photo to check it</Text>
          <ScrollView horizontal contentContainerStyle={[s.row, { gap: 10 }]}>
            {photos.map((uri, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={"Open photo " + (i + 1)}
                onPress={() => zoom(uri)}
              >
                <Image source={{ uri }} style={s.thumb} />
                <View style={[s.photoBadge, seen.includes(uri) && s.photoBadgeOn]}>
                  <Ionicons
                    name={seen.includes(uri) ? "checkmark-circle" : "eye-outline"}
                    size={14}
                    color={seen.includes(uri) ? "#126342" : "#606571"}
                  />
                  <Text style={seen.includes(uri) ? s.photoTextOn : s.photoText}>
                    {seen.includes(uri) ? "Viewed" : "Photo " + (i + 1)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <View style={s.card}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={s.name}>Verification checklist</Text>
            <Text style={s.tag}>{doneCount}/{checks.length}</Text>
          </View>
          <View style={s.progressTrack}>
            <LinearGradient
              colors={["#FF8A3D", "#FF3D8A"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[s.progressFill, { width: `${(doneCount / checks.length) * 100}%` }]}
            />
          </View>
          {!validProduct(p) && (
            <Text style={s.red}>
              Invalid listing details. Request corrections.
            </Text>
          )}
          {checks.map((label, i) => {
            const locked = !i && !allSeen;
            return (
            <Pressable
              key={label}
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked: marked[i], disabled: busy || locked }}
              disabled={busy || locked}
              style={[
                s.checkRow,
                marked[i] && s.checkRowOn,
                { opacity: locked ? 0.45 : 1 },
              ]}
              onPress={() =>
                set((old) => old.map((v, k) => (k === i ? !v : v)))
              }
            >
              <View style={[s.checkbox, marked[i] && s.checkboxOn]}>
                {marked[i] && <Ionicons name="checkmark" size={16} color="white" />}
              </View>
              <Text style={{ flex: 1, color: "#22252B" }}>{label}</Text>
              {locked && (
                <Text style={s.lockedText}>View all photos first</Text>
              )}
            </Pressable>
            );
          })}
          <TextInput
            style={s.input}
            multiline
            accessibilityLabel="Reason for changes or rejection"
            placeholderTextColor="#646871"
            placeholder="Reason for changes or rejection"
            maxLength={500}
            value={reason}
            onChangeText={note}
          />
          {busy ? (
            <ActivityIndicator />
          ) : own ? (
            <Text style={s.muted}>Another reviewer must check your listing.</Text>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={p.stock ? "Approve and publish" : "Approve, out of stock"}
                accessibilityState={{ disabled: !ready }}
                disabled={!ready}
                style={{ opacity: ready ? 1 : 0.4 }}
                onPress={() => submit("Approved")}
              >
                <LinearGradient
                  colors={["#FF8A3D", "#FF3D8A"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={s.approveBtn}
                >
                  <Ionicons name="checkmark-circle-outline" size={20} color="white" />
                  <Text style={{ color: "white", fontWeight: "800", fontSize: 16 }}>
                    {p.stock ? "Approve & publish" : "Approve · out of stock"}
                  </Text>
                </LinearGradient>
              </Pressable>
              {!ready && (
                <Text style={s.muted}>
                  View all photos and complete the checklist to approve.
                </Text>
              )}
              <View style={[s.row, { gap: 10 }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Request changes"
                  style={[s.outlineBtn, { flex: 1 }]}
                  onPress={() => submit("Changes requested")}
                >
                  <Text style={s.outlineText}>Request changes</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Reject listing"
                  style={[s.outlineBtn, s.rejectBtn, { flex: 1 }]}
                  onPress={() => submit("Rejected")}
                >
                  <Text style={s.red}>Reject</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </FormScroll>
      <Modal visible={!!photo} onRequestClose={() => zoom("")}>
        <SafeAreaView style={{ flex: 1, backgroundColor: "#111" }}>
          <Pressable style={s.button} accessibilityRole="button" accessibilityLabel="Close photo" onPress={() => zoom("")}>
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
                showPremiumAlert(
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#0B1226", lineHeight: 27, },
  headerSub: { fontSize: 13, color: "#5B5566", marginTop: 2, lineHeight: 18, },
  body: { padding: 14, gap: 12, paddingBottom: 28, paddingHorizontal: 18, paddingTop: 4, },
  card: {
    backgroundColor: "white",
    padding: 16,
    gap: 10,
    borderRadius: 20,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  title: { fontSize: 22, fontWeight: "800", color: "#121315", lineHeight: 27, },
  name: { fontSize: 17, fontWeight: "700", color: "#141519" },
  section: { fontSize: 15, fontWeight: "800", color: "#22252B", marginTop: 4 },
  muted: { color: "#606571", lineHeight: 18, fontSize: 13, },
  price: { fontWeight: "800", color: "#22252B", fontSize: 13, lineHeight: 18, },
  bigPrice: { fontSize: 24, fontWeight: "800", color: "#151619" },
  originalPrice: {
    fontSize: 16,
    fontWeight: "600",
    color: "#9AA0AE",
    textDecorationLine: "line-through",
  },
  tag: { fontWeight: "800", color: "#B23A6B", fontSize: 11, lineHeight: 14, },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  hero: {
    width: "100%",
    height: 300,
    borderRadius: 16,
    backgroundColor: "#F3E9EF",
  },
  thumb: { width: 84, height: 100, borderRadius: 12, backgroundColor: "#F3E9EF" },
  sellerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFE4F0",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sellerText: { fontWeight: "700", color: "#8A2A52" },
  catPill: {
    backgroundColor: "#F1EEFF",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  catText: { fontWeight: "700", color: "#4B3A8A" },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { backgroundColor: "#E5F6EE" },
  chipOff: { backgroundColor: "#F1F2F5" },
  chipTextOn: { fontWeight: "700", color: "#126342" },
  chipTextOff: { fontWeight: "600", color: "#8A8F9C" },
  photoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  photoBadgeOn: {},
  photoText: { fontSize: 12, color: "#606571", fontWeight: "600" },
  photoTextOn: { fontSize: 12, color: "#126342", fontWeight: "700" },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#F1E4EC",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 999 },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EEE3EA",
    backgroundColor: "#FFFBFD",
  },
  checkRowOn: { borderColor: "#FFB9D6", backgroundColor: "#FFF1F7" },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#C9B8C6",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "white",
  },
  checkboxOn: { backgroundColor: "#FF3D8A", borderColor: "#FF3D8A" },
  lockedText: { fontSize: 12, color: "#904212", fontWeight: "600" },
  input: {
    borderColor: "#E8DCE6",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    minHeight: 78,
    color: "#111",
    backgroundColor: "#FFFBFD",
    textAlignVertical: "top",
  },
  button: {
    padding: 16,
    minHeight: 52,
    justifyContent: "center",
    backgroundColor: "#111",
    borderRadius: 12,
    alignItems: "center",
  },
  approveBtn: {
    flexDirection: "row",
    gap: 8,
    padding: 17,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineBtn: {
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#D8C7E8",
    alignItems: "center",
    backgroundColor: "white",
  },
  rejectBtn: { borderColor: "#F3B8C2" },
  outlineText: { fontWeight: "700", color: "#4B3A8A" },
  red: { color: "#B32135", fontWeight: "700" },
});

import { displayOrderNumber } from "../../src/services/orderNumber";
import { TextInput, KeyboardFrame, FormScroll } from "../../src/components/KeyboardForm";
import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { auth, db } from "../../src/config/firebase";

import { AuthContext } from "../../src/context/AuthContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";

type Item = { id?: string; image?: string; name?: string; productName?: string; quantity?: number; size?: string; category?: string };
import { showPremiumAlert } from "../../src/components/PremiumDialog";
type Replacement = { status: "Shipped" | "Delivered"; courier: string; awb: string; trackingUrl?: string };
type Request = { refund?: { status: "Recorded"; amountPaise: number; reference: string }; replacementSize?: string; replacement?: Replacement; id: string; orderId: string; itemIndex: number; kind: string; status: string; pickupReference: string; pickup?: { courier?: string; agent?: string; date?: string; window?: string; trackingUrl?: string } };
const reasons = ["Size or fit", "Damaged item", "Wrong item", "Other"];
import { exchangeSizesForItem } from "../../src/utils/validation";

async function call<T>(body: object): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in to manage your requests.");
  const response = await fetch("https://dnatshirt-payment-backend.vercel.app/api/returns", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message || "Could not load returns. Try again.");
  return result;
}

function httpsUrl(value: unknown) {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value.trim());
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

function ReturnItemPhoto({ item }: { item: Item }) {
  const snapshotUrl = httpsUrl(item.image);
  const [snapshotFailed, setSnapshotFailed] = useState(false);
  const [catalogueUrl, setCatalogueUrl] = useState<string>();
  const [catalogueFailed, setCatalogueFailed] = useState(false);
  const useSnapshot = Boolean(snapshotUrl && !snapshotFailed);

  useEffect(() => {
    if (useSnapshot || !item.id || item.id.includes("/") || item.id === "." || item.id === "..") return;
    let active = true;
    void getDoc(doc(db, "products", item.id)).then((snapshot) => {
      const product = snapshot.data();
      if (!active || !product) return;
      const images = [product.image, ...(Array.isArray(product.images) ? product.images : [])];
      setCatalogueUrl(images.map(httpsUrl).find((url) => url && url !== snapshotUrl));
    }).catch(() => { /* Removed or private products keep the placeholder. */ });
    return () => { active = false; };
  }, [item.id, snapshotUrl, useSnapshot]);

  const uri = useSnapshot ? snapshotUrl : catalogueFailed ? undefined : catalogueUrl;
  return uri ? (
    <Image source={{ uri }} style={styles.itemImage} resizeMode="contain" onError={() => useSnapshot ? setSnapshotFailed(true) : setCatalogueFailed(true)} />
  ) : (
    <View style={styles.itemImage}><Text style={styles.noPhoto}>No photo</Text></View>
  );
}

function returnTrackingUrl(request: Request) {
  const saved = httpsUrl(request.pickup?.trackingUrl);
  if (saved) return saved;
  const courier = request.pickup?.courier?.toLowerCase().replace(/\s+/g, "");
  if (courier === "stcourier" && request.pickupReference) return "https://www.stcourier.com/track/shipment";
}

function ReplacementDetails({ shipment, size }: { shipment: Replacement; size?: string }) {
  const isStCourier = shipment.courier.toLowerCase().replace(/\s+/g, "") === "stcourier";
  const url = httpsUrl(shipment.trackingUrl) || (isStCourier ? "https://www.stcourier.com/track/shipment" : undefined);
  return (
    <View style={styles.pickupDetails}>
      <Text style={styles.label}>Replacement · {shipment.status}</Text>
      {size && <Text style={styles.text}>Replacement size {size}</Text>}
      <Text style={styles.text}>Courier: {shipment.courier}</Text>
      <Text selectable style={styles.text}>AWB: {shipment.awb}</Text>
      {url && <Pressable accessibilityRole="link" accessibilityLabel="Track replacement parcel" style={styles.linkButton} onPress={() => void Linking.openURL(url).catch(() => showPremiumAlert("Could not open replacement tracking"))}>
        <Text style={styles.linkButtonText}>Track replacement</Text>
        <Ionicons name="open-outline" size={15} color="#C81E5B" />
      </Pressable>}
    </View>
  );
}

export default function ReturnRequest() {
  const { loading: authLoading, user } = useContext(AuthContext);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [orderNumber, setOrderNumber] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [delivered, setDelivered] = useState(false);
  const [itemIndex, setItemIndex] = useState<number>();
  const [kind, setKind] = useState("Return");
  const [reason, setReason] = useState("");
  const [replacementSize, setReplacementSize] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<{ uri: string; data: string }>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setOrderNumber("");
    try {
      if (!id || !user) throw new Error("Sign in to view your order.");
      const [snapshot, result] = await Promise.all([
        getDoc(doc(db, "orders", id)), call<{ requests: Request[] }>({ action: "list" }),
      ]);
      const order = snapshot.data();
      if (!order || order.userId !== user.uid) throw new Error("Order not found.");
      setOrderNumber(displayOrderNumber({ ...order, id: snapshot.id }));
      setDelivered(order.status === "Delivered");
      setItems(Array.isArray(order.items) ? order.items : []);
      setRequests(result.requests.filter((request) => request.orderId === id));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not load order.");
    } finally { setLoading(false); }
  }, [id, user]);

  useEffect(() => { if (!authLoading) void load(); }, [authLoading, load]);

  async function selectPhoto() {
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      const resize = asset.width >= asset.height ? { width: Math.min(asset.width, 900) } : { height: Math.min(asset.height, 900) };
      const compressed = await manipulateAsync(asset.uri, [{ resize }], { base64: true, compress: 0.65, format: SaveFormat.JPEG });
      if (!compressed.base64 || compressed.base64.length > 699052) throw new Error("Choose a smaller photo.");
      setPhoto({ uri: compressed.uri, data: compressed.base64 });
      setFormError("");
    } catch (failure) { setFormError(failure instanceof Error ? failure.message : "Could not attach photo."); }
  }

  const availableItems = items.flatMap((item, index) =>
    requests.some((request) => request.itemIndex === index) ? [] : [{ item, index }]);
  const selectedItem = availableItems.length === 1 ? availableItems[0].index : itemIndex;
  const allowedSizes = selectedItem === undefined ? [] : exchangeSizesForItem(items[selectedItem]?.size, items[selectedItem]?.category);
  const effectiveSize = !allowedSizes.includes(replacementSize) || items[selectedItem!]?.size === replacementSize ? "" : replacementSize;

  async function submit() {
    if (busy) return;
    setFormError("");
    if (!availableItems.some(({ index }) => index === selectedItem)) { setFormError("Select the item you want to return or exchange."); return; }
    if (!reason) { setFormError("Choose a reason for your request."); return; }
    if (kind === "Exchange" && !effectiveSize) { setFormError("Choose a different replacement size."); return; }
    if (reason === "Damaged item" && !photo) { setFormError("Attach a photo showing the damage."); return; }
    setBusy(true);
    setError("");
    try {
      await call({ action: "create", orderId: id, itemIndex: selectedItem, kind, reason, replacementSize: effectiveSize, note, photo: photo?.data });
      setItemIndex(undefined);
      setReason("");
      setReplacementSize("");
      setNote("");
      setPhoto(undefined);
      await load();
      showPremiumAlert("Request submitted", "The seller will review your request.");
    } catch (failure) { setFormError(failure instanceof Error ? failure.message : "Could not submit request."); }
    finally { setBusy(false); }
  }

  const choices = (values: string[], selected: string, choose: (value: string) => void) => (
    <View style={styles.wrap}>{values.map((value) => (
      <Pressable key={value} accessibilityRole="button" accessibilityLabel={value} accessibilityState={{ selected: selected === value, disabled: busy }} disabled={busy} onPress={() => { choose(value); setFormError(""); }} style={[styles.choice, selected === value && styles.selected]}>
        <Text style={selected === value ? styles.selectedText : styles.choiceText}>{value}</Text>
      </Pressable>
    ))}</View>
  );


  const statusChipStyle = (status: string) =>
    ["Received", "Approved", "Refunded", "Completed"].includes(status)
      ? styles.chipGood
      : ["Rejected", "Cancelled", "Declined"].includes(status)
        ? styles.chipBad
        : styles.chipWarm;
  const statusChipTextStyle = (status: string) =>
    ["Received", "Approved", "Refunded", "Completed"].includes(status)
      ? styles.chipTextGood
      : ["Rejected", "Cancelled", "Declined"].includes(status)
        ? styles.chipTextBad
        : styles.chipTextWarm;

  return <GradientBackground>
    <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
      <KeyboardFrame>
    <StatusBar style="dark" />
    <FormScroll contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={21} color="#0B1226" />
        </Pressable>
        <Text numberOfLines={1} style={styles.wordmark}>DNA TSHIRT</Text>
        <View style={styles.headerSpacer} />
      </View>
      <Text selectable style={styles.eyebrow}>{orderNumber ? "Order #" + orderNumber : "YOUR ORDER"}</Text>
      <Text numberOfLines={1} style={styles.title}>Return or exchange</Text>
      <Text numberOfLines={1} style={styles.subtitle}>Start a request below, or check the status of one you already sent.</Text>
      {!!error && <View style={styles.errorCard}><Ionicons name="alert-circle-outline" size={20} color="#B91C1C" /><Text accessibilityRole="alert" style={styles.error}>{error}</Text></View>}
      {loading ? (
        <View style={styles.stateCard}>
          <ActivityIndicator size="large" color="#FF2E7E" />
          <Text style={styles.stateText}>Loading your order…</Text>
        </View>
      ) : <>
        {requests.map((request) => <View key={request.id} style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.label}>{request.kind} request</Text>
            <View style={[styles.chip, statusChipStyle(request.status)]}>
              <Text style={[styles.chipText, statusChipTextStyle(request.status)]}>{request.status}</Text>
            </View>
          </View>
          <View style={styles.itemRow}>
            {items[request.itemIndex] && <ReturnItemPhoto key={request.id} item={items[request.itemIndex]} />}
            <View style={styles.itemDetails}>
              <Text style={styles.itemName}>{items[request.itemIndex]?.name || items[request.itemIndex]?.productName || "Item"}</Text>
              {!!items[request.itemIndex]?.size && <Text style={styles.text}>Size {items[request.itemIndex]?.size} · Qty {items[request.itemIndex]?.quantity ?? 1}</Text>}
            </View>
          </View>
          {["Approved", "Pickup scheduled", "Picked up", "Received"].includes(request.status) && (
            <View style={styles.pickupDetails}>
              <Text style={styles.detailLabel}>Pickup details</Text>
              <Text style={styles.text}>{request.pickup?.courier ? "Courier: " + request.pickup.courier : "Courier details pending"}</Text>
              {request.pickup?.courier && <Text style={styles.text}>{request.pickup.agent ? "Pickup agent: " + request.pickup.agent : "Pickup agent not assigned yet"}</Text>}
              {!!(request.pickup?.date || request.pickup?.window) && <Text style={styles.text}>Schedule: {[request.pickup.date, request.pickup.window].filter(Boolean).join(" · ")}</Text>}
              {!!request.pickupReference && <Text selectable style={styles.text}>Pickup reference: {request.pickupReference}</Text>}
              {["Picked up", "Received"].includes(request.status) && returnTrackingUrl(request) && (
                <Pressable accessibilityRole="link" accessibilityLabel="Track return parcel" style={styles.linkButton} onPress={() => {
                  const url = returnTrackingUrl(request);
                  if (url) void Linking.openURL(url).catch(() => showPremiumAlert("Could not open courier tracking"));
                }}>
                  <Text style={styles.linkButtonText}>Track return parcel</Text>
                  <Ionicons name="open-outline" size={15} color="#C81E5B" />
                </Pressable>
              )}
            </View>
          )}
          {request.replacement && <ReplacementDetails shipment={request.replacement} size={request.replacementSize} />}
          {request.kind === "Return" && request.status === "Received" && (
            <View style={styles.pickupDetails}>
              <Text style={styles.detailLabel}>{request.refund ? "Refund recorded" : "Refund awaiting confirmation"}</Text>
              {request.refund && <>
                <Text style={styles.text}>Amount ₹{(request.refund.amountPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</Text>
                <Text selectable style={styles.text}>Refund reference: {request.refund.reference}</Text>
              </>}
            </View>
          )}
        </View>)}
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh request status" accessibilityState={{ disabled: busy }} onPress={() => void load()} disabled={busy} style={styles.refreshButton}>
          <Ionicons name="refresh-outline" size={17} color="#C81E5B" />
          <Text style={styles.linkButtonText}>Refresh status</Text>
        </Pressable>
        {delivered && availableItems.length > 0 && <View style={styles.formCard}>
          <Text style={styles.label}>Select an item</Text>
          <View style={styles.itemList}>{availableItems.map(({ item, index }) => (
            <Pressable key={`${id}-${item.id}-${index}`} accessibilityRole="radio" accessibilityLabel={`${item.name || item.productName || "Item"}, size ${item.size || "unknown"}${selectedItem === index ? ", selected" : ""}`} accessibilityState={{ selected: selectedItem === index, disabled: busy }} disabled={busy} style={[styles.itemCard, selectedItem === index && styles.selectedItemCard]} onPress={() => { setItemIndex(index); setReplacementSize(""); setFormError(""); }}>
              <ReturnItemPhoto item={item} />
              <View style={styles.itemDetails}>
                <Text style={styles.itemName}>{item.name || item.productName || "Item"}</Text>
                <Text style={styles.text}>Size {item.size || "—"} · Qty {item.quantity ?? 1}</Text>
              </View>
              <Ionicons name={selectedItem === index ? "radio-button-on" : "radio-button-off-outline"} size={22} color={selectedItem === index ? "#FF2E7E" : "#C9CEDA"} />
            </Pressable>
          ))}</View>
          <Text style={styles.label}>Request type</Text>
          {choices(["Return", "Exchange"], kind, setKind)}
          {kind === "Exchange" && <><Text style={styles.label}>Replacement size</Text>{choices(exchangeSizesForItem(selectedItem === undefined ? undefined : items[selectedItem]?.size, selectedItem === undefined ? undefined : items[selectedItem]?.category).filter((size) => size !== (selectedItem === undefined ? undefined : items[selectedItem]?.size)), effectiveSize, setReplacementSize)}</>}
          <Text style={styles.label}>Reason</Text>
          {choices(reasons, reason, setReason)}
          <Text style={styles.label}>Additional details <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput accessibilityLabel="Additional details" placeholder="Anything we should know?" placeholderTextColor="#9CA3AF" value={note} onChangeText={setNote} maxLength={500} editable={!busy} multiline style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityLabel={photo ? "Change attached photo" : reason === "Damaged item" ? "Add damage photo, required" : "Add photo, optional"} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void selectPhoto()} style={styles.photoButton}>
            <Ionicons name="camera-outline" size={18} color="#C81E5B" />
            <Text style={styles.linkButtonText}>{photo ? "Change photo" : reason === "Damaged item" ? "Add damage photo (required)" : "Add photo (optional)"}</Text>
          </Pressable>
          {photo && <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel="Attached product photo" />}
          {!!formError && <View style={styles.errorCard}><Ionicons name="alert-circle-outline" size={19} color="#B91C1C" /><Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{formError}</Text></View>}
          <Pressable accessibilityRole="button" accessibilityLabel="Submit return or exchange request" accessibilityState={{ disabled: busy, busy }} disabled={busy} style={[styles.submitButton, busy && styles.buttonDisabled]} onPress={() => void submit()}>
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.submitInner}>
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.selectedText}>Submit request</Text>}
            </LinearGradient>
          </Pressable>
        </View>}
        {!delivered && !error && (
          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}><Ionicons name="cube-outline" size={27} color="#FF2E7E" /></View>
            <Text style={styles.stateTitle}>Not delivered yet</Text>
            <Text style={styles.stateText}>Requests are available after delivery.</Text>
          </View>
        )}
        {delivered && availableItems.length === 0 && !error && (
          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}><Ionicons name="checkmark-circle-outline" size={27} color="#FF2E7E" /></View>
            <Text style={styles.stateTitle}>Nothing left to request</Text>
            <Text style={styles.stateText}>Every item in this order already has a return or exchange request.</Text>
          </View>
        )}
      </>}
    </FormScroll>
    </KeyboardFrame>
    </SafeAreaView>
  </GradientBackground>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "transparent" },
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 44, gap: 14 },
  header: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20},
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", elevation: 1, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8 },
  wordmark: { color: "#0B1226", fontSize: 15, fontWeight: "900", letterSpacing: 0.5, lineHeight: 18, },
  headerSpacer: { width: 44 },
  eyebrow: { color: "#B04A6B", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, lineHeight: 14, },
  title: { fontWeight: "900", fontSize: 30, lineHeight: 36, letterSpacing: -0.8, color: "#0B1226" },
  subtitle: { color: "#5B6478", fontSize: 14, lineHeight: 20},
  text: { color: "#5B6478", fontSize: 13, lineHeight: 19 },
  label: { color: "#0B1226", fontWeight: "800", fontSize: 15 },
  detailLabel: { color: "#0B1226", fontWeight: "800", fontSize: 13 },
  optional: { color: "#5B6478", fontWeight: "600", fontSize: 12 },
  itemName: { color: "#0B1226", fontWeight: "800", fontSize: 14, lineHeight: 19 },
  linkButton: { marginTop: 8, minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#FFE3EE", borderRadius: 999, paddingHorizontal: 16 },
  linkButtonText: { fontWeight: "800", color: "#C81E5B", fontSize: 13 },
  refreshButton: { minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#FFFFFF", borderRadius: 999, paddingHorizontal: 16, elevation: 1, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8 },
  errorCard: { flexDirection: "row", alignItems: "flex-start", gap: 9, padding: 14, backgroundColor: "#FFF5F5", borderRadius: 16 },
  error: { flex: 1, color: "#991B1B", fontSize: 13, lineHeight: 19, fontWeight: "600" },
  stateCard: { backgroundColor: "#FFFFFF", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, borderRadius: 20, alignItems: "center", gap: 10, paddingHorizontal: 24, paddingVertical: 32 },
  stateTitle: { color: "#0B1226", fontSize: 16, fontWeight: "900", textAlign: "center" },
  stateText: { color: "#5B6478", fontSize: 14, lineHeight: 20, textAlign: "center" },
  emptyIcon: { width: 62, height: 62, borderRadius: 31, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, padding: 18, gap: 12 },
  formCard: { backgroundColor: "#FFFFFF", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, borderRadius: 20, padding: 18, gap: 14 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipWarm: { backgroundColor: "#FFF1E6" },
  chipGood: { backgroundColor: "#DCFCE7" },
  chipBad: { backgroundColor: "#FEE2E2" },
  chipText: { fontSize: 11, fontWeight: "800" },
  chipTextWarm: { color: "#9A4A00" },
  chipTextGood: { color: "#166534" },
  chipTextBad: { color: "#B91C1C" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: "#E7D9E4", paddingHorizontal: 16, borderRadius: 999, backgroundColor: "#FFF7FA" },
  choiceText: { color: "#0B1226", fontWeight: "700", fontSize: 13 },
  selected: { backgroundColor: "#0B1226", borderColor: "#0B1226" },
  selectedText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  input: { borderWidth: 1, borderColor: "#E7D9E4", paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, minHeight: 72, color: "#0B1226", fontSize: 14, backgroundColor: "#FFF7FA", textAlignVertical: "top" },
  photoButton: { minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#FFE3EE", borderRadius: 999, paddingHorizontal: 16 },
  pickupDetails: { backgroundColor: "#FFF7FA", borderRadius: 14, padding: 14, gap: 5 },
  itemList: { gap: 10 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  itemCard: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderColor: "#F3E4EC", borderRadius: 16, padding: 12, backgroundColor: "#FFFFFF" },
  selectedItemCard: { borderColor: "#FF2E7E", backgroundColor: "#FFF7FA" },
  itemImage: { width: 62, height: 62, borderRadius: 12, backgroundColor: "#FFF1E6", justifyContent: "center", alignItems: "center" },
  itemDetails: { flex: 1, gap: 3 },
  noPhoto: { color: "#9A4A00", fontSize: 10, fontWeight: "700" },
  photo: { width: 104, height: 104, borderRadius: 14 },
  submitButton: { borderRadius: 999, overflow: "hidden", marginTop: 2 },
  submitInner: { minHeight: 54, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 22 },
  buttonDisabled: { opacity: 0.6 },
});

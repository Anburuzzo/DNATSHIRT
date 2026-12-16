import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { auth, db } from "../../src/config/firebase";

import { AuthContext } from "../../src/context/AuthContext";

type Item = { id?: string; image?: string; name?: string; productName?: string; quantity?: number; size?: string };
type Replacement = { status: "Shipped" | "Delivered"; courier: string; awb: string; trackingUrl?: string };
type Request = { refund?: { status: "Recorded"; amountPaise: number; reference: string }; replacementSize?: string; replacement?: Replacement; id: string; orderId: string; itemIndex: number; kind: string; status: string; pickupReference: string; pickup?: { courier?: string; agent?: string; date?: string; window?: string; trackingUrl?: string } };
const reasons = ["Size or fit", "Damaged item", "Wrong item", "Other"];
const sizes = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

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
      {url && <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(url).catch(() => Alert.alert("Could not open replacement tracking"))}>
        <Text style={styles.link}>Track replacement</Text>
      </Pressable>}
    </View>
  );
}

export default function ReturnRequest() {
  const { loading: authLoading, user } = useContext(AuthContext);
  const { id } = useLocalSearchParams<{ id: string }>();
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
    try {
      if (!id || !user) throw new Error("Sign in to view your order.");
      const [snapshot, result] = await Promise.all([
        getDoc(doc(db, "orders", id)), call<{ requests: Request[] }>({ action: "list" }),
      ]);
      const order = snapshot.data();
      if (!order || order.userId !== user.uid) throw new Error("Order not found.");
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
  const effectiveSize = selectedItem === undefined || items[selectedItem]?.size === replacementSize ? "" : replacementSize;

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
      Alert.alert("Request submitted", "The seller will review your request.");
    } catch (failure) { setFormError(failure instanceof Error ? failure.message : "Could not submit request."); }
    finally { setBusy(false); }
  }

  const choices = (values: string[], selected: string, choose: (value: string) => void) => (
    <View style={styles.wrap}>{values.map((value) => (
      <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: selected === value }} disabled={busy} onPress={() => { choose(value); setFormError(""); }} style={[styles.choice, selected === value && styles.selected]}>
        <Text style={selected === value ? styles.selectedText : styles.text}>{value}</Text>
      </Pressable>
    ))}</View>
  );


  return <SafeAreaView style={styles.page}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.link}>Back</Text></Pressable>
      <Text style={styles.title}>Return or exchange</Text>
      <Text style={styles.text}>Order {id}</Text>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {loading ? <ActivityIndicator /> : <>
        {requests.map((request) => <View key={request.id} style={styles.card}>
          <Text style={styles.label}>{request.kind} · {request.status}</Text>
          <View style={styles.itemRow}>
            {items[request.itemIndex] && <ReturnItemPhoto key={request.id} item={items[request.itemIndex]} />}
            <Text style={[styles.text, styles.itemDetails]}>{items[request.itemIndex]?.name || items[request.itemIndex]?.productName || "Item"}</Text>
          </View>
          {["Approved", "Pickup scheduled", "Picked up", "Received"].includes(request.status) && (
            <View style={styles.pickupDetails}>
              <Text style={styles.label}>Pickup details</Text>
              <Text style={styles.text}>{request.pickup?.courier ? "Courier: " + request.pickup.courier : "Courier details pending"}</Text>
              {request.pickup?.courier && <Text style={styles.text}>{request.pickup.agent ? "Pickup agent: " + request.pickup.agent : "Pickup agent not assigned yet"}</Text>}
              {!!(request.pickup?.date || request.pickup?.window) && <Text style={styles.text}>Schedule: {[request.pickup.date, request.pickup.window].filter(Boolean).join(" · ")}</Text>}
              {!!request.pickupReference && <Text selectable style={styles.text}>Pickup reference: {request.pickupReference}</Text>}
              {["Picked up", "Received"].includes(request.status) && returnTrackingUrl(request) && (
                <Pressable accessibilityRole="link" onPress={() => {
                  const url = returnTrackingUrl(request);
                  if (url) void Linking.openURL(url).catch(() => Alert.alert("Could not open courier tracking"));
                }}>
                  <Text style={styles.link}>Track return parcel</Text>
                </Pressable>
              )}
            </View>
          )}
          {request.replacement && <ReplacementDetails shipment={request.replacement} size={request.replacementSize} />}
          {request.kind === "Return" && request.status === "Received" && (
            <View style={styles.pickupDetails}>
              <Text style={styles.label}>{request.refund ? "Refund recorded" : "Refund awaiting confirmation"}</Text>
              {request.refund && <>
                <Text style={styles.text}>Amount ₹{(request.refund.amountPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</Text>
                <Text selectable style={styles.text}>Refund reference: {request.refund.reference}</Text>
              </>}
            </View>
          )}
        </View>)}
        <Pressable accessibilityRole="button" onPress={() => void load()} disabled={busy}><Text style={styles.link}>Refresh status</Text></Pressable>
        {delivered && availableItems.length > 0 && <>
          <Text style={styles.label}>Select an item</Text>
          <View style={styles.itemList}>{availableItems.map(({ item, index }) => (
            <Pressable key={`${id}-${item.id}-${index}`} accessibilityRole="button" accessibilityState={{ selected: selectedItem === index }} disabled={busy} style={[styles.itemCard, selectedItem === index && styles.selectedItemCard]} onPress={() => { setItemIndex(index); setReplacementSize(""); setFormError(""); }}>
              <ReturnItemPhoto item={item} />
              <View style={styles.itemDetails}>
                <Text style={styles.label}>{item.name || item.productName || "Item"}</Text>
                <Text style={styles.text}>Size {item.size || "—"} · Qty {item.quantity ?? 1}</Text>
              </View>
              <Text style={styles.selectionMark} accessible={false}>{selectedItem === index ? "●" : "○"}</Text>
            </Pressable>
          ))}</View>
          <Text style={styles.label}>Request type</Text>
          {choices(["Return", "Exchange"], kind, setKind)}
          {kind === "Exchange" && <><Text style={styles.label}>Replacement size</Text>{choices(sizes.filter((size) => size !== (selectedItem === undefined ? undefined : items[selectedItem]?.size)), effectiveSize, setReplacementSize)}</>}
          <Text style={styles.label}>Reason</Text>
          {choices(reasons, reason, setReason)}
          <TextInput accessibilityLabel="Additional details" placeholder="Additional details (optional)" value={note} onChangeText={setNote} maxLength={500} editable={!busy} multiline style={styles.input} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void selectPhoto()}><Text style={styles.link}>{photo ? "Change photo" : reason === "Damaged item" ? "Add damage photo (required)" : "Add photo (optional)"}</Text></Pressable>
          {photo && <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel="Attached product photo" />}
          {!!formError && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{formError}</Text>}
          <Pressable accessibilityRole="button" disabled={busy} style={[styles.choice, styles.selected]} onPress={() => void submit()}><Text style={styles.selectedText}>{busy ? "Submitting…" : "Submit request"}</Text></Pressable>
        </>}
        {!delivered && !error && <Text style={styles.text}>Requests are available after delivery.</Text>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  title: { fontWeight: "800", fontSize: 27, color: "#111827" },
  text: { color: "#374151" },
  label: { color: "#111827", fontWeight: "700", fontSize: 15 },
  link: { fontWeight: "700", color: "#184eaa" },
  error: { padding: 10, backgroundColor: "#fef2f2", color: "#991b1b", borderRadius: 8 },
  card: { borderWidth: 1, borderColor: "#e5e7eb", padding: 12, borderRadius: 10, gap: 5 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { borderWidth: 1, borderColor: "#cbd5e1", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  selected: { backgroundColor: "#111827", borderColor: "#111827" },
  selectedText: { color: "#fff", fontWeight: "700" },
  input: { borderWidth: 1, borderColor: "#cbd5e1", padding: 10, borderRadius: 8, minHeight: 64 },
  pickupDetails: { borderTopWidth: 1, borderColor: "#e5e7eb", paddingTop: 10, marginTop: 4, gap: 4 },
  itemList: { gap: 8 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  itemCard: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 10, padding: 10 },
  selectedItemCard: { borderColor: "#184eaa", backgroundColor: "#eff6ff" },
  itemImage: { width: 62, height: 62, borderRadius: 8, backgroundColor: "#f1f5f9", justifyContent: "center", alignItems: "center" },
  itemDetails: { flex: 1, gap: 3 },
  selectionMark: { color: "#184eaa", fontSize: 18 },
  noPhoto: { color: "#475569", fontSize: 10 },
  photo: { width: 100, height: 100, borderRadius: 8 },
});

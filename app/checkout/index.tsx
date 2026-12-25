import React, { useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import RazorpayCheckout from "react-native-razorpay";

import { CartContext } from "../../src/context/CartContext";
import {checkCart} from "../../src/services/reviews";
import { placeOrderWithStock } from "../../src/services/orderService";
import { Address, AddressType, getAddresses, saveAddress } from "../../src/services/addressService";
import { auth } from "../../src/config/firebase";
import { logger } from "../../src/utils/logger";

type AddressDraft = Omit<Address, "id">;

const EMPTY_ADDRESS: AddressDraft = {
  type: "HOME",
  name: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  emirate: "",
  postalCode: "",
};

export default function Checkout() {
  const { cartItems, clearCart } = useContext(CartContext);
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "ONLINE">("COD");
  const [loading, setLoading] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [addressDraft, setAddressDraft] = useState<AddressDraft>(EMPTY_ADDRESS);
  const key="payment-check:"+auth.currentUser?.uid
 const [pending,remember]=useState("")
 const [paymentReady,setPaymentReady]=useState(false)
 useEffect(()=>{let active=true;setPaymentReady(false); AsyncStorage.getItem(key).then(id=>{if(active){remember(id||"");setPaymentReady(true)}}).catch(()=>{if(active)Alert.alert("Payment check unavailable","Reopen checkout to retry.")});return ()=>{active=false}},[key])
 const isSubmitting = useRef(false);

  const selectedAddress = addresses.find((address) => address.id === selectedAddressId) || null;
  const totalAmount = cartItems.reduce(
    (total: number, item: any) => total + Number(item.price) * item.quantity,
    0,
  );
  const totalQuantity = cartItems.reduce(
    (total: number, item: any) => total + Number(item.quantity || 0),
    0,
  );

  useEffect(() => {
    let active = true;
    getAddresses()
      .then((savedAddresses) => {
        if (!active) return;
        setAddresses(savedAddresses);
        if (savedAddresses.length) setSelectedAddressId(savedAddresses[0].id);
      })
      .catch((error) => logger.error("Load addresses error:", error))
      .finally(() => {
        if (active) setLoadingAddresses(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const createOrderData = (
    method: "COD" | "ONLINE",
    paymentDetails?: { razorpayOrderId?: string; razorpayPaymentId?: string },
  ) => ({
    items: cartItems.map((item: any) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      quantity: item.quantity,
      image: item.image || "",
      size: item.size,
    })),
    shippingAddress: selectedAddress,
    total: totalAmount,
    status: "Placed",
    paymentMethod: method,
    paymentStatus: method === "COD" ? "Pending" : "Paid",
    ...(paymentDetails || {}),
    createdAt: new Date().toISOString(),
  });

  const validateCheckout = () => {
    if(!paymentReady)return false; if(pending){Alert.alert("Check previous payment","Verify your last order before paying again.");return false}
 if (!cartItems.length) {
      Alert.alert("Cart empty", "Add an item before checking out.");
      return false;
    }
    if (!selectedAddress) {
      Alert.alert("Delivery address needed", "Add or select a delivery address to continue.");
      return false;
    }
    return true;
  };

  const handlePlaceCODOrder = async () => {
    if (!validateCheckout() || isSubmitting.current) return;
    isSubmitting.current = true;
    setLoading(true);
    try {
      await checkCart(cartItems);
      await placeOrderWithStock(createOrderData("COD"));
      clearCart();
      Alert.alert("Order placed", "Your Cash on Delivery order has been placed.", [
        { text: "View orders", onPress: () => router.replace("/orders") },
      ]);
    } catch (error: any) {
      Alert.alert("Could not place order", error?.message || "Please try again.");
    } finally {
      isSubmitting.current = false;
      setLoading(false);
    }
  };

  const handleOnlinePayment = async () => {
    if (!validateCheckout() || isSubmitting.current) return;
    isSubmitting.current = true;
    setLoading(true);
    let paymentCaptured = false;
    let capturedPaymentId = "";

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("Please sign in again before paying.");
      await checkCart(cartItems);
      const firebaseToken = await currentUser.getIdToken();

      const response = await fetch(
        "https://dnatshirt-payment-backend.vercel.app/api/create-order",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${firebaseToken}`,
          },
          body: JSON.stringify({
            shippingAddress: selectedAddress,
            items: cartItems.map((item: any) => ({
              id: item.id,
              size: item.size,
              quantity: item.quantity,
            })),
          }),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.success || !data.order?.id) {
        throw new Error(data?.message || "Unable to create payment order.");
      }

      if(data.order.currency!=="INR"||Number(data.order.amount)!==Math.round(totalAmount*100))throw Error("Payment total changed. Check your cart before paying.")
 const razorpayKey = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;
      if (!razorpayKey) throw new Error("Razorpay Key ID is missing.");

      const paymentData = await RazorpayCheckout.open({
        key: razorpayKey,
        amount: data.order.amount,
        currency: data.order.currency || "INR",
        name: "DNATSHIRT",
        description: "DNATSHIRT Order Payment",
        order_id: data.order.id,
        prefill: {
          name: selectedAddress?.name || "",
          email: "",
          contact: selectedAddress?.phone || "",
        },
        theme: { color: "#111111" },
      });
      paymentCaptured = true;
      capturedPaymentId = paymentData.razorpay_payment_id || "";

      if(capturedPaymentId){remember(capturedPaymentId);await AsyncStorage.setItem(key,capturedPaymentId).catch(()=>{})}
 await placeOrderWithStock(createOrderData("ONLINE", {
        razorpayOrderId: paymentData.razorpay_order_id,
        razorpayPaymentId: paymentData.razorpay_payment_id,
      }));
      clearCart();
      remember("");void AsyncStorage.removeItem(key).catch(()=>{})
 Alert.alert("Payment successful", "Your order has been placed.", [
        { text: "View orders", onPress: () => router.replace("/orders") },
      ]);
    } catch (error: any) {
      if (!paymentCaptured && (error?.code === 0 || error?.code === "0")) {
        Alert.alert("Payment cancelled", "You cancelled the payment.");
      } else if (paymentCaptured) {
        Alert.alert(
          "Payment received",
          `Payment completed, but the order could not be saved. Contact the store with payment ID ${capturedPaymentId || "from your receipt"}.`,
        );
      } else {
        Alert.alert("Payment failed", error?.message || "Something went wrong.");
      }
    } finally {
      isSubmitting.current = false;
      setLoading(false);
    }
  };

  const handlePayment = () => {
    if (isSubmitting.current || loading) return;
    if (paymentMethod === "COD") handlePlaceCODOrder();
    else handleOnlinePayment();
  };

  const updateAddressDraft = (key: keyof AddressDraft, value: string) => {
    setAddressDraft((current) => ({ ...current, [key]: value }));
  };

  const handleSaveAddress = async () => {
    const requiredValues = [
      addressDraft.name,
      addressDraft.phone,
      addressDraft.addressLine1,
      addressDraft.city,
      addressDraft.emirate,
    ];
    if (requiredValues.some((value) => !value.trim())) {
      Alert.alert("Missing details", "Fill in your name, phone, street address, city and emirate.");
      return;
    }

    setSavingAddress(true);
    const address: Address = {
      ...addressDraft,
      id: `address_${Date.now()}`,
      name: addressDraft.name.trim(),
      phone: addressDraft.phone.trim(),
      addressLine1: addressDraft.addressLine1.trim(),
      addressLine2: addressDraft.addressLine2?.trim(),
      city: addressDraft.city.trim(),
      emirate: addressDraft.emirate.trim(),
      postalCode: addressDraft.postalCode?.trim(),
    };

    try {
      await saveAddress(address);
      setAddresses((current) => [address, ...current]);
      setSelectedAddressId(address.id);
      setAddressDraft(EMPTY_ADDRESS);
      setAddressModalVisible(false);
    } catch (error: any) {
      Alert.alert("Could not save address", error?.message || "Please try again.");
    } finally {
      setSavingAddress(false);
    }
  };

  const openAddressForm = () => {
    setAddressDraft(EMPTY_ADDRESS);
    setAddressModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={21} color={colors.black} />
          </TouchableOpacity>
          <Text style={styles.wordmark}>DNA TSHIRT</Text>
          <View style={styles.headerSpacer} />
        </View>

        <Text style={styles.eyebrow}>ALMOST YOURS</Text>
        <Text style={styles.pageTitle}>CHECKOUT</Text>

        {!!pending&&<View style={{padding:16,backgroundColor:"#FFF1D0",gap:10}}><Text selectable>Check your previous payment before paying again. Reference: {pending}</Text><TouchableOpacity onPress={()=>router.push("/orders")}><Text>View orders →</Text></TouchableOpacity><TouchableOpacity onPress={()=>Alert.alert("Payment resolved?","Only clear this after confirming the order or refund with the store.",[{text:"Keep reminder"},{text:"Resolved",onPress:async()=>{await AsyncStorage.removeItem(key);remember("")}}])}><Text>Mark resolved</Text></TouchableOpacity></View>}
 <View style={styles.progressRow}>
          <View style={styles.progressStepActive}><Text style={styles.progressNumberActive}>1</Text></View>
          <View style={styles.progressLine} />
          <View style={styles.progressStep}><Text style={styles.progressNumber}>2</Text></View>
          <Text style={styles.progressLabelActive}>DELIVERY</Text>
          <Text style={styles.progressLabel}>PAYMENT</Text>
        </View>

        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionTitle}>DELIVER TO</Text>
          <TouchableOpacity onPress={openAddressForm}>
            <Text style={styles.addAddressText}>+ ADD ADDRESS</Text>
          </TouchableOpacity>
        </View>

        {loadingAddresses ? (
          <View style={styles.loadingAddress}>
            <ActivityIndicator color={colors.black} />
            <Text style={styles.mutedText}>Loading saved addresses</Text>
          </View>
        ) : addresses.length ? (
          <View style={styles.addressList}>
            {addresses.map((address) => {
              const selected = address.id === selectedAddressId;
              return (
                <TouchableOpacity
                  key={address.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.addressCard, selected && styles.addressCardSelected]}
                  onPress={() => setSelectedAddressId(address.id)}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <View style={[styles.addressRadio, selected && styles.addressRadioSelected]}>
                    {selected && <View style={styles.addressRadioDot} />}
                  </View>
                  <View style={styles.addressCopy}>
                    <View style={styles.addressNameRow}>
                      <Text style={styles.addressName}>{address.name}</Text>
                      <Text style={styles.addressType}>{address.type}</Text>
                    </View>
                    <Text style={styles.addressLine}>{address.addressLine1}</Text>
                    {!!address.addressLine2 && <Text style={styles.addressLine}>{address.addressLine2}</Text>}
                    <Text style={styles.addressLine}>{address.city}, {address.emirate}{address.postalCode ? ` ${address.postalCode}` : ""}</Text>
                    <Text style={styles.addressPhone}>{address.phone}</Text>
                  </View>
                  {selected && <Ionicons name="checkmark-circle" size={20} color={colors.black} />}
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.noAddressCard}>
            <Ionicons name="location-outline" size={23} color={colors.black} />
            <View style={styles.noAddressCopy}>
              <Text style={styles.noAddressTitle}>ADD A DELIVERY ADDRESS</Text>
              <Text style={styles.mutedText}>Choose where you want your order delivered.</Text>
            </View>
            <TouchableOpacity style={styles.addAddressButton} onPress={openAddressForm}>
              <Text style={styles.addAddressButtonText}>ADD</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionTitle}>YOUR ITEMS</Text>
          <Text style={styles.itemCount}>{totalQuantity} ITEMS</Text>
        </View>
        <View style={styles.summaryCard}>
          {cartItems.map((item: any, index: number) => (
            <View key={`${item.id}-${item.size}`} style={[styles.itemRow, index > 0 && styles.itemDivider]}>
              <View style={styles.itemThumb}>
                <Ionicons name="shirt-outline" size={21} color={colors.gray} />
              </View>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemMeta}>SIZE {item.size} · QTY {item.quantity}</Text>
              </View>
              <View style={styles.itemPriceGroup}>
                <Text style={styles.itemPrice}>₹{(Number(item.price) * item.quantity).toLocaleString("en-IN")}</Text>
                {Number(item.originalPrice) > Number(item.price) && (
                  <Text style={styles.itemOriginalPrice}>₹{(Number(item.originalPrice) * item.quantity).toLocaleString("en-IN")}</Text>
                )}
              </View>
            </View>
          ))}
          <View style={styles.totalRow}>
            <View>
              <Text style={styles.totalLabel}>ITEMS TOTAL</Text>
            </View>
            <Text style={styles.totalAmount}>₹{totalAmount}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>PAYMENT</Text>
        <View style={styles.paymentList}>
          <PaymentOption
            title="Cash on delivery"
            subtitle="Pay when your order arrives"
            icon="cash-outline"
            selected={paymentMethod === "COD"}
            onPress={() => setPaymentMethod("COD")}
            disabled={loading}
          />
          <PaymentOption
            title="Pay online"
            subtitle="UPI, card or net banking"
            icon="card-outline"
            selected={paymentMethod === "ONLINE"}
            onPress={() => setPaymentMethod("ONLINE")}
            disabled={loading}
          />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.placeOrderButton, (loading || !cartItems.length) && styles.buttonDisabled]}
          disabled={loading || !cartItems.length}
          onPress={handlePayment}
          activeOpacity={0.85}
        >
          {loading ? <ActivityIndicator color="#FFFFFF" /> : (
            <>
              <Text style={styles.placeOrderText}>{paymentMethod === "COD" ? "PLACE ORDER" : "PAY NOW"}</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>
        {!selectedAddress && !loadingAddresses && (
          <Text style={styles.addressRequiredText}>Add a delivery address to place your order.</Text>
        )}
        <Text style={styles.securityNote}>🔒 SECURE CHECKOUT</Text>
      </ScrollView>

      <Modal
        visible={addressModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddressModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.addressModal}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.eyebrow}>DELIVERY DETAILS</Text>
                <Text style={styles.modalTitle}>ADD ADDRESS</Text>
              </View>
              <TouchableOpacity style={styles.closeButton} onPress={() => setAddressModalVisible(false)}>
                <Ionicons name="close" size={21} color={colors.black} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>SAVE ADDRESS AS</Text>
              <View style={styles.addressTypeRow}>
                {(["HOME", "OFFICE"] as AddressType[]).map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.addressTypeButton, addressDraft.type === type && styles.addressTypeButtonActive]}
                    onPress={() => setAddressDraft((current) => ({ ...current, type }))}
                  >
                    <Text style={[styles.addressTypeButtonText, addressDraft.type === type && styles.addressTypeButtonTextActive]}>{type}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <AddressInput label="FULL NAME" value={addressDraft.name} onChangeText={(value) => updateAddressDraft("name", value)} placeholder="Name for delivery" />
              <AddressInput label="PHONE NUMBER" value={addressDraft.phone} onChangeText={(value) => updateAddressDraft("phone", value)} placeholder="Phone number" keyboardType="phone-pad" />
              <AddressInput label="ADDRESS LINE 1" value={addressDraft.addressLine1} onChangeText={(value) => updateAddressDraft("addressLine1", value)} placeholder="Building, street, apartment" />
              <AddressInput label="ADDRESS LINE 2 (OPTIONAL)" value={addressDraft.addressLine2 || ""} onChangeText={(value) => updateAddressDraft("addressLine2", value)} placeholder="Area or landmark" />
              <View style={styles.cityRow}>
                <View style={styles.cityInput}>
                  <AddressInput label="CITY" value={addressDraft.city} onChangeText={(value) => updateAddressDraft("city", value)} placeholder="City" />
                </View>
                <View style={styles.cityInput}>
                  <AddressInput label="EMIRATE / STATE" value={addressDraft.emirate} onChangeText={(value) => updateAddressDraft("emirate", value)} placeholder="Emirate" />
                </View>
              </View>
              <AddressInput label="POSTAL CODE (OPTIONAL)" value={addressDraft.postalCode || ""} onChangeText={(value) => updateAddressDraft("postalCode", value)} placeholder="Postal code" />
            </ScrollView>
            <TouchableOpacity
              style={[styles.saveAddressButton, savingAddress && styles.buttonDisabled]}
              onPress={handleSaveAddress}
              disabled={savingAddress}
            >
              {savingAddress ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveAddressText}>SAVE AND USE THIS ADDRESS</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function PaymentOption({
  title,
  subtitle,
  icon,
  selected,
  onPress,
  disabled,
}: {
  title: string;
  subtitle: string;
  icon: "cash-outline" | "card-outline";
  selected: boolean;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.paymentOption, selected && styles.paymentOptionSelected]}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons name={icon} size={21} color={colors.black} />
      <View style={styles.paymentCopy}>
        <Text style={styles.paymentTitle}>{title}</Text>
        <Text style={styles.paymentSubtitle}>{subtitle}</Text>
      </View>
      <View style={[styles.paymentRadio, selected && styles.paymentRadioSelected]}>
        {selected && <View style={styles.paymentRadioDot} />}
      </View>
    </TouchableOpacity>
  );
}

function AddressInput({
  label,
  ...inputProps
}: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        {...inputProps}
        style={styles.textInput}
        placeholderTextColor="#9A9A9A"
        autoCorrect={false}
      />
    </View>
  );
}

const colors = {
  black: "#111111",
  gray: "#777777",
  light: "#F3F3F3",
  line: "#E6E6E6",
  purple: "#6B5CE7",
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 42 },
  header: { height: 42, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24 },
  backButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.light, alignItems: "center", justifyContent: "center" },
  wordmark: { color: colors.black, fontSize: 15, fontWeight: "900", letterSpacing: 0.4 },
  headerSpacer: { width: 38 },
  eyebrow: { color: colors.gray, fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginBottom: 5 },
  pageTitle: { color: colors.black, fontSize: 32, lineHeight: 37, fontWeight: "900", letterSpacing: -1, marginBottom: 19 },
  progressRow: { height: 42, flexDirection: "row", alignItems: "flex-start", marginBottom: 21 },
  progressStepActive: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.black, alignItems: "center", justifyContent: "center" },
  progressStep: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#E7E7E7", alignItems: "center", justifyContent: "center" },
  progressNumberActive: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  progressNumber: { color: colors.gray, fontSize: 11, fontWeight: "800" },
  progressLine: { height: 1, flex: 0.35, backgroundColor: "#D5D5D5", marginHorizontal: 8, marginTop: 10 },
  progressLabelActive: { position: "absolute", left: 0, top: 27, color: colors.black, fontSize: 9, fontWeight: "800", letterSpacing: 0.7 },
  progressLabel: { position: "absolute", left: 56, top: 27, color: colors.gray, fontSize: 9, fontWeight: "800", letterSpacing: 0.7 },
  sectionHeadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  sectionTitle: { color: colors.black, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  addAddressText: { color: colors.black, fontSize: 10, fontWeight: "900", letterSpacing: 0.6 },
  loadingAddress: { minHeight: 80, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  mutedText: { color: colors.gray, fontSize: 12, lineHeight: 18 },
  addressList: { gap: 9, marginBottom: 24 },
  addressCard: { borderWidth: 1, borderColor: colors.line, borderRadius: 7, padding: 13, flexDirection: "row", alignItems: "flex-start" },
  addressCardSelected: { borderColor: colors.black, borderWidth: 1.5 },
  addressRadio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: "#A0A0A0", alignItems: "center", justifyContent: "center", marginRight: 11, marginTop: 1 },
  addressRadioSelected: { borderColor: colors.black },
  addressRadioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.black },
  addressCopy: { flex: 1 },
  addressNameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 5 },
  addressName: { color: colors.black, fontSize: 14, fontWeight: "800" },
  addressType: { color: colors.gray, backgroundColor: colors.light, fontSize: 9, fontWeight: "800", paddingHorizontal: 6, paddingVertical: 3, letterSpacing: 0.5 },
  addressLine: { color: "#4B4B4B", fontSize: 12, lineHeight: 18 },
  addressPhone: { color: colors.black, fontSize: 12, fontWeight: "600", marginTop: 5 },
  noAddressCard: { minHeight: 86, borderWidth: 1, borderColor: colors.line, borderRadius: 7, padding: 13, flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 24 },
  noAddressCopy: { flex: 1 },
  noAddressTitle: { color: colors.black, fontSize: 11, fontWeight: "900", letterSpacing: 0.5, marginBottom: 4 },
  addAddressButton: { backgroundColor: colors.black, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 4 },
  addAddressButtonText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  itemCount: { color: colors.gray, fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  summaryCard: { borderWidth: 1, borderColor: colors.line, borderRadius: 7, paddingHorizontal: 13, paddingTop: 2, marginBottom: 24 },
  itemRow: { minHeight: 67, flexDirection: "row", alignItems: "center" },
  itemDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  itemThumb: { width: 46, height: 46, backgroundColor: colors.light, alignItems: "center", justifyContent: "center", marginRight: 11 },
  itemInfo: { flex: 1 },
  itemName: { color: colors.black, fontSize: 13, fontWeight: "700" },
  itemMeta: { color: colors.gray, fontSize: 10, fontWeight: "700", letterSpacing: 0.4, marginTop: 5 },
  itemPrice: { color: colors.black, fontSize: 13, fontWeight: "800", marginLeft: 8 },
  itemPriceGroup: { alignItems: "flex-end", marginLeft: 8 },
  itemOriginalPrice: { color: colors.gray, fontSize: 10, textDecorationLine: "line-through", marginTop: 2 },
  totalRow: { minHeight: 67, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  totalLabel: { color: colors.black, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  totalAmount: { color: colors.black, fontSize: 19, fontWeight: "900" },
  paymentList: { marginTop: 10, marginBottom: 15, gap: 9 },
  paymentOption: { minHeight: 62, borderWidth: 1, borderColor: colors.line, borderRadius: 7, flexDirection: "row", alignItems: "center", paddingHorizontal: 13, gap: 11 },
  paymentOptionSelected: { borderColor: colors.black, borderWidth: 1.5 },
  paymentCopy: { flex: 1 },
  paymentTitle: { color: colors.black, fontSize: 13, fontWeight: "700" },
  paymentSubtitle: { color: colors.gray, fontSize: 11, marginTop: 3 },
  paymentRadio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: "#A0A0A0", alignItems: "center", justifyContent: "center" },
  paymentRadioSelected: { borderColor: colors.black },
  paymentRadioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.black },
  placeOrderButton: { minHeight: 52, backgroundColor: colors.black, borderRadius: 5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 8 },
  buttonDisabled: { opacity: 0.55 },
  placeOrderText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  addressRequiredText: { color: colors.gray, fontSize: 11, textAlign: "center", marginTop: 8 },
  securityNote: { color: colors.gray, fontSize: 9, fontWeight: "800", textAlign: "center", letterSpacing: 0.8, marginTop: 16 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  addressModal: { maxHeight: "92%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
  modalHandle: { width: 38, height: 4, backgroundColor: "#D6D6D6", borderRadius: 2, alignSelf: "center", marginBottom: 15 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 17 },
  modalTitle: { color: colors.black, fontSize: 22, fontWeight: "900", letterSpacing: -0.5 },
  closeButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.light, alignItems: "center", justifyContent: "center" },
  inputLabel: { color: colors.black, fontSize: 9, fontWeight: "900", letterSpacing: 0.8, marginBottom: 6 },
  addressTypeRow: { flexDirection: "row", gap: 9, marginBottom: 16 },
  addressTypeButton: { minWidth: 90, borderWidth: 1, borderColor: colors.line, borderRadius: 4, alignItems: "center", paddingVertical: 10 },
  addressTypeButtonActive: { backgroundColor: colors.black, borderColor: colors.black },
  addressTypeButtonText: { color: colors.black, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  addressTypeButtonTextActive: { color: "#FFFFFF" },
  inputGroup: { marginBottom: 13 },
  textInput: { minHeight: 43, borderWidth: 1, borderColor: "#DCDCDC", borderRadius: 5, paddingHorizontal: 11, color: colors.black, fontSize: 13 },
  cityRow: { flexDirection: "row", gap: 10 },
  cityInput: { flex: 1 },
  saveAddressButton: { minHeight: 49, backgroundColor: colors.black, borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 8 },
  saveAddressText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 0.7 },
});


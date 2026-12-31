import { TextInput, KeyboardFrame, FormScroll } from "../../src/components/KeyboardForm";
import React, { useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import RazorpayCheckout from "react-native-razorpay";

import { CartContext } from "../../src/context/CartContext";
import {checkCart} from "../../src/services/reviews";
import { placeOrderWithStock } from "../../src/services/orderService";
import { Address, AddressType, getAddresses, saveAddress } from "../../src/services/addressService";
import { getStorefrontSettings } from "../../src/services/settingsService";
import {
  calculateDeliveryCharge,
  paymentAvailability,
  StorefrontSettings,
} from "../../src/services/delivery";
import { httpsCallable } from "firebase/functions";
import { Keyboard } from "react-native";
import { auth, functions } from "../../src/config/firebase";
import { normalizeCouponCode } from "../../src/services/storefrontHelpers";
import { isValidPhone, isValidPostalCode, normalizePhone } from "../../src/utils/validation";
import { deliveryByLabel } from "../../src/utils/deliveryEstimate";
import { logger } from "../../src/utils/logger";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";

type AddressDraft = Omit<Address, "id">;
import { showPremiumAlert } from "../../src/components/PremiumDialog";

const EMPTY_ADDRESS: AddressDraft = {
  type: "HOME",
  name: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  emirate: "",
  postalCode: "",
  isDefault: false,
};

type CartLine = {id:string; size:string; quantity:number};
async function requestQuote(code: string, cartItems: CartLine[], forCartKey: string, signal?: AbortSignal) {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error("Please sign in to use a coupon.");
  const firebaseToken = await currentUser.getIdToken();
  const response = await fetch(
    "https://dnatshirt-payment-backend.vercel.app/api/create-order",
    {
      signal,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${firebaseToken}`,
      },
      body: JSON.stringify({
        action: "quote-coupon",
        couponCode: code,
        items: cartItems.map((item: any) => ({
          id: item.id,
          size: item.size,
          quantity: item.quantity,
        })),
      }),
    },
  );
  const data = await response.json().catch(() => null);
  const quote = data?.quote || data;
  if (!response.ok || !quote?.coupon) {
    throw new Error(data?.message || "This coupon could not be applied.");
  }
  const applied = {
    code: normalizeCouponCode(quote.coupon.code || code),
    discountPaise: Number(quote.coupon.discountPaise),
    subtotalPaise: Number(quote.subtotal),
    deliveryPaise: Number(quote.deliveryPaise),
    amountPaise: Number(quote.amount),
    cartKey: forCartKey,
  };
  if (
    ![applied.discountPaise, applied.subtotalPaise, applied.deliveryPaise, applied.amountPaise]
      .every((value) => Number.isFinite(value) && value >= 0)
  ) {
    throw new Error("This coupon could not be applied.");
  }
  return applied;
}

type Preview = {code:string; discountPaise?:number; message?:string};
function AvailableOffers({items, cartKey, apply, disabled}: {
  items: CartLine[]; cartKey: string; apply: (code:string) => void; disabled:boolean;
}) {
  const [rows, setRows] = useState<Preview[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [snapshot] = useState(items);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => {
      active = false;
      controller.abort();
      setFailed(true);
    }, 25000);
    async function check() {
      const list = httpsCallable<null, {codes:string[]}>(functions, "checkoutOffers");
      const {data} = await list(null);
      const previews: Preview[] = [];
      for (let i = 0; i < data.codes.length && active; i += 3) {
        const batch = await Promise.all(data.codes.slice(i, i + 3).map(async (code): Promise<Preview> => {
          try {
            const quote = await requestQuote(code, snapshot, cartKey, controller.signal);
            if (quote.discountPaise > 0) return {code, discountPaise: quote.discountPaise};
            return {code, message: "No savings on this cart."};
          } catch (error) {
            return {code, message: error instanceof Error ? error.message : "Could not check offer."};
          }
        }));
        previews.push(...batch);
      }
      if (active) setRows(previews.sort((a,b) => (b.discountPaise ?? 0) - (a.discountPaise ?? 0)));
    }
    check().catch(() => { if (active) setFailed(true); }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [attempt, cartKey, snapshot]);
  if (failed) return <TouchableOpacity accessibilityRole="button" style={styles.couponRow}
    onPress={() => {setFailed(false); retry(n=>n+1);}}>
    <Text style={styles.couponError}>Offers unavailable. Tap to retry or enter a code above.</Text>
  </TouchableOpacity>;
  if (!rows) return <ActivityIndicator accessibilityLabel="Checking offers" color="#C81E5B" />;
  if (!rows.length) return <Text style={styles.mutedText}>No public offers right now. You can still enter a code.</Text>;
  return <View style={{gap:12}}>{rows.map((row,index) => (
    <View style={styles.couponRow} key={row.code}>
      <View style={{flex:1}}>
        <Text style={styles.couponButtonText}>{row.code}</Text>
        {row.discountPaise ? <Text style={styles.couponApplied}>
          {index === 0 ? "Best offer · " : ""}Save ₹{(row.discountPaise / 100).toLocaleString("en-IN")}
        </Text> : <Text style={styles.mutedText}>{row.message}</Text>}
      </View>
      {!!row.discountPaise && <TouchableOpacity accessibilityRole="button" accessibilityLabel={"Apply " + row.code}
        style={styles.couponButton} disabled={disabled} onPress={() => apply(row.code)}>
        <Text style={styles.couponButtonText}>APPLY</Text>
      </TouchableOpacity>}
    </View>
  ))}</View>;
}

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
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const key="payment-check:"+auth.currentUser?.uid
 const [pending,remember]=useState("")
 const [paymentReady,setPaymentReady]=useState(false)
 useEffect(()=>{let active=true;setPaymentReady(false); AsyncStorage.getItem(key).then(id=>{if(active){remember(id||"");setPaymentReady(true)}}).catch(()=>{if(active)showPremiumAlert("Payment check unavailable","Reopen checkout to retry.")});return ()=>{active=false}},[key])
 const isSubmitting = useRef(false);

  const selectedAddress = addresses.find((address) => address.id === selectedAddressId) || null;
  // Delivery + payment toggles come from settings/store (Admin > Settings),
  // the same source ProductCard and Cart read. Null until loaded; ordering
  // stays blocked until then so the total below is never understated.
  const [storeSettings, setStoreSettings] = useState<StorefrontSettings | null>(null);
  useEffect(() => {
    let active = true;
    getStorefrontSettings().then((value) => {
      if (active) setStoreSettings(value);
    });
    return () => {
      active = false;
    };
  }, []);
  const razorpayKey = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;
  const availability = storeSettings
    ? paymentAvailability(storeSettings, !!razorpayKey)
    : null;
  // If the chosen method is turned off in settings (or the Razorpay key is
  // missing from this build), fall back to the enabled method.
  const selectedMethod =
    availability &&
    ((paymentMethod === "COD" && !availability.codEnabled) ||
      (paymentMethod === "ONLINE" && !availability.onlineEnabled)) &&
    availability.defaultMethod
      ? availability.defaultMethod
      : paymentMethod;
  const itemsSubtotal = cartItems.reduce(
    (total: number, item: any) => total + Number(item.price) * item.quantity,
    0,
  );
  const deliveryCharge = storeSettings
    ? calculateDeliveryCharge(itemsSubtotal, storeSettings)
    : null;

  // Coupon: quoted by the payment backend (paise), never computed locally.
  // The quote is tied to the exact cart it was quoted for; a cart change
  // re-quotes it (or clears it with the backend's message if it no longer
  // applies), so the total below can never carry a stale discount.
  const { offers } = useLocalSearchParams<{offers?: string}>();
  const [showOffers, setShowOffers] = useState(offers === "1");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountPaise: number;
    subtotalPaise: number;
    deliveryPaise: number;
    amountPaise: number;
    cartKey: string;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState("");
  const couponRequest = useRef(0);
  const cartKey = JSON.stringify(
    cartItems.map((item: any) => [item.id, item.size, item.quantity]),
  );
  const couponStale = !!appliedCoupon && appliedCoupon.cartKey !== cartKey;
  const discountAmount = appliedCoupon && !couponStale
    ? appliedCoupon.discountPaise / 100
    : 0;
  const displaySubtotal = appliedCoupon && !couponStale
    ? appliedCoupon.subtotalPaise / 100
    : itemsSubtotal;
  const displayDelivery = appliedCoupon && !couponStale
    ? appliedCoupon.deliveryPaise / 100
    : deliveryCharge;
  // With a coupon the backend-quoted amount is the total (subtotal -
  // discount + delivery, in paise); without one, the existing local total.
  const totalAmount = appliedCoupon && !couponStale
    ? appliedCoupon.amountPaise / 100
    : itemsSubtotal + (deliveryCharge ?? 0);

  const quoteCoupon = async (rawCode: string, forCartKey: string) => {
    const code = normalizeCouponCode(rawCode);
    const request = ++couponRequest.current;
    setCouponLoading(true);
    setCouponError("");
    try {
      const applied = await requestQuote(code, cartItems, forCartKey);
      if (request !== couponRequest.current) return;
      setShowOffers(false);
      setAppliedCoupon(applied);
      setCouponInput(applied.code);
    } catch (error: any) {
      if (request !== couponRequest.current) return;
      setAppliedCoupon(null);
      setCouponError(error?.message || "This coupon could not be applied.");
    } finally {
      if (request === couponRequest.current) setCouponLoading(false);
    }
  };

  const applyCoupon = () => {
    if (couponLoading) return;
    if (!normalizeCouponCode(couponInput)) {
      setCouponError("Enter a coupon code.");
      return;
    }
    if (!cartItems.length) {
      setCouponError("Add an item before applying a coupon.");
      return;
    }
    quoteCoupon(couponInput, cartKey);
  };

  const removeCoupon = () => {
    couponRequest.current += 1;
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError("");
    setCouponLoading(false);
  };

  // Cart changed under an applied coupon: re-quote for the new cart.
  useEffect(() => {
    if (!appliedCoupon || appliedCoupon.cartKey === cartKey) return;
    if (!cartItems.length) {
      removeCoupon();
      return;
    }
    quoteCoupon(appliedCoupon.code, cartKey);
    // quoteCoupon reads the current cartItems, which cartKey identifies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey]);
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
    subtotal: displaySubtotal,
    deliveryCharge: displayDelivery ?? 0,
    ...(appliedCoupon && !couponStale
      ? {
          couponCode: appliedCoupon.code,
          couponDiscount: discountAmount,
          expectedAmount: appliedCoupon.amountPaise,
        }
      : {}),
    total: totalAmount,
    status: "Placed",
    paymentMethod: method,
    paymentStatus: method === "COD" ? "Pending" : "Paid",
    ...(paymentDetails || {}),
    createdAt: new Date().toISOString(),
  });

  const validateCheckout = () => {
    if(!paymentReady)return false; if(pending){showPremiumAlert("Check previous payment","Verify your last order before paying again.");return false}
 if (!cartItems.length) {
      showPremiumAlert("Cart empty", "Add an item before checking out.");
      return false;
    }
    if (!selectedAddress) {
      showPremiumAlert("Delivery address needed", "Add or select a delivery address to continue.");
      return false;
    }
    if (!storeSettings || !availability) {
      showPremiumAlert("One moment", "Store settings are still loading. Try again in a second.");
      return false;
    }
    if (!availability.anyEnabled) {
      showPremiumAlert("No payment method available", "Payments are turned off right now. Please contact the store.");
      return false;
    }
    if (couponLoading || couponStale) {
      showPremiumAlert("One moment", "Your coupon is being checked for this cart. Try again in a second.");
      return false;
    }
    if (
      normalizeCouponCode(couponInput) &&
      normalizeCouponCode(couponInput) !== appliedCoupon?.code
    ) {
      showPremiumAlert("Coupon not applied", "Tap Apply to use this coupon, or clear the code to continue without it.");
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
      showPremiumAlert("Order placed", "Your Cash on Delivery order has been placed.", [
        { text: "View orders", onPress: () => router.replace("/orders") },
      ]);
    } catch (error: any) {
      showPremiumAlert("Could not place order", error?.message || "Please try again.");
    } finally {
      isSubmitting.current = false;
      setLoading(false);
    }
  };

  const handleOnlinePayment = async () => {
    // Check the Razorpay key before anything else: without it no payment
    // can open, so never create a backend order/intent first.
    if (!razorpayKey) {
      showPremiumAlert("Online payment unavailable", "Online payment is not available in this app build yet. Please choose Cash on delivery if available.");
      return;
    }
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
            ...(appliedCoupon && !couponStale
              ? {
                  couponCode: appliedCoupon.code,
                  expectedAmount: appliedCoupon.amountPaise,
                }
              : {}),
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

      // totalAmount includes the delivery charge, matching the backend total.
      if(data.order.currency!=="INR"||Number(data.order.amount)!==Math.round(totalAmount*100))throw Error("Payment total changed. Check your cart before paying.")

      const paymentData = await RazorpayCheckout.open({
        key: razorpayKey,
        amount: data.order.amount,
        currency: data.order.currency || "INR",
        name: "DNA",
        description: "DNA Order Payment",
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
 showPremiumAlert("Payment successful", "Your order has been placed.", [
        { text: "View orders", onPress: () => router.replace("/orders") },
      ]);
    } catch (error: any) {
      if (!paymentCaptured && (error?.code === 0 || error?.code === "0")) {
        showPremiumAlert("Payment cancelled", "You cancelled the payment.");
      } else if (paymentCaptured) {
        showPremiumAlert(
          "Payment received",
          `Payment completed, but the order could not be saved. Contact the store with payment ID ${capturedPaymentId || "from your receipt"}.`,
        );
      } else {
        showPremiumAlert("Payment failed", error?.message || "Something went wrong.");
      }
    } finally {
      isSubmitting.current = false;
      setLoading(false);
    }
  };

  const handlePayment = () => {
    if (isSubmitting.current || loading) return;
    if (selectedMethod === "COD") handlePlaceCODOrder();
    else handleOnlinePayment();
  };

  const updateAddressDraft = (key: "type" | "name" | "phone" | "addressLine1" | "addressLine2" | "city" | "emirate" | "postalCode", value: string) => {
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
      showPremiumAlert("Missing details", "Fill in your name, phone, street address, city and emirate.");
      return;
    }
    if (!isValidPhone(addressDraft.phone)) {
      showPremiumAlert("Check phone number", "Enter a valid phone number (7 to 15 digits).");
      return;
    }
    if (!isValidPostalCode(addressDraft.postalCode)) {
      showPremiumAlert("Check postal code", "Enter a valid postal code, or leave it empty.");
      return;
    }

    setSavingAddress(true);
    const address: Address = {
      ...addressDraft,
      id: editingAddressId ?? `address_${Date.now()}`,
      name: addressDraft.name.trim(),
      phone: normalizePhone(addressDraft.phone),
      addressLine1: addressDraft.addressLine1.trim(),
      addressLine2: addressDraft.addressLine2?.trim(),
      city: addressDraft.city.trim(),
      emirate: addressDraft.emirate.trim(),
      postalCode: addressDraft.postalCode?.trim(),
      isDefault: editingAddressId ? !!addressDraft.isDefault : addresses.length === 0,
    };

    try {
      await saveAddress(address);
      setAddresses((current) => editingAddressId ? current.map((item) => item.id === address.id ? address : item) : [address, ...current]);
      setSelectedAddressId(address.id);
      setEditingAddressId(null);
      setAddressDraft(EMPTY_ADDRESS);
      setAddressModalVisible(false);
    } catch (error: any) {
      showPremiumAlert("Could not save address", error?.message || "Please try again.");
    } finally {
      setSavingAddress(false);
    }
  };

  const openAddressForm = () => {
    setEditingAddressId(null);
    setAddressDraft(EMPTY_ADDRESS);
    setAddressModalVisible(true);
  };

  const openEditAddressForm = (address: Address) => {
    const { id, ...draft } = address;
    setEditingAddressId(id);
    setAddressDraft({ ...EMPTY_ADDRESS, ...draft });
    setAddressModalVisible(true);
  };

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <KeyboardFrame>
      <StatusBar style="dark" />
      <FormScroll contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={21} color={colors.black} />
          </TouchableOpacity>
          <View accessibilityLabel="DNA TSHIRT" style={styles.logoWrap}>
            <Svg width={72} height={30} viewBox="0 0 118 46"><Defs><SvgLinearGradient id="dnaACheckout" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FF8A00" /><Stop offset="1" stopColor="#FF2E7E" /></SvgLinearGradient></Defs><SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">DN<TSpan fill="url(#dnaACheckout)">A</TSpan></SvgText></Svg>
            <Text style={styles.logoSub}>T S H I R T</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <Text numberOfLines={1} style={styles.eyebrow}>ALMOST YOURS</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.pageTitle}>Checkout</Text>

        {!!pending&&<View style={styles.pendingCard}><View style={styles.pendingHead}><Ionicons name="alert-circle-outline" size={20} color="#9A4A00" /><Text style={styles.pendingTitle}>Check your previous payment</Text></View><Text selectable style={styles.pendingText}>Verify your last order before paying again. Payment reference: {pending}</Text><View style={styles.pendingActions}><TouchableOpacity accessibilityRole="button" accessibilityLabel="View orders to check previous payment" style={styles.pendingButton} onPress={()=>router.push("/orders")}><Text style={styles.pendingButtonText}>View orders →</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel="Mark previous payment resolved" style={styles.pendingButton} onPress={()=>showPremiumAlert("Payment resolved?","Only clear this after confirming the order or refund with the store.",[{text:"Keep reminder"},{text:"Resolved",onPress:async()=>{await AsyncStorage.removeItem(key);remember("")}}])}><Text style={styles.pendingButtonText}>Mark resolved</Text></TouchableOpacity></View></View>}
        <View style={styles.progressRow}>
          {[{ icon: "location-outline", label: "Address", active: true }, { icon: "card-outline", label: "Payment", active: !!selectedAddress }, { icon: "checkmark", label: "Done", active: false }].map((step, i) => (
            <React.Fragment key={step.label}>
              {i > 0 && <View style={[styles.progressLine, step.active && styles.progressLineActive]} />}
              <View style={styles.progressCol}>
                {step.active ? (
                  <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.progressStepActive}>
                    <Ionicons name={step.icon as any} size={16} color="#FFFFFF" />
                  </LinearGradient>
                ) : (
                  <View style={styles.progressStep}><Ionicons name={step.icon as any} size={16} color="#5B6478" /></View>
                )}
                <Text style={step.active ? styles.progressLabelActive : styles.progressLabel}>{step.label}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>

        <View style={styles.sectionHeadingRow}>
          <Text numberOfLines={1} style={styles.sectionTitle}>Delivery Address</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add a delivery address" style={styles.addAddressTouch} onPress={openAddressForm}>
            <Text numberOfLines={1} style={styles.addAddressText}>+ Add</Text>
          </TouchableOpacity>
        </View>

        {loadingAddresses ? (
          <View style={styles.loadingAddress}>
            <ActivityIndicator color="#FF2E7E" />
            <Text style={styles.mutedText}>Loading saved addresses…</Text>
          </View>
        ) : addresses.length ? (
          <View style={styles.addressList}>
            {addresses.map((address) => {
              const selected = address.id === selectedAddressId;
              return (
                <TouchableOpacity
                  key={address.id}
                  accessibilityRole="radio"
                  accessibilityLabel={`Deliver to ${address.name}, ${address.type.toLowerCase()} address${selected ? ", selected" : ""}`}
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
                      <Text numberOfLines={1} style={styles.addressName}>{address.name}</Text>
                      <View style={styles.addressTypeChip}><Text style={styles.addressType}>{address.type}</Text></View>{address.isDefault && <View style={styles.addressTypeChip}><Text style={styles.addressType}>DEFAULT</Text></View>}
                    </View>
                    <Text style={styles.addressLine}>{address.addressLine1}</Text>
                    {!!address.addressLine2 && <Text style={styles.addressLine}>{address.addressLine2}</Text>}
                    <Text style={styles.addressLine}>{address.city}, {address.emirate}{address.postalCode ? ` ${address.postalCode}` : ""}</Text>
                    <Text style={styles.addressPhone}>{address.phone}</Text>
                  </View>
                  <View style={styles.addressCardActions}>
                    {selected && <Ionicons name="checkmark-circle" size={22} color="#FF2E7E" />}
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Edit ${address.name} address`} style={styles.editAddressButton} onPress={() => openEditAddressForm(address)} disabled={loading}>
                      <Ionicons name="pencil-outline" size={14} color="#C81E5B" />
                      <Text style={styles.editAddressText}>EDIT</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.noAddressCard}>
            <View style={styles.noAddressIcon}><Ionicons name="location-outline" size={22} color="#FF2E7E" /></View>
            <View style={styles.noAddressCopy}>
              <Text style={styles.noAddressTitle}>ADD A DELIVERY ADDRESS</Text>
              <Text style={styles.mutedText}>Choose where you want your order delivered.</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add a delivery address" style={styles.addAddressButton} onPress={openAddressForm}>
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.addAddressButtonInner}>
                <Text style={styles.addAddressButtonText}>ADD</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.sectionHeadingRow}>
          <Text numberOfLines={1} style={styles.sectionTitle}>Order Items</Text>
          <Text numberOfLines={1} style={styles.itemCount}>{totalQuantity} {totalQuantity === 1 ? "ITEM" : "ITEMS"}</Text>
        </View>
        <View style={styles.summaryCard}>
          {!cartItems.length && (
            <View style={styles.emptyItems}>
              <Ionicons name="bag-outline" size={24} color="#FF2E7E" />
              <Text style={styles.emptyItemsTitle}>Your bag is empty</Text>
              <Text style={styles.mutedText}>Add an item before checking out.</Text>
            </View>
          )}
          {cartItems.map((item: any, index: number) => (
            <View key={`${item.id}-${item.size}`} style={[styles.itemRow, index > 0 && styles.itemDivider]}>
              <View style={styles.itemThumb}>
                {item.image ? <Image source={{ uri: item.image }} style={styles.itemPhoto} resizeMode="cover" /> : <Ionicons name="shirt-outline" size={21} color="#FF2E7E" />}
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
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>₹{displaySubtotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</Text>
          </View>
          {!appliedCoupon && cartItems.length > 0 && <>
            <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded:showOffers}}
              style={{minHeight:44,justifyContent:"center"}} disabled={loading || couponLoading}
              onPress={() => {Keyboard.dismiss(); setShowOffers(open => !open);}}>
              <Text style={styles.couponButtonText}>{showOffers ? "HIDE OFFERS" : "VIEW ALL OFFERS"}</Text>
            </TouchableOpacity>
            {showOffers && <AvailableOffers key={cartKey + auth.currentUser?.uid}
              items={cartItems} cartKey={cartKey} disabled={loading || couponLoading}
              apply={code => { if (!isSubmitting.current) void quoteCoupon(code, cartKey); }} />}
          </>}
          {!!appliedCoupon && !couponStale && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>COUPON {appliedCoupon.code}</Text>
              <Text style={[styles.summaryValue, styles.freeValue]}>
                −₹{discountAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
              </Text>
            </View>
          )}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Delivery</Text>
            <Text style={[styles.summaryValue, displayDelivery === 0 && styles.freeValue]}>
              {displayDelivery === null ? "…" : displayDelivery === 0 ? "FREE" : `₹${displayDelivery.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
            </Text>
          </View>
          <View style={styles.deliveryEstimateRow}>
            <Text numberOfLines={1} style={styles.summaryLabel}>Estimated delivery</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.summaryValue, styles.deliveryEstimateValue]}>{deliveryByLabel()}</Text>
          </View>
          <View style={styles.totalRow}>
            <View>
              <Text style={styles.totalLabel}>Total</Text>
            </View>
            <Text style={styles.totalAmount}>₹{totalAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</Text>
          </View>
        </View>

        <Text numberOfLines={1} style={styles.sectionTitle}>Coupon</Text>
        <View style={styles.couponCard}>
          <View style={styles.couponRow}>
            <TextInput
              accessibilityLabel="Coupon code"
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!couponLoading && !appliedCoupon}
              placeholder="Coupon code"
              placeholderTextColor="#9AA1B5"
              returnKeyType="done"
              onSubmitEditing={applyCoupon}
              value={couponInput}
              onChangeText={(value) => { setCouponInput(value); setCouponError(""); }}
              style={styles.couponInput}
            />
            {appliedCoupon ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Remove coupon"
                style={styles.couponButton}
                disabled={couponLoading}
                onPress={removeCoupon}
              >
                <Text numberOfLines={1} style={styles.couponButtonText}>REMOVE</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Apply coupon"
                accessibilityState={{ disabled: couponLoading, busy: couponLoading }}
                style={[styles.couponButton, couponLoading && styles.buttonDisabled]}
                disabled={couponLoading}
                onPress={applyCoupon}
              >
                {couponLoading
                  ? <ActivityIndicator color="#C81E5B" />
                  : <Text numberOfLines={1} style={styles.couponButtonText}>APPLY</Text>}
              </TouchableOpacity>
            )}
          </View>
          {!!appliedCoupon && !couponStale && (
            <Text style={styles.couponApplied}>
              {appliedCoupon.code} applied — you save ₹{discountAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </Text>
          )}
          {couponStale && !couponError && (
            <Text style={styles.mutedText}>Checking your coupon for the updated cart…</Text>
          )}
          {!!couponError && <Text style={styles.couponError}>{couponError}</Text>}
        </View>

        <Text numberOfLines={1} style={styles.sectionTitle}>Payment Method</Text>
        <View style={styles.paymentList}>
          {!availability ? (
            <View style={styles.loadingAddress}>
              <ActivityIndicator color="#FF2E7E" />
              <Text style={styles.mutedText}>Loading payment options…</Text>
            </View>
          ) : !availability.anyEnabled ? (
            <View style={styles.noAddressCard}>
              <View style={styles.noAddressIcon}><Ionicons name="alert-circle-outline" size={22} color="#FF2E7E" /></View>
              <View style={styles.noAddressCopy}>
                <Text style={styles.noAddressTitle}>NO PAYMENT METHOD AVAILABLE</Text>
                <Text style={styles.mutedText}>{availability.onlineSettingEnabled && !razorpayKey ? "Online payment is not available in this app build yet, and Cash on delivery is turned off." : "Payments are turned off right now. Please contact the store."}</Text>
              </View>
            </View>
          ) : (
            <>
              {availability.codEnabled && (
                <PaymentOption
                  title="Cash on delivery"
                  subtitle="Pay when your order arrives"
                  icon="cash-outline"
                  selected={selectedMethod === "COD"}
                  onPress={() => setPaymentMethod("COD")}
                  disabled={loading}
                />
              )}
              {availability.onlineSettingEnabled && (
                <PaymentOption
                  title="Pay online"
                  subtitle={razorpayKey ? "UPI, card or net banking" : "Not available in this app build yet"}
                  icon="card-outline"
                  selected={selectedMethod === "ONLINE"}
                  onPress={() => setPaymentMethod("ONLINE")}
                  disabled={loading || !razorpayKey}
                />
              )}
            </>
          )}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={selectedMethod === "COD" ? "Place order, cash on delivery" : "Pay now online"}
          accessibilityState={{ disabled: loading || !cartItems.length || !availability?.anyEnabled, busy: loading }}
          style={[styles.placeOrderButton, (loading || !cartItems.length || !availability?.anyEnabled) && styles.buttonDisabled]}
          disabled={loading || !cartItems.length || !availability?.anyEnabled}
          onPress={handlePayment}
          activeOpacity={0.85}
        >
          <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.placeOrderInner}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : (
              <>
                <Text numberOfLines={1} style={styles.placeOrderText}>{selectedMethod === "COD" ? "Place Order" : "Pay Now"} · ₹{totalAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
        {!selectedAddress && !loadingAddresses && (
          <Text style={styles.addressRequiredText}>Add a delivery address to place your order.</Text>
        )}
        <View style={styles.securityNote}><Ionicons name="shield-checkmark-outline" size={15} color="#5B6478" /><Text style={styles.securityNoteText}>Secure checkout</Text></View>
      </FormScroll>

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
                <Text numberOfLines={1} style={styles.eyebrow}>DELIVERY DETAILS</Text>
                <Text numberOfLines={1} style={styles.modalTitle}>{editingAddressId ? "EDIT ADDRESS" : "ADD ADDRESS"}</Text>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={editingAddressId ? "Close edit address" : "Close add address"} style={styles.closeButton} onPress={() => setAddressModalVisible(false)}>
                <Ionicons name="close" size={21} color={colors.black} />
              </TouchableOpacity>
            </View>
            <FormScroll keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>SAVE ADDRESS AS</Text>
              <View style={styles.addressTypeRow}>
                {(["HOME", "OFFICE"] as AddressType[]).map((type) => (
                  <TouchableOpacity
                    key={type}
                    accessibilityRole="radio"
                    accessibilityLabel={`Save address as ${type.toLowerCase()}`}
                    accessibilityState={{ selected: addressDraft.type === type }}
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
            </FormScroll>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={editingAddressId ? "Save edited address" : "Save and use this address"}
              accessibilityState={{ disabled: savingAddress, busy: savingAddress }}
              style={[styles.saveAddressButton, savingAddress && styles.buttonDisabled]}
              onPress={handleSaveAddress}
              disabled={savingAddress}
            >
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveAddressInner}>
                {savingAddress ? <ActivityIndicator color="#FFFFFF" /> : <Text numberOfLines={1} style={styles.saveAddressText}>{editingAddressId ? "SAVE ADDRESS" : "SAVE AND USE THIS ADDRESS"}</Text>}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardFrame>
    </SafeAreaView>
    </GradientBackground>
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
      accessibilityLabel={`${title}. ${subtitle}${selected ? ", selected" : ""}`}
      accessibilityState={{ selected, disabled }}
      style={[styles.paymentOption, selected && styles.paymentOptionSelected, disabled && styles.paymentOptionDisabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <View style={styles.paymentIcon}><Ionicons name={icon} size={20} color="#C81E5B" /></View>
      <View style={styles.paymentCopy}>
        <Text numberOfLines={1} style={styles.paymentTitle}>{title}</Text>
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
        accessibilityLabel={label.toLowerCase()}
        style={styles.textInput}
        placeholderTextColor="#9CA3AF"
        autoCorrect={false}
      />
    </View>
  );
}

const colors = {
  black: "#0B1226",
  gray: "#5B6478",
  light: "#FFF1E6",
  line: "#F3E4EC",
  purple: "#FF2E7E",
};


const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 42 },
  header: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20},
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", elevation: 1, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8 },
  wordmark: { color: colors.black, fontSize: 15, fontWeight: "900", letterSpacing: 0.4 },
  headerSpacer: { width: 44 },
  eyebrow: { color: "#B04A6B", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 5, lineHeight: 14, },
  pageTitle: { color: colors.black, fontSize: 32, lineHeight: 37, fontWeight: "900", letterSpacing: -1, marginBottom: 18 },
  pendingCard: { borderRadius: 18, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, backgroundColor: "#FFF7E8", padding: 16, marginBottom: 20, gap: 8 },
  pendingHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  pendingTitle: { color: colors.black, fontSize: 15, fontWeight: "800" },
  pendingText: { color: "#5B6478", fontSize: 13, lineHeight: 19 },
  pendingActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pendingButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 999, backgroundColor: "#FFFFFF" },
  pendingButtonText: { color: "#C81E5B", fontSize: 13, fontWeight: "800" },
  logoWrap: { alignItems: "center" },
  logoSub: { color: colors.black, fontSize: 8, fontWeight: "800", letterSpacing: 3.5, marginTop: -2, lineHeight: 11, },
  progressRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 22, paddingHorizontal: 0},
  progressCol: { alignItems: "center", gap: 6, width: 64 },
  progressStepActive: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  progressStep: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.8)", borderWidth: 1, borderColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" },
  progressLine: { height: 3, flex: 1, borderRadius: 2, backgroundColor: "#F3B8CF", marginHorizontal: 4, marginTop: 18 },
  progressLineActive: { backgroundColor: "#FF2E7E" },
  progressLabelActive: { color: colors.black, fontSize: 11, fontWeight: "900" },
  progressLabel: { color: colors.gray, fontSize: 11, fontWeight: "700" },
  sectionHeadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 12, },
  sectionTitle: { color: colors.black, fontSize: 17, fontWeight: "900", marginBottom: 0, lineHeight: 21, },
  addAddressTouch: { minHeight: 44, justifyContent: "center", paddingHorizontal: 6 },
  addAddressText: { color: "#C81E5B", fontSize: 11, fontWeight: "900", letterSpacing: 0.6 },
  loadingAddress: { backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, minHeight: 92, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 24, padding: 16 },
  mutedText: { color: colors.gray, fontSize: 13, lineHeight: 19 },
  addressList: { gap: 10, marginBottom: 24 },
  addressCard: { backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.85)", padding: 16, flexDirection: "row", alignItems: "flex-start" },
  addressCardSelected: { borderColor: "#FF2E7E", backgroundColor: "#FFF7FA" },
  addressRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: "#C9CEDA", alignItems: "center", justifyContent: "center", marginRight: 11, marginTop: 1 },
  addressRadioSelected: { borderColor: "#FF2E7E" },
  addressRadioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#FF2E7E" },
  addressCopy: { flex: 1 },
  addressNameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 5, flexWrap: "wrap" },
  addressName: { color: colors.black, fontSize: 15, fontWeight: "800" },
  addressTypeChip: { backgroundColor: "#FFF1E6", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  addressType: { color: "#9A4A00", fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },
  addressLine: { color: "#3D465E", fontSize: 13, lineHeight: 19 },
  addressPhone: { color: colors.black, fontSize: 13, fontWeight: "600", marginTop: 5 },
  addressCardActions: { alignItems: "flex-end", gap: 8, marginLeft: 8 },
  editAddressButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "#FFE3EE" },
  editAddressText: { color: "#C81E5B", fontSize: 10, fontWeight: "900", letterSpacing: 0.6 },
  noAddressCard: { backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, minHeight: 92, padding: 16, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  noAddressIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center" },
  noAddressCopy: { flex: 1 },
  noAddressTitle: { color: colors.black, fontSize: 11, fontWeight: "900", letterSpacing: 0.5, marginBottom: 4 },
  addAddressButton: { borderRadius: 999, overflow: "hidden" },
  addAddressButtonInner: { minHeight: 44, minWidth: 64, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, borderRadius: 999 },
  addAddressButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 0.5 },
  itemCount: { color: "#9A4A00", backgroundColor: "#FFF1E6", borderRadius: 999, overflow: "hidden", paddingHorizontal: 10, paddingVertical: 5, fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  summaryCard: { backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, paddingHorizontal: 16, paddingTop: 4, marginBottom: 24 },
  emptyItems: { alignItems: "center", gap: 6, paddingVertical: 24 },
  emptyItemsTitle: { color: colors.black, fontSize: 15, fontWeight: "800" },
  itemRow: { minHeight: 70, flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  itemDivider: { borderTopWidth: 1, borderTopColor: "#F3E4EC" },
  itemThumb: { width: 56, height: 56, borderRadius: 16, backgroundColor: "#FFF1E6", alignItems: "center", justifyContent: "center", marginRight: 12, overflow: "hidden" },
  itemPhoto: { width: "100%", height: "100%" },
  itemInfo: { flex: 1 },
  itemName: { color: colors.black, fontSize: 14, fontWeight: "700" },
  itemMeta: { color: colors.gray, fontSize: 10, fontWeight: "700", letterSpacing: 0.4, marginTop: 5 },
  itemPrice: { color: colors.black, fontSize: 14, fontWeight: "800" },
  itemPriceGroup: { alignItems: "flex-end", marginLeft: 8 },
  itemOriginalPrice: { color: colors.gray, fontSize: 11, textDecorationLine: "line-through", marginTop: 2 },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 12 },
  summaryLabel: { color: colors.gray, fontSize: 12, fontWeight: "800", letterSpacing: 0.8, flexShrink: 1 },
  summaryValue: { color: colors.black, fontSize: 14, fontWeight: "800", flexShrink: 1, textAlign: "right" },
  deliveryEstimateRow: { paddingTop: 12, gap: 4 },
  deliveryEstimateValue: { textAlign: "left" },
  freeValue: { color: "#15803D" },
  totalRow: { minHeight: 68, borderTopWidth: 1, borderTopColor: "#F3E4EC", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  totalLabel: { color: colors.black, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  totalAmount: { color: colors.black, fontSize: 20, fontWeight: "900" },
  couponCard: { backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, padding: 16, marginBottom: 24, gap: 10 },
  couponRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  couponInput: { flex: 1, minHeight: 52, borderRadius: 999, borderWidth: 1, borderColor: "#E7D9E4", paddingHorizontal: 18, color: colors.black, fontSize: 14, fontWeight: "700", letterSpacing: 0.6, backgroundColor: "rgba(255,255,255,0.85)" },
  couponButton: { minHeight: 52, minWidth: 96, alignItems: "center", justifyContent: "center", borderRadius: 999, paddingHorizontal: 16, backgroundColor: "#FFE3EE" },
  couponButtonText: { color: "#C81E5B", fontSize: 12, fontWeight: "900", letterSpacing: 0.7 },
  couponApplied: { color: "#15803D", fontSize: 13, fontWeight: "700" },
  couponError: { color: "#C81E5B", fontSize: 13, fontWeight: "600" },
  paymentList: { marginTop: 0, marginBottom: 16, gap: 10 },
  paymentOption: { backgroundColor: "#FFFCFA", borderWidth: 1, borderColor: "rgba(255,255,255,0.85)", borderRadius: 24, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, minHeight: 68, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.85)", flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, gap: 12 },
  paymentOptionSelected: { borderColor: "#FF2E7E", backgroundColor: "#FFF7FA" },
  paymentOptionDisabled: { opacity: 0.55 },
  paymentIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center" },
  paymentCopy: { flex: 1 },
  paymentTitle: { color: colors.black, fontSize: 14, fontWeight: "700" },
  paymentSubtitle: { color: colors.gray, fontSize: 12, marginTop: 3 },
  paymentRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: "#C9CEDA", alignItems: "center", justifyContent: "center" },
  paymentRadioSelected: { borderColor: "#FF2E7E" },
  paymentRadioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#FF2E7E" },
  placeOrderButton: { borderRadius: 999, overflow: "hidden", marginTop: 8 },
  placeOrderInner: { minHeight: 56, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 24 },
  buttonDisabled: { opacity: 0.55 },
  placeOrderText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900" },
  addressRequiredText: { color: "#C81E5B", fontSize: 12, fontWeight: "600", textAlign: "center", marginTop: 10 },
  securityNote: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 16 },
  securityNoteText: { color: colors.gray, fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(11,18,38,0.45)" },
  addressModal: { maxHeight: "92%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
  modalHandle: { width: 42, height: 4, backgroundColor: "#E7D9E4", borderRadius: 2, alignSelf: "center", marginBottom: 15 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 17 },
  modalTitle: { color: colors.black, fontSize: 22, fontWeight: "900", letterSpacing: -0.5 },
  closeButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFF1E6", alignItems: "center", justifyContent: "center" },
  inputLabel: { color: colors.black, fontSize: 10, fontWeight: "900", letterSpacing: 0.8, marginBottom: 7 },
  addressTypeRow: { flexDirection: "row", gap: 9, marginBottom: 16 },
  addressTypeButton: { minWidth: 96, minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: "#E7D9E4", borderRadius: 999, alignItems: "center", paddingHorizontal: 16, backgroundColor: "#FFF7FA" },
  addressTypeButtonActive: { backgroundColor: colors.black, borderColor: colors.black },
  addressTypeButtonText: { color: colors.black, fontSize: 11, fontWeight: "800", letterSpacing: 0.7 },
  addressTypeButtonTextActive: { color: "#FFFFFF" },
  inputGroup: { marginBottom: 13 },
  textInput: { minHeight: 50, borderWidth: 1, borderColor: "#E7D9E4", borderRadius: 14, paddingHorizontal: 14, color: colors.black, fontSize: 14, backgroundColor: "#FFF7FA" },
  cityRow: { flexDirection: "row", gap: 10 },
  cityInput: { flex: 1 },
  saveAddressButton: { borderRadius: 999, overflow: "hidden", marginTop: 8 },
  saveAddressInner: { minHeight: 54, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  saveAddressText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", letterSpacing: 0.7 },
});

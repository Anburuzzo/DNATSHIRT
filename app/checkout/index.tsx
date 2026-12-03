
import React, {
  useContext,
  useState,
  useRef,
} from "react";

import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { router } from "expo-router";
import RazorpayCheckout from "react-native-razorpay";

import { placeOrderWithStock } from "../../src/services/orderService";
import { CartContext } from "../../src/context/CartContext";

export default function Checkout() {
  const { cartItems, clearCart } = useContext(CartContext);

  const [paymentMethod, setPaymentMethod] = useState<
    "COD" | "ONLINE"
  >("COD");

  const [loading, setLoading] = useState(false);

  // Prevent duplicate submissions
  const isSubmitting = useRef(false);

  const totalAmount = cartItems.reduce(
    (total: number, item: any) =>
      total + Number(item.price) * item.quantity,
    0
  );

  // =====================================
  // CREATE ORDER DATA
  // =====================================

  const createOrderData = (
    method: "COD" | "ONLINE",
    paymentDetails?: {
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
    }
  ) => {
    return {
      items: cartItems.map((item: any) => ({
        id: item.id,
        name: item.name,
        price: Number(item.price),
        quantity: item.quantity,
        image: item.image || "",
        size: item.size,
      })),

      total: totalAmount,

      status: "Placed",

      paymentMethod: method,

      paymentStatus:
        method === "COD" ? "Pending" : "Paid",

      ...(paymentDetails || {}),

      createdAt: new Date().toISOString(),
    };
  };

  // =====================================
  // COD ORDER
  // =====================================

  const handlePlaceCODOrder = async () => {
    if (cartItems.length === 0) {
      Alert.alert("Cart Empty", "Your cart is empty.");
      return;
    }

    if (isSubmitting.current) return;

    isSubmitting.current = true;
    setLoading(true);

    try {
      const orderData = createOrderData("COD");

      // Create order + validate and deduct size-wise stock
      // This function must perform both operations in one Firestore transaction.
      await placeOrderWithStock(orderData);

      clearCart();

      Alert.alert(
        "Order Placed 🎉",
        "Your Cash on Delivery order has been placed successfully.",
        [
          {
            text: "View Orders",
            onPress: () =>
              router.replace("/(tabs)/orders"),
          },
        ]
      );
    } catch (error: any) {
      console.log("COD ORDER ERROR:", error);

      Alert.alert(
        "Error",
        error?.message ||
          "Unable to place order. Please try again."
      );
    } finally {
      isSubmitting.current = false;
      setLoading(false);
    }
  };

  // =====================================
  // ONLINE PAYMENT
  // =====================================

  const handleOnlinePayment = async () => {
    if (cartItems.length === 0) {
      Alert.alert("Cart Empty", "Your cart is empty.");
      return;
    }

    if (isSubmitting.current) return;

    isSubmitting.current = true;
    setLoading(true);

    try {
      // 1. Create Razorpay order

      const response = await fetch(
        "https://dnatshirt-payment-backend.vercel.app/api/create-order",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            amount: totalAmount,
            receipt: `dnatshirt_${Date.now()}`,
          }),
        }
      );

      const data = await response.json();

      console.log("CREATE ORDER RESPONSE:", data);

      if (
        !response.ok ||
        !data.success ||
        !data.order?.id
      ) {
        throw new Error(
          data?.message ||
            "Unable to create payment order."
        );
      }

      // 2. Get Razorpay key

      const razorpayKey =
        process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;

      if (!razorpayKey) {
        throw new Error(
          "Razorpay Key ID is missing. Please check your .env file."
        );
      }

      // 3. Open Razorpay checkout

      const options = {
        key: razorpayKey,

        amount: data.order.amount,

        currency: data.order.currency || "INR",

        name: "DNATSHIRT",

        description: "DNATSHIRT Order Payment",

        order_id: data.order.id,

        prefill: {
          name: "",
          email: "",
          contact: "",
        },

        theme: {
          color: "#111827",
        },
      };

      console.log("OPENING RAZORPAY CHECKOUT");

      const paymentData =
        await RazorpayCheckout.open(options);

      console.log(
        "RAZORPAY PAYMENT RESPONSE:",
        paymentData
      );

      // 4. Verify payment

      const verifyResponse = await fetch(
        "https://dnatshirt-payment-backend.vercel.app/api/verify-payment",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            razorpay_order_id:
              paymentData.razorpay_order_id,

            razorpay_payment_id:
              paymentData.razorpay_payment_id,

            razorpay_signature:
              paymentData.razorpay_signature,
          }),
        }
      );

      const verifyData = await verifyResponse.json();

      console.log(
        "VERIFY PAYMENT RESPONSE:",
        verifyData
      );

      if (
        !verifyResponse.ok ||
        !verifyData.success ||
        !verifyData.verified
      ) {
        throw new Error(
          verifyData?.message ||
            "Payment verification failed."
        );
      }

      // 5. Create ONE order and deduct size-wise stock

      const orderData = createOrderData("ONLINE", {
        razorpayOrderId:
          paymentData.razorpay_order_id,

        razorpayPaymentId:
          paymentData.razorpay_payment_id,
      });

      await placeOrderWithStock(orderData);

      // 6. Clear cart only after successful order creation

      clearCart();

      // 7. Success

      Alert.alert(
        "Payment Successful 🎉",
        "Your payment has been verified and your order has been placed successfully.",
        [
          {
            text: "View Orders",
            onPress: () =>
              router.replace("/(tabs)/orders"),
          },
        ]
      );
    } catch (error: any) {
      console.log("RAZORPAY ERROR:", error);

      if (
        error?.code === 0 ||
        error?.code === "0"
      ) {
        Alert.alert(
          "Payment Cancelled",
          "You cancelled the payment."
        );
      } else {
        Alert.alert(
          "Payment Failed",
          error?.message ||
            "Something went wrong while processing the payment."
        );
      }
    } finally {
      isSubmitting.current = false;
      setLoading(false);
    }
  };

  // =====================================
  // PAYMENT HANDLER
  // =====================================

  const handlePayment = () => {
    if (isSubmitting.current || loading) return;

    if (paymentMethod === "COD") {
      handlePlaceCODOrder();
    } else {
      handleOnlinePayment();
    }
  };

  // =====================================
  // UI
  // =====================================

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER */}

      <Text style={styles.title}>
        Checkout 💳
      </Text>

      {/* DELIVERY ADDRESS */}

      <View style={styles.section}>
        <Text style={styles.label}>
          Delivery Address
        </Text>

        <Text style={styles.value}>
          Dubai, UAE
        </Text>

        <TouchableOpacity
          style={styles.changeButton}
          onPress={() =>
            Alert.alert(
              "Coming Soon",
              "Address management will be added soon."
            )
          }
        >
          <Text style={styles.changeText}>
            Change Address
          </Text>
        </TouchableOpacity>
      </View>

      {/* ORDER SUMMARY */}

      <View style={styles.section}>
        <Text style={styles.label}>
          Order Summary
        </Text>

        <Text style={styles.value}>
          Products: {cartItems.length}
        </Text>

        <Text style={styles.value}>
          Total Quantity:{" "}
          {cartItems.reduce(
            (total: number, item: any) =>
              total + item.quantity,
            0
          )}
        </Text>

        <View style={styles.divider} />

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>
            Total Amount
          </Text>

          <Text style={styles.totalPrice}>
            ₹{totalAmount}
          </Text>
        </View>
      </View>

      {/* PAYMENT METHOD */}

      <View style={styles.section}>
        <Text style={styles.label}>
          Payment Method
        </Text>

        {/* COD */}

        <TouchableOpacity
          style={[
            styles.paymentOption,
            paymentMethod === "COD" &&
              styles.paymentOptionActive,
          ]}
          onPress={() => setPaymentMethod("COD")}
          disabled={loading}
        >
          <View style={styles.radio}>
            {paymentMethod === "COD" && (
              <View style={styles.radioInner} />
            )}
          </View>

          <View>
            <Text style={styles.paymentTitle}>
              Cash on Delivery
            </Text>

            <Text style={styles.paymentSubtitle}>
              Pay when your order arrives
            </Text>
          </View>
        </TouchableOpacity>

        {/* ONLINE */}

        <TouchableOpacity
          style={[
            styles.paymentOption,
            paymentMethod === "ONLINE" &&
              styles.paymentOptionActive,
          ]}
          onPress={() => setPaymentMethod("ONLINE")}
          disabled={loading}
        >
          <View style={styles.radio}>
            {paymentMethod === "ONLINE" && (
              <View style={styles.radioInner} />
            )}
          </View>

          <View>
            <Text style={styles.paymentTitle}>
              Online Payment
            </Text>

            <Text style={styles.paymentSubtitle}>
              UPI / Card / Net Banking
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* PLACE ORDER / PAY */}

      <TouchableOpacity
        style={[
          styles.button,
          loading && styles.buttonDisabled,
        ]}
        disabled={loading}
        onPress={handlePayment}
      >
        <Text style={styles.buttonText}>
          {loading
            ? "Processing..."
            : paymentMethod === "COD"
              ? "Place Order"
              : "Pay Now"}
        </Text>
      </TouchableOpacity>

      {/* SECURITY */}

      <Text style={styles.secureText}>
        🔒 Your order information is secure
      </Text>
    </ScrollView>
  );
}

// =====================================
// STYLES
// =====================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },

  content: {
    padding: 20,
    paddingBottom: 40,
  },

  title: {
    fontSize: 30,
    fontWeight: "bold",
    marginBottom: 25,
    color: "#111827",
  },

  section: {
    backgroundColor: "#F3F4F6",
    padding: 16,
    borderRadius: 14,
    marginBottom: 18,
  },

  label: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 12,
    color: "#111827",
  },

  value: {
    fontSize: 16,
    color: "#4B5563",
    marginBottom: 6,
  },

  changeButton: {
    marginTop: 8,
  },

  changeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2563EB",
  },

  divider: {
    height: 1,
    backgroundColor: "#D1D5DB",
    marginVertical: 14,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  totalLabel: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
  },

  totalPrice: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
  },

  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
  },

  paymentOptionActive: {
    borderColor: "#111827",
    borderWidth: 2,
  },

  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: "#111827",
  },

  paymentTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
  },

  paymentSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 3,
  },

  button: {
    backgroundColor: "#111827",
    padding: 18,
    borderRadius: 14,
    marginTop: 5,
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  buttonText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 18,
    fontWeight: "bold",
  },

  secureText: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 13,
    marginTop: 15,
  },
});

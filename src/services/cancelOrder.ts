import { auth } from "../config/firebase";

export type CancelOrderResult = {
  orderId: string;
  status: string;
  paymentStatus: string;
  refundReference?: string | null;
};

// Cancels the signed-in customer's online paid order (before packing) via
// the payment backend, which restores stock and starts a full Razorpay
// refund. Safe to call again if the refund is still pending: the backend
// resumes the refund step without refunding twice.
export async function cancelOnlineOrder(orderId: string): Promise<CancelOrderResult> {
  const user = auth.currentUser;
  if (!user) throw new Error("Please login to cancel this order.");
  const token = await user.getIdToken(true);
  const response = await fetch(
    "https://dnatshirt-payment-backend.vercel.app/api/cancel-order",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ orderId }),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success !== true) {
    throw new Error(
      result?.message || "Order could not be cancelled. Try again or contact store support.",
    );
  }
  return result as CancelOrderResult;
}

import { Linking } from "react-native";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "../config/firebase";

export type AdminRequest = {
  uid: string;
  email: string;
  emailVerified: boolean;
  status: "pending";
  createdAt: string | null;
};

export type AdminRequestStatus = "pending" | "approving" | "approved" | "rejected";

async function callAdminAccess<T>(body: Record<string, string>): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in before requesting admin access.");
  const token = await user.getIdToken();
  const response = await fetch("https://dnatshirt-payment-backend.vercel.app/api/admin-access", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Admin access is temporarily unavailable. Try again from your Profile.");
  }
  return result as T;
}

export async function requestAdminAccess() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in before requesting admin access.");
  await user.reload();
  const result = await callAdminAccess<{ status: AdminRequestStatus }>({ action: "request" });
  const verificationEmailNeeded = !user.emailVerified && ["pending", "approving"].includes(result.status);
  let verificationEmailSent = false;
  if (verificationEmailNeeded) {
    try {
      await sendEmailVerification(user);
      verificationEmailSent = true;
    } catch {
      // The saved request can still be reviewed after the user verifies their email.
    }
  }
  return { ...result, verificationEmailNeeded, verificationEmailSent };
}

export async function getPendingAdminRequests() {
  const result = await callAdminAccess<{ requests: AdminRequest[] }>({ action: "list" });
  return result.requests;
}

export function reviewAdminRequest(uid: string, decision: "approve" | "reject") {
  return callAdminAccess<{ status: string }>({ action: "review", uid, decision });
}

export function openAdminApplication() {
  return Linking.openURL("https://dnatshirt-admin.web.app/admin-application/");
}
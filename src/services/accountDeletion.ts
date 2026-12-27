import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
} from "firebase/auth";
import { auth } from "../config/firebase";
import { hasPasswordProvider } from "./authService";

// Deletes the signed-in customer's account via the payment backend, which
// removes personal data, anonymises order records kept for tax/legal reasons,
// and deletes the Firebase Auth user. Password accounts re-authenticate first
// so the backend sees a fresh auth_time.
export async function deleteMyAccount(password?: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Please login to delete your account.");
  if (hasPasswordProvider()) {
    if (!user.email || !password) {
      throw new Error("Enter your current password to confirm deletion.");
    }
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email, password),
    );
  }
  const token = await user.getIdToken(true);
  const response = await fetch(
    "https://dnatshirt-payment-backend.vercel.app/api/delete-account",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ confirm: "DELETE" }),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success !== true) {
    throw new Error(
      result?.message || "Account could not be deleted. Try again or contact store support.",
    );
  }
  await signOut(auth).catch(() => undefined);
}

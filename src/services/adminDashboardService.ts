import { Linking } from "react-native";
import type { User } from "firebase/auth";
import { auth } from "../config/firebase";

export async function openAdminDashboard(user: User | null = auth.currentUser) {
  if (!user) throw new Error("Sign in before opening the admin dashboard.");
  const response = await fetch("https://dnatshirt-payment-backend.vercel.app/api/admin-browser", {
    method: "POST",
    headers: { Authorization: `Bearer ${await user.getIdToken(true)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "issue" }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || typeof result?.code !== "string" || result.uid !== user.uid || auth.currentUser?.uid !== user.uid) {
    throw new Error(result?.message || "Try opening Admin Dashboard again from Profile.");
  }
  await Linking.openURL(`https://dnatshirt-admin.web.app/app-sign-in/#uid=${encodeURIComponent(user.uid)}&code=${encodeURIComponent(result.code)}`);
}

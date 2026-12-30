import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { router } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../config/firebase";

export function StaffChatLink({ uid }: { uid: string }) {
  const [allowed, set] = useState(false);
  useEffect(() => onSnapshot(doc(db, "staffAccess", uid), { includeMetadataChanges: true }, snap => {
    const seat = snap.data();
    set(!snap.metadata.fromCache && seat?.enabled === true &&
      (seat.permissions == null ? ["manager","support"].includes(seat.role) :
        seat.permissions.support === true || seat.permissions.manager === true));
  }, () => set(false)), [uid]);
  return allowed ? <Pressable accessibilityRole="button" onPress={() => router.push("/seller-inbox")}
    style={{ backgroundColor: "#10192F", borderRadius: 14, padding: 16 }}>
    <Text style={{ color: "white", fontWeight: "800" }}>Seller conversations →</Text>
  </Pressable> : null;
}

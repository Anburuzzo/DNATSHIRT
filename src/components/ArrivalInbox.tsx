import { useContext, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { router } from "expo-router";
import { db } from "../config/firebase";
import { AuthContext } from "../context/AuthContext";

type Arrival = { id: string; title: string; name: string };

export function ArrivalInbox() {
  const { user } = useContext(AuthContext);
  return user ? <Inbox key={user.uid} uid={user.uid} /> : null;
}

function Inbox({ uid }: { uid: string }) {
  const [items, setItems] = useState<Arrival[]>([]);
  const [error, fail] = useState(false);
  useEffect(() => onSnapshot(query(collection(db, "users", uid, "arrivalInbox"),
    orderBy("createdAt", "desc"), limit(20)), snap => {
    setItems(snap.docs.filter(d => /^[A-Za-z0-9_-]{1,128}$/.test(d.id)).map(d => ({
      id: d.id, title: String(d.get("storeName")), name: String(d.get("productName")),
    })));
  }, () => fail(true)), [uid]);
  return <View style={{ marginVertical: 12, gap: 8 }}>
    <Pressable onPress={() => router.push("/following")} style={{ paddingVertical: 10 }}>
      <Text style={{ color: "#B02A52", fontWeight: "800" }}>New arrivals · Manage followed stores →</Text>
    </Pressable>
    {error ? <Text>Could not load new arrivals.</Text> : !items.length && <Text>No new arrivals yet.</Text>}
    {items.map(item => <Pressable key={item.id} accessibilityRole="button"
      style={{ backgroundColor: "white", borderRadius: 16, padding: 16 }}
      onPress={() => router.push({ pathname: "/product/[id]", params: { id: item.id } })}>
      <Text style={{ fontWeight: "800", color: "#0B1226" }}>{item.title}</Text>
      <Text style={{ marginTop: 5 }}>{item.name} →</Text>
    </Pressable>)}
  </View>;
}

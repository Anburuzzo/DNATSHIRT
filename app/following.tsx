import { useContext, useEffect, useState } from "react";
import { Alert, FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { collection, deleteDoc, doc, onSnapshot } from "firebase/firestore";
import { AuthContext } from "../src/context/AuthContext";
import { db } from "../src/config/firebase";
import { Logo, useDirectory } from "../src/components/StoreDirectory";
import { OrderAlerts } from "../src/components/OrderAlerts";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function Following() {
  const { user } = useContext(AuthContext);
  return user ? <FollowingList key={user.uid} uid={user.uid} /> : null;
}

function FollowingList({ uid }: { uid: string }) {
  const [ids, setIds] = useState<string[]>();
  const [error, setError] = useState(false);
  const { profiles, failed, pending } = useDirectory([]);
  useEffect(() => onSnapshot(collection(db, "users", uid, "followedStores"), snap => {
    setIds(snap.docs.map(d => d.id));
  }, () => setError(true)), [uid]);
  const stores = new Map(profiles?.map(s => [s.id, s] as const));
  function remove(id: string) {
    Alert.alert("Unfollow store?", "New arrival alerts from this store will stop.", [
      { text: "Cancel", style: "cancel" },
      { text: "Unfollow", style: "destructive", onPress: () => {
        deleteDoc(doc(db, "users", uid, "followedStores", id))
          .catch(() => Alert.alert("Could not unfollow. Try again."));
      } },
    ]);
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: "#FFF5EE", paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 0, marginBottom: 18, minHeight: 44 }}>
      <Pressable accessibilityLabel="Back" hitSlop={10} onPress={() => router.canGoBack() ? router.back() : router.replace("/profile")}>
        <Ionicons name="arrow-back" size={24} />
      </Pressable>
      <Text numberOfLines={1} style={{ flex: 1, fontSize: 22, lineHeight: 27, fontWeight: "900", color: "#0B1226" }}>My Following Stores</Text>
    </View>
    <FlatList data={ids || []} keyExtractor={id => id}
      ListHeaderComponent={<><OrderAlerts arrivals />
        <Pressable onPress={() => router.push("/notification")} style={{ paddingVertical: 18 }}>
          <Text style={{ color: "#B02A52", fontWeight: "700" }}>View new arrival alerts →</Text>
        </Pressable></>}
      ListEmptyComponent={<Text>{error ? "Could not load follows." : !ids || pending ? "Loading…" : "Follow a store to see its new products here."}</Text>}
      ListFooterComponent={<Pressable onPress={() => router.push("/shops")} style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18 }}>
        <Text style={{ textAlign: "center", fontWeight: "800" }}>Browse stores →</Text>
      </Pressable>}
      renderItem={({ item }) => {
        const shop = stores.get(item);
        return <View style={{ backgroundColor: "white", borderRadius: 18, marginBottom: 10, padding: 12, flexDirection: "row", alignItems: "center" }}>
          <Pressable disabled={!shop} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}
            onPress={() => router.push({ pathname: "/shops", params: { seller: item } })}>
            {shop && <Logo shop={shop} />}
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 15, lineHeight: 19, fontWeight: "800", color: "#0B1226" }}>{shop?.name || (failed ? "Could not load store" : pending ? "Loading…" : "Unavailable store")}</Text>
          </Pressable>
          <Pressable onPress={() => remove(item)} style={{ padding: 10, minHeight: 44, justifyContent: "center" }}><Text numberOfLines={1} style={{ color: "#B02A52", fontSize: 14, lineHeight: 18, fontWeight: "800" }}>Unfollow</Text></Pressable>
        </View>;
      }} />
  </SafeAreaView>;
}

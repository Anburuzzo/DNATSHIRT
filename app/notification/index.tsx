import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { auth } from "../../src/config/firebase";
import { getOrdersForUser } from "../../src/services/orderService";

const dateLabel = (value: any) => {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
};

export default function NotificationScreen() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setError("");
      const user = auth.currentUser;
      setOrders(user ? await getOrdersForUser(user.uid) : []);
    } catch (e: any) { setError(e?.message || "Updates could not be loaded."); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const updates = orders.map((order) => ({ ...order, title: `Order ${order.status || "Placed"}`, message: `Order ${order.id}${order.total != null ? ` · ₹${Number(order.total).toLocaleString("en-IN")}` : ""}` }));
  return <SafeAreaView style={styles.page} edges={["top"]}>
    <View style={styles.header}><Text style={styles.kicker}>YOUR ACCOUNT</Text><Text style={styles.title}>Updates</Text><Text style={styles.caption}>The latest on your orders.</Text></View>
    {loading ? <View style={styles.center}><ActivityIndicator color="#111" /></View> : error ? <View style={styles.center}><Text style={styles.emptyTitle}>Couldn’t load updates</Text><Text style={styles.emptyText}>{error}</Text></View> : <FlatList data={updates} keyExtractor={(item) => item.id} contentContainerStyle={updates.length ? styles.list : styles.emptyList} ListEmptyComponent={<View style={styles.center}><Text style={styles.emptyTitle}>You’re all caught up.</Text><Text style={styles.emptyText}>Order updates will appear here when you place an order.</Text></View>} renderItem={({ item }) => <View style={styles.item}><View style={styles.icon}><Text style={styles.iconText}>↗</Text></View><View style={styles.itemBody}><Text style={styles.itemTitle}>{item.title}</Text><Text style={styles.message}>{item.message}</Text><Text style={styles.date}>{dateLabel(item.createdAt)}</Text></View></View>} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({page:{flex:1,backgroundColor:"#fff"},header:{paddingHorizontal:20,paddingTop:16,paddingBottom:20,borderBottomWidth:1,borderColor:"#eee"},kicker:{fontSize:11,fontWeight:"800",letterSpacing:1.5,color:"#737373"},title:{fontSize:32,fontWeight:"900",letterSpacing:-1,color:"#111",marginTop:7},caption:{fontSize:14,color:"#737373",marginTop:5},list:{paddingHorizontal:18},emptyList:{flexGrow:1,justifyContent:"center",padding:28},item:{flexDirection:"row",paddingVertical:18,borderBottomWidth:1,borderColor:"#eee"},icon:{width:38,height:38,borderRadius:20,backgroundColor:"#f3f3f3",alignItems:"center",justifyContent:"center",marginRight:12},iconText:{fontSize:19,color:"#111"},itemBody:{flex:1},itemTitle:{fontSize:15,fontWeight:"800",color:"#111"},message:{fontSize:13,color:"#555",marginTop:5},date:{fontSize:11,color:"#888",marginTop:7},center:{flex:1,alignItems:"center",justifyContent:"center"},emptyTitle:{fontSize:19,fontWeight:"800",color:"#111",textAlign:"center"},emptyText:{fontSize:14,lineHeight:21,color:"#737373",textAlign:"center",marginTop:8}});

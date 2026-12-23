import {OrderAlerts} from "../../src/components/OrderAlerts";
import {Restock} from "../../src/components/Restock"; import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { openOrderUpdate, useOrderUpdates } from "../../src/context/OrderUpdatesContext";

export default function NotificationScreen() {
  const { items, loading, error } = useOrderUpdates();
  return (
    <SafeAreaView style={styles.page} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.kicker}>YOUR ACCOUNT</Text>
        <Text style={styles.title}>Updates</Text>
        <Text style={styles.caption}>New orders and delivery updates.</Text>
        <OrderAlerts />
      </View>
      {loading && <ActivityIndicator color="#111" />}
      {error && <Text accessibilityRole="alert" style={styles.emptyText}>{error}</Text>}
      {!loading && <FlatList
        ListHeaderComponent={<Restock/>} data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={items.length ? styles.list : styles.emptyList}
        ListEmptyComponent={<Text style={styles.emptyTitle}>No order updates yet.</Text>}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => openOrderUpdate(item)} style={styles.item}>
            <View style={styles.icon}><Text style={styles.iconText}>↗</Text></View>
            <View style={styles.itemBody}>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.message}>Order {item.orderId}</Text>
              {!!item.time && <Text style={styles.date}>{new Date(item.time).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</Text>}
            </View>
          </Pressable>
        )}
      />}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({page:{flex:1,backgroundColor:"#fff"},header:{paddingHorizontal:20,paddingTop:16,paddingBottom:20,borderBottomWidth:1,borderColor:"#eee"},kicker:{fontSize:11,fontWeight:"800",letterSpacing:1.5,color:"#737373"},title:{fontSize:32,fontWeight:"900",letterSpacing:-1,color:"#111",marginTop:7},caption:{fontSize:14,color:"#737373",marginTop:5},list:{paddingHorizontal:18},emptyList:{flexGrow:1,justifyContent:"center",padding:28},item:{flexDirection:"row",paddingVertical:18,borderBottomWidth:1,borderColor:"#eee"},icon:{width:38,height:38,borderRadius:20,backgroundColor:"#f3f3f3",alignItems:"center",justifyContent:"center",marginRight:12},iconText:{fontSize:19,color:"#111"},itemBody:{flex:1},itemTitle:{fontSize:15,fontWeight:"800",color:"#111"},message:{fontSize:13,color:"#555",marginTop:5},date:{fontSize:11,color:"#888",marginTop:7},center:{flex:1,alignItems:"center",justifyContent:"center"},emptyTitle:{fontSize:19,fontWeight:"800",color:"#111",textAlign:"center"},emptyText:{fontSize:14,lineHeight:21,color:"#737373",textAlign:"center",marginTop:8}});

import { ArrivalInbox } from "../../src/components/ArrivalInbox";
import {OrderAlerts} from "../../src/components/OrderAlerts";
import {Restock} from "../../src/components/Restock"; import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { openOrderUpdate, useOrderUpdates } from "../../src/context/OrderUpdatesContext";
import GradientBackground from "../../src/components/GradientBackground";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function NotificationScreen() {
  const { items, loading, error } = useOrderUpdates();
  return (
    <GradientBackground>
    <SafeAreaView style={styles.page} edges={["top"]}>
      <View style={styles.header}>
        <Text numberOfLines={1} style={styles.kicker}>YOUR ACCOUNT</Text>
        <Text numberOfLines={1} style={styles.title}>Updates</Text>
        <Text style={styles.caption}>New arrivals, orders and delivery updates.</Text>
        <OrderAlerts />
      </View>
      {loading && (
        <View style={styles.stateCard}>
          <ActivityIndicator size="large" color="#FF2E7E" />
          <Text style={styles.emptyText}>Loading updates…</Text>
        </View>
      )}
      {error && (
        <View style={styles.stateCard}>
          <Ionicons name="cloud-offline-outline" size={30} color="#FF2E7E" />
          <Text accessibilityRole="alert" style={styles.emptyText}>{error}</Text>
        </View>
      )}
      {!loading && <FlatList
        ListHeaderComponent={<><ArrivalInbox /><Restock/></>} data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={items.length ? styles.list : styles.emptyList}
        ListEmptyComponent={
          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}><Ionicons name="notifications-outline" size={27} color="#FF2E7E" /></View>
            <Text numberOfLines={1} style={styles.emptyTitle}>No order updates yet.</Text>
            <Text style={styles.emptyText}>Order and delivery updates will show up here.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={() => openOrderUpdate(item)} style={styles.item}>
            <View style={styles.icon}><Ionicons name="cube-outline" size={20} color="#FF2E7E" /></View>
            <View style={styles.itemBody}>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.message}>Tap to view this order</Text>
              {!!item.time && <Text style={styles.date}>{new Date(item.time).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={18} color="#8A93A6" />
          </Pressable>
        )}
      />}
    </SafeAreaView>
    </GradientBackground>
  );
}
const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:"transparent"},
  header:{paddingHorizontal: 18,paddingTop: 14,paddingBottom: 12},
  kicker:{fontSize: 11,fontWeight: "800",letterSpacing: 1.5,color:"#B04A6B", lineHeight: 14, },
  title:{fontSize: 30,fontWeight: "900",letterSpacing: -0.8,color:"#0B1226",marginTop: 5, lineHeight: 36, },
  caption:{fontSize: 14,color:"#5B6478",marginTop: 6, lineHeight: 20, },
  list:{paddingHorizontal:18,paddingBottom:32},
  emptyList:{flexGrow:1,justifyContent:"center",paddingHorizontal:18,paddingBottom:32},
  item:{flexDirection:"row",alignItems:"center",minHeight:76,padding:16,marginTop:12,backgroundColor:"#FFFFFF",borderRadius:18,elevation:2,shadowColor:"#0B1226",shadowOffset:{width:0,height:6},shadowOpacity:0.07,shadowRadius:14},
  icon:{width:44,height:44,borderRadius:22,backgroundColor:"#FFE3EE",alignItems:"center",justifyContent:"center",marginRight:12},
  itemBody:{flex:1},
  itemTitle:{fontSize:15,fontWeight:"800",color:"#0B1226"},
  message:{fontSize:13,color:"#5B6478",marginTop:4},
  date:{fontSize:11,color:"#8A93A6",marginTop:6},
  stateCard:{alignItems:"center",justifyContent:"center",gap:10,backgroundColor:"#FFFFFF",borderRadius:20,paddingHorizontal:22,paddingVertical:34,marginHorizontal:18,marginTop:16,elevation:2,shadowColor:"#0B1226",shadowOffset:{width:0,height:6},shadowOpacity:0.07,shadowRadius:14},
  emptyIcon:{width:62,height:62,borderRadius:31,backgroundColor:"#FFE3EE",alignItems:"center",justifyContent:"center"},
  emptyTitle:{fontSize:18,fontWeight:"900",color:"#0B1226",textAlign:"center"},
  emptyText:{fontSize:14,lineHeight:20,color:"#5B6478",textAlign:"center"},
});

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import GradientBackground from "../../src/components/GradientBackground";

import { useStoreMetrics } from "../../src/services/useStoreMetrics";
import { Dimensions } from "react-native";
import { BarChart } from "react-native-chart-kit";
export default function Analytics() {
  const { data, error, retry } = useStoreMetrics();
  const screenWidth = Dimensions.get("window").width;
  if (error) return <SafeAreaView style={styles.loader}>
    <Pressable accessibilityRole="button" onPress={retry}><Text>Analytics unavailable. Tap to retry.</Text></Pressable>
    <Pressable onPress={() => router.back()}><Text style={styles.loaderText}>Go back</Text></Pressable>
  </SafeAreaView>;
  if (!data) return <SafeAreaView style={styles.loader}>
    <ActivityIndicator size="large" color="#FF3D8A" />
    <Text style={styles.loaderText}>Loading analytics…</Text>
  </SafeAreaView>;
  const { products, orders, revenue: totalRevenue, today: todaySales,
    top: topProducts, alerts, delivered } = data;
  const lowStock = alerts.length;
  const averageOrder = delivered.length ? totalRevenue / delivered.length : 0;
  const monthlySales = data.months[5].value;
  const chartData = { labels: ["3w ago", "2w ago", "1w ago", "Last 7d"], datasets: [{ data: data.weeks }] };

//Part 5 - Dashboard UI


return (
<GradientBackground>
<SafeAreaView style={{ flex: 1 }}>
<View style={styles.header}>
  <Pressable
    accessibilityRole="button"
    accessibilityLabel="Back"
    style={styles.backBtn}
    onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin"))}
  >
    <Ionicons name="arrow-back" size={22} color="#0B1226" />
  </Pressable>
  <View style={{ flex: 1 }}>
    <Text numberOfLines={1} style={styles.title}>Analytics</Text>
    <Text numberOfLines={1} style={styles.subtitle}>Sales, orders and stock at a glance</Text>
  </View>
</View>
<ScrollView
style={styles.container}
contentContainerStyle={{ paddingBottom: 32 }}
showsVerticalScrollIndicator={false}
>

<View style={styles.row}>

<View style={styles.card}>
<Text style={styles.icon}>
💰
</Text>

<Text style={styles.value}>
₹{totalRevenue}
</Text>

<Text style={styles.label}>
Revenue
</Text>

</View>

<View style={styles.card}>
<Text style={styles.icon}>
🛒
</Text>

<Text style={styles.value}>
{orders.length}
</Text>

<Text style={styles.label}>
Orders
</Text>

</View>

</View>

<View style={styles.row}>

<View style={styles.card}>
<Text style={styles.icon}>
📦
</Text>

<Text style={styles.value}>
{products.length}
</Text>

<Text style={styles.label}>
Products
</Text>

</View>

<View style={styles.card}>
<Text style={styles.icon}>
⚠️
</Text>

<Text style={styles.value}>
{lowStock}
</Text>

<Text style={styles.label}>
Stock alerts
</Text>




</View>

</View>

<View style={styles.cardLarge}>
  <Text style={styles.label}>📅 Today's Sales</Text>
  <Text style={styles.value}>₹{todaySales.toFixed(2)}</Text>
</View>

<View style={styles.cardLarge}>
  <Text style={styles.label}>📆 Monthly Sales</Text>
  <Text style={styles.value}>₹{monthlySales.toFixed(2)}</Text>
</View>

<View style={styles.cardLarge}>
  <Text style={styles.label}>📈 Average Order</Text>
  <Text style={styles.value}>₹{averageOrder.toFixed(2)}</Text>
</View>


<View style={styles.chartCard}>
  <View style={styles.chartHeader}>
    <Text numberOfLines={1} style={styles.sectionTitle}>📈 Revenue Trend</Text>

    <Text numberOfLines={1} style={styles.chartPeriod}>
      LAST 4 WEEKS
    </Text>
  </View>

  <View style={styles.chartPlaceholder}>
    <Text style={styles.chartValue}>
      ₹{monthlySales.toFixed(2)}
    </Text>

    <Text style={styles.chartSubText}>
      Delivered this month
    </Text>

    {!!data.undated && <Text style={styles.chartSubText}>{data.undated} orders without delivery dates are included in all-time sales only.</Text>}
  <BarChart
  data={chartData}
  width={screenWidth - 70}
  height={220}
  yAxisLabel="₹"
  yAxisSuffix=""
  fromZero
  chartConfig={{
    backgroundGradientFrom: "#FFFFFF",
    backgroundGradientTo: "#FFFFFF",
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(255,61,138,${opacity})`,
    labelColor: (opacity = 1) => `rgba(11,18,38,${opacity})`,
    propsForBackgroundLines: {
      stroke: "#F1E4EC",
    },
  }}
  style={{
    borderRadius: 16,
  }}
/>



  </View>
</View>



<View style={styles.chartCard}>
  <Text numberOfLines={1} style={styles.sectionTitle}>📦 Recent Orders</Text>

  {orders.length === 0 ? (
    <Text style={styles.emptyText}>
      No recent orders found.
    </Text>
  ) : (
    data.recent.map((order: any) => (
      <View
        key={order.id}
        style={styles.listItem}
      >
        <View>
          <Text numberOfLines={1} style={styles.listTitle}>
            Order #{order.id?.substring(0, 6)}
          </Text>

          <Text style={styles.listSubtitle}>
            {order.customerName || "Customer"}
          </Text>
        </View>

        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.amount}>
            ₹{order.total || 0}
          </Text>

          <Text numberOfLines={1} style={styles.status}>
            {order.status}
          </Text>
        </View>
      </View>
    ))
  )}
</View>




<View style={styles.chartCard}>
  <Text numberOfLines={1} style={styles.sectionTitle}>
    🏆 Top Selling Products
  </Text>

  {topProducts.length === 0 ? (
    <Text style={styles.emptyText}>
      No sales yet.
    </Text>
  ) : (
    topProducts.map((product: any, index: number) => (
      <View
        key={product.id}
        style={styles.listItem}
      >
        <View>
          <Text numberOfLines={1} style={styles.listTitle}>
            {index + 1}. {product.name}
          </Text>

          <Text style={styles.listSubtitle}>
            Sold: {product.quantity}
          </Text>
        </View>

        <Text style={styles.amount}>
          ₹{product.revenue}
        </Text>
      </View>
    ))
  )}
</View>





<View style={styles.chartCard}>
  <Text numberOfLines={1} style={styles.sectionTitle}>
    ⚠️ Stock alerts
  </Text>

  {alerts.length === 0 ? (
    <Text style={styles.emptyText}>No low-stock products.</Text>
  ) : (
    alerts
    .map((item: any) => (
      <View
        key={item.id + item.k}
        style={styles.listItem}
      >
        <Text numberOfLines={1} style={styles.listTitle}>
          {item.name}
        </Text>

        <Text style={styles.listSubtitle}>
          {item.k} · {item.n} left
        </Text>
      </View>
    ))
  )}
</View>

</ScrollView>
</SafeAreaView>
</GradientBackground>
);
}
const styles = StyleSheet.create({

container:{
flex:1,
  paddingHorizontal:16,
paddingTop:4,
},

loader:{
flex:1,
justifyContent:"center",
alignItems:"center",
},

title:{
fontSize: 22,
fontWeight: "800",
color:"#0B1226", lineHeight: 27, },
subtitle:{ fontSize: 13, color:"#5B5566", marginTop: 2, lineHeight: 18, },
header:{ flexDirection:"row", alignItems:"center", gap:10, paddingHorizontal:16, paddingVertical:12 },
backBtn:{ width:44, height:44, borderRadius:22, backgroundColor:"rgba(255,255,255,0.85)", alignItems:"center", justifyContent:"center" },
loaderText:{ color:"#5B5566", fontWeight:"600", marginTop:12 },

row:{
flexDirection:"row",
justifyContent:"space-between",
marginBottom:15,
},

card:{
width:"48%",
backgroundColor:"#FFFFFF",
padding:20,
borderRadius:20,
alignItems:"center",
shadowColor:"#7A4A6B",
shadowOpacity:0.12,
shadowRadius:10,
shadowOffset:{width:0,height:4},
elevation:3,
},

icon:{
fontSize:34,
},

value:{
fontSize:28,
fontWeight:"bold",
marginTop:10,
color:"#0B1226",
},

label:{
marginTop:5,
fontSize:15,
color:"#5B5566",
},

cardLarge: {
  backgroundColor: "#FFFFFF",
  borderRadius: 18,
  padding: 20,
  marginBottom: 15,
  elevation: 4,
},


chartText: {
  color: "#5B5566",
  fontSize: 16,
},

chartCard: {
  backgroundColor: "#FFFFFF",
  borderRadius: 18,
  padding: 20,
  marginBottom: 20,
  elevation: 4,
},

chartHeader: {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: 20,
},

sectionTitle: {
  fontSize: 20,
  fontWeight: "700",
  color: "#0B1226",
},

chartPeriod: {
  color: "#5B5566",
  fontWeight: "600",
},

chartPlaceholder: {
  alignItems: "center",
},

chartValue: {
  fontSize: 32,
  fontWeight: "bold",
  color: "#0B1226",
},

chartSubText: {
  marginTop: 6,
  color: "#5B5566",
  marginBottom: 25,
},

fakeChart: {
  width: "100%",
  height: 170,
  flexDirection: "row",
  alignItems: "flex-end",
  justifyContent: "space-around",
},

bar: {
  width: 22,
  backgroundColor: "#FF3D8A",
  borderRadius: 8,
},


emptyText: {
  color: "#5B5566",
  textAlign: "center",
  paddingVertical: 20,
},

listItem: {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  paddingVertical: 14,
  borderBottomWidth: 1,
  borderBottomColor: "#F3E2EC",
},

listTitle: {
  fontSize: 16,
  fontWeight: "600",
  color: "#0B1226",
},

listSubtitle: {
  color: "#5B5566",
  marginTop: 4,
},

amount: {
  fontWeight: "700",
  fontSize: 16,
  color: "#0B1226",
},

status: {
  marginTop: 6,
  color: "#8A2A52",
  backgroundColor: "#FFE4F0",
  fontSize: 12,
  fontWeight: "800",
  paddingHorizontal: 10,
  paddingVertical: 4,
  borderRadius: 999,
  overflow: "hidden",
},
});

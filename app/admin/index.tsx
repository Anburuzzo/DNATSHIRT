import { useContext, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthContext } from "../../src/context/AuthContext";
import { useStoreMetrics } from "../../src/services/useStoreMetrics";
import SellerShopName from "../../src/components/SellerShopName";

const money = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const ink = "#10192F";

function Row({ title, value, onPress }: { title: string; value?: string; onPress?: () => void }) {
  return <Pressable disabled={!onPress} accessibilityRole={onPress ? "button" : undefined}
    onPress={onPress} style={s.row}>
    <Text style={s.rowTitle}>{title}</Text>
    {!!value && <Text style={s.value}>{value}</Text>}
    {onPress && <Ionicons name="chevron-forward" size={17} color="#777C89" />}
  </Pressable>;
}

function Metric({ title, value }: { title: string; value: string | number }) {
  return <View style={s.metric}>
    <Text style={s.number} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={s.caption}>{title}</Text>
  </View>;
}

function SummaryItem({ title, value, onPress }: {
  title: string; value: number | string; onPress?: () => void;
}) {
  return <Pressable style={s.summaryItem} disabled={!onPress} onPress={onPress}
    accessibilityRole={onPress ? "button" : "text"} accessibilityLabel={title + ", " + value}>
    <View style={s.summaryLine}>
      <Text style={s.summaryValue} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      {onPress && <Ionicons name="chevron-forward" size={17} color="#777C89" />}
    </View>
    <Text style={s.caption}>{title}</Text>
  </Pressable>;
}

function Task({ title, count, onPress }: {title: string; count: number; onPress: () => void}) {
  return <Pressable style={s.row} onPress={onPress} accessibilityRole="button"
    accessibilityLabel={title + ", " + count}>
    <Text style={s.rowTitle}>{title}</Text>
    <Text style={[s.badge, count > 0 && s.actionable]}>{count}</Text>
    <Ionicons name="chevron-forward" size={17} color="#777C89" />
  </Pressable>;
}

export default function AdminHome() {
  const { user } = useContext(AuthContext);
  const { data, owner, approved, error, retry } = useStoreMetrics(true);
  const [selected, select] = useState<string>();
  const months = data?.months || [];
  const peak = Math.max(1, ...months.map(m => m.value));
  const month = months.find(m => m.label === selected) || months[5];
  const report = () => router.push("/admin/seller-report");
  const products = () => router.push("/admin/manage-products");
  const requests = user?.uid === "csZYq2Qf9Nf5RihzR4VABKl6MQb2" && owner;
  return <SafeAreaView style={s.page}>
    <ScrollView contentContainerStyle={s.body}>
      <View style={s.heading}>
        <View style={{ flex: 1 }}>
          <Text style={s.kicker}>DNA TSHIRT  /  {owner ? "ALL STORES" : "MY STORE"}</Text>
          <Text style={s.title}>{owner ? "Owner dashboard" : "Seller dashboard"}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh dashboard" style={s.refresh} onPress={retry}>
          <Ionicons name="refresh" size={22} color={ink} />
        </Pressable>
      </View>
      {error ? <Pressable style={s.panel} accessibilityRole="button" onPress={retry}>
        <Text style={s.kicker}>Could not refresh dashboard. Tap to retry.</Text>
      </Pressable> : !data ? <ActivityIndicator accessibilityLabel="Loading sales and inventory" color={ink} /> : <>
        {owner ? <>
          <View style={s.hero}>
            <Text style={s.light}>Today’s delivered sales</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.amount}>{money(data.today)}</Text>
            <View style={s.totals}>
              <View style={s.period}>
                <Text style={s.light}>This month</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={s.total}>{money(months[5].value)}</Text>
              </View>
              <View style={[s.period, s.divider]}>
                <Text style={s.light}>All time</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={s.total}>{money(data.revenue)}</Text>
              </View>
            </View>
          </View>
          <View style={s.summary}>
            <SummaryItem title="Products" value={data.products.length} onPress={products} />
            <SummaryItem title="Orders" value={data.orders.length} onPress={() => router.push("/admin/orders")} />
            <SummaryItem title="Approved sellers" value={approved === null ? "Unavailable" : approved ?? "…"} />
            <SummaryItem title="Customers with orders" value={data.customers} />
          </View>
          <View style={s.panel}>
            <Text style={s.section}>Needs attention</Text>
            <Task title="Orders to prepare" count={data.placed} onPress={() => router.push("/admin/orders")} />
            <Task title="Pending approvals" count={data.pending} onPress={() => router.push("/product-reviews")} />
            <Task title="Changes or rejections" count={data.fixes} onPress={products} />
            <Task title="Stock alerts" count={data.alerts.length} onPress={report} />
          </View>
          {data.alerts.length > 0 && <View style={s.panel}>
            <Text style={s.section}>Stock by size</Text>
            {data.alerts.slice(0, 3).map(a => <View style={s.row} key={JSON.stringify([a.id,a.k])}>
              <Text style={s.rowTitle}>{a.name} · {a.k}</Text>
              <Text style={s.warning}>{a.n === 0 ? "Sold out" : a.n + " left"}</Text>
            </View>)}
            <Row title="View all stock alerts" onPress={report} />
          </View>}
        </> : <>
          <View style={s.hero}>
            <Text style={s.light}>Today’s delivered sales</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.amount}>{money(data.today)}</Text>
            <Text style={s.light}>This month  {money(months[5].value)}   ·   All time  {money(data.revenue)}</Text>
          </View>
          <View style={s.grid}>
            <Metric title="Products" value={data.products.length} />
            <Metric title="Orders" value={data.orders.length} />
          </View>
          <View style={s.panel}>
            <Text style={s.section}>Needs attention</Text>
            <Row title="Orders to prepare" value={String(data.placed)} onPress={() => router.push("/admin/orders")} />
            <Row title="Awaiting review" value={String(data.pending)}
              onPress={products} />
            <Row title="Changes or rejections" value={String(data.fixes)} onPress={products} />
            <Row title="Stock alerts" value={String(data.alerts.length)} onPress={report} />
            {data.alerts.slice(0, 3).map(a => <Text key={a.id + a.k} style={s.warning}>
              {a.name} · {a.k} · {a.n} left
            </Text>)}
          </View>
        </>}
        <View style={s.panel}>
          <Text style={s.section}>Monthly sales</Text>
          <Text style={s.caption}>By delivery date · {month.label} {money(month.value)}</Text>
          <View style={s.chart}>
            {months.map(m => <Pressable key={m.label} accessibilityRole="button"
              accessibilityLabel={m.label + " " + money(m.value)} accessibilityState={{ selected: month === m }}
              style={s.column} onPress={() => select(m.label)}>
              <View style={[s.bar, { height: Math.max(3, 94 * m.value / peak),
                backgroundColor: !m.value ? "#D9DCE4" : month === m ? "#EA5B49" : ink }]} />
              <Text style={s.caption}>{m.label}</Text>
            </Pressable>)}
          </View>
          {!!data.undated && <Text style={s.caption}>{data.undated} delivered orders without a delivery date count toward all-time sales only.</Text>}
        </View>
        <View style={s.panel}>
          <Text style={s.section}>Top products</Text>
          {!data.top.length && <Text style={s.caption}>No delivered items yet.</Text>}
          {data.top.slice(0,3).map(p => <Row key={p.id} title={p.name} value={p.quantity + " sold"} />)}
        </View>
        <View style={s.panel}>
          <Text style={s.section}>Recent orders</Text>
          {!data.recent.length && <Text style={s.caption}>No orders yet.</Text>}
          {data.recent.map(o => <Row key={o.id} title={"#" + o.id.slice(0,6).toUpperCase() + " · " + (o.status || "Unknown")}
            value={money(Number(o.total || 0))} onPress={() => router.push({ pathname: "/admin/orders", params: { orderId: o.id } })} />)}
        </View>
      </>}
      <View style={s.panel}>
        <Text style={s.section}>Store tools</Text>
        <Row title="Manage Products" onPress={products} />
        <Row title="Manage Orders" onPress={() => router.push("/admin/orders")} />
        <Row title="Analytics" onPress={() => router.push("/admin/analytics")} />
        <Row title="Sales report & size alerts" onPress={report} />
        <Row title="Store name, logo, banner & description" onPress={() => router.push({ pathname: "/store-tools", params: { mode: "store" } })} />
        {!requests && <Row title="Seller verification" onPress={() => router.push({ pathname: "/store-tools", params: { mode: "verification" } })} />}
        {requests && <Row title="Staff Management" onPress={() => router.push("/admin/staff")} />}
        {requests && <Row title="Seller conversations" onPress={() => router.push("/seller-inbox")} />}
        {requests && <Row title="Admin Access Requests" onPress={() => router.push("/admin/admin-requests")} />}
        {owner && <Row title="Settings" onPress={() => router.push("/admin/settings")} />}
      </View>
      {user?.email && <SellerShopName key={user.uid} uid={user.uid} email={user.email} />}
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FFF5EF" },
  body: { padding: 16, paddingBottom: 90, gap: 14 },
  heading: { flexDirection: "row", alignItems: "center", paddingVertical: 6 },
  kicker: { color: "#A53740", fontSize: 12, letterSpacing: 1, fontWeight: "800" },
  title: { color: ink, fontSize: 26, fontWeight: "900", marginTop: 4 },
  refresh: { width: 44, height: 44, borderRadius: 22, backgroundColor: "white", alignItems: "center", justifyContent: "center" },
  panel: { backgroundColor: "white", borderRadius: 19, paddingHorizontal: 16, paddingVertical: 13 },
  section: { color: ink, fontSize: 18, fontWeight: "800", marginBottom: 7 },
  hero: { backgroundColor: ink, padding: 20, borderRadius: 21 },
  light: { color: "#FFE0CB", fontWeight: "600", lineHeight: 21 },
  amount: { fontSize: 36, color: "white", fontWeight: "900", marginVertical: 6 },
  totals: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderColor: "#777C89", marginTop: 6, paddingTop: 12 },
  period: { flex: 1, paddingRight: 8 },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: "#777C89", paddingLeft: 14, paddingRight: 0 },
  total: { color: "white", fontSize: 19, fontWeight: "800", marginTop: 3 },
  summary: { flexDirection: "row", flexWrap: "wrap", gap: 1, backgroundColor: "#F0EFF1", borderRadius: 19, overflow: "hidden" },
  summaryItem: { flexBasis: "46%", flexGrow: 1, backgroundColor: "white", paddingHorizontal: 16, paddingVertical: 12 },
  summaryLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  summaryValue: { color: ink, fontWeight: "900", fontSize: 21, flexShrink: 1 },
  badge: { backgroundColor: "#F0EFF1", color: "#545D70", minWidth: 32, textAlign: "center", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 14, fontWeight: "800" },
  actionable: { backgroundColor: "#FFE0CB", color: "#973C25" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: { flexGrow: 1, flexBasis: "45%", backgroundColor: "white", padding: 15, borderRadius: 16 },
  number: { color: ink, fontWeight: "900", fontSize: 23 },
  caption: { fontSize: 13, color: "#545D70", marginTop: 4 },
  row: { flexDirection: "row", gap: 8, alignItems: "center", minHeight: 49, borderTopColor: "#F0EFF1", borderTopWidth: 1 },
  rowTitle: { flex: 1, color: ink, fontWeight: "600", paddingVertical: 9 },
  value: { fontWeight: "800", color: ink },
  warning: { color: "#973C25", paddingVertical: 4 },
  chart: { flexDirection: "row", alignItems: "flex-end", marginVertical: 12, minHeight: 120 },
  column: { flex: 1, alignItems: "center", justifyContent: "flex-end", minHeight: 120 },
  bar: { width: "56%", borderRadius: 6 },
});

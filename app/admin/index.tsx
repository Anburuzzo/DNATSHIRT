import { displayOrderNumber } from "../../src/services/orderNumber";
import { KeyboardFrame, FormScroll } from "../../src/components/KeyboardForm";
import { useContext, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import GradientBackground from "../../src/components/GradientBackground";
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

function Metric({ title, value, icon, tint }: {
  title: string; value: string | number;
  icon: keyof typeof Ionicons.glyphMap; tint: string;
}) {
  return <View style={s.metric}>
    <View style={s.summaryLine}>
      <View style={[s.iconBadge, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={19} color="white" />
      </View>
      <Text style={s.number} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
    <Text style={s.caption} numberOfLines={1}>{title}</Text>
  </View>;
}

function SummaryItem({ title, value, onPress, icon, tint }: {
  title: string; value: number | string; onPress?: () => void;
  icon: keyof typeof Ionicons.glyphMap; tint: string;
}) {
  return <Pressable style={s.summaryItem} disabled={!onPress} onPress={onPress}
    accessibilityRole={onPress ? "button" : "text"} accessibilityLabel={title + ", " + value}>
    <View style={s.summaryLine}>
      <View style={[s.iconBadge, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={19} color="white" />
      </View>
      <Text style={s.summaryValue} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      {onPress && <Ionicons name="chevron-forward" size={17} color="#9A8FA8" />}
    </View>
    <Text style={s.caption} numberOfLines={1}>{title}</Text>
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
  return <GradientBackground>
  <SafeAreaView style={s.page}>
      <KeyboardFrame>
    <FormScroll contentContainerStyle={s.body}>
      <View style={s.heading}>
        <View style={{ flex: 1 }}>
          <Text style={s.kicker} numberOfLines={1}>DNA TSHIRT  /  {owner ? "ALL STORES" : "MY STORE"}</Text>
          <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>{owner ? "Owner dashboard" : "Seller dashboard"}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh dashboard" style={s.refresh} onPress={retry}>
          <Ionicons name="refresh" size={22} color={ink} />
        </Pressable>
      </View>
      {error ? <Pressable style={s.panel} accessibilityRole="button" onPress={retry}>
        <Text style={s.kicker}>Could not refresh dashboard. Tap to retry.</Text>
      </Pressable> : !data ? <ActivityIndicator accessibilityLabel="Loading sales and inventory" color={ink} /> : <>
        {owner ? <>
          <LinearGradient colors={["#FF8A00", "#FF2E7E", "#A855F7"]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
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
          </LinearGradient>
          <View style={s.summary}>
            <SummaryItem title="Products" value={data.products.length} onPress={products} icon="shirt-outline" tint="#FF9A3D" />
            <SummaryItem title="Orders" value={data.orders.length} onPress={() => router.push("/admin/orders")} icon="bag-handle-outline" tint="#A855F7" />
            <SummaryItem title="Approved sellers" value={approved === null ? "Unavailable" : approved ?? "…"} icon="person-outline" tint="#FF2E7E" />
            <SummaryItem title="Customers with orders" value={data.customers} icon="people-outline" tint="#F97316" />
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
          <LinearGradient colors={["#FF8A00", "#FF2E7E", "#A855F7"]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
            <Text style={s.light}>Today’s delivered sales</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.amount}>{money(data.today)}</Text>
            <Text style={s.light} numberOfLines={1} adjustsFontSizeToFit>This month  {money(months[5].value)}   ·   All time  {money(data.revenue)}</Text>
          </LinearGradient>
          <View style={s.grid}>
            <Metric title="Products" value={data.products.length} icon="shirt-outline" tint="#FF9A3D" />
            <Metric title="Orders" value={data.orders.length} icon="bag-handle-outline" tint="#A855F7" />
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
                backgroundColor: !m.value ? "#E9DFF5" : month === m ? "#FF2E7E" : "#B79CFF" }]} />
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
          {data.recent.map(o => <Row key={o.id} title={"#" + displayOrderNumber(o) + " · " + (o.status || "Unknown")}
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
    </FormScroll>
  </KeyboardFrame>
    </SafeAreaView>
  </GradientBackground>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "transparent" },
  body: { padding: 18, paddingTop: 14, paddingBottom: 90, gap: 14 },
  heading: { flexDirection: "row", alignItems: "center", paddingVertical: 6 },
  kicker: { color: "#FF2E7E", fontSize: 11, lineHeight: 14, letterSpacing: 1.5, fontWeight: "800" },
  title: { color: ink, fontSize: 28, lineHeight: 33, fontWeight: "900", marginTop: 4 },
  refresh: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFCFA", alignItems: "center", justifyContent: "center", elevation: 2, shadowColor: "#FF2E7E", shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  panel: { backgroundColor: "#FFFCFA", borderRadius: 22, paddingHorizontal: 16, paddingVertical: 13, elevation: 2, shadowColor: "#A855F7", shadowOpacity: 0.10, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  section: { color: ink, fontSize: 18, lineHeight: 22, fontWeight: "800", marginBottom: 7 },
  hero: { padding: 20, borderRadius: 24, elevation: 3, shadowColor: "#FF2E7E", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  light: { color: "rgba(255,255,255,0.92)", fontWeight: "600", lineHeight: 21 },
  amount: { fontSize: 38, lineHeight: 44, color: "white", fontWeight: "900", marginVertical: 6 },
  totals: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.55)", marginTop: 6, paddingTop: 12 },
  period: { flex: 1, paddingRight: 8 },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.55)", paddingLeft: 14, paddingRight: 0 },
  total: { color: "white", fontSize: 19, fontWeight: "800", marginTop: 3 },
  summary: { flexDirection: "row", flexWrap: "wrap", gap: 1, backgroundColor: "#F3E2EC", borderRadius: 22, overflow: "hidden", elevation: 2, shadowColor: "#A855F7", shadowOpacity: 0.10, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  summaryItem: { flexBasis: "46%", flexGrow: 1, backgroundColor: "#FFFCFA", paddingHorizontal: 16, paddingVertical: 12 },
  summaryLine: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBadge: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  summaryValue: { color: ink, fontWeight: "900", fontSize: 21, flex: 1, flexShrink: 1 },
  badge: { backgroundColor: "#EFE9F7", color: "#545D70", minWidth: 36, textAlign: "center", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14, fontWeight: "800", overflow: "hidden" },
  actionable: { backgroundColor: "#FF2E7E", color: "white" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: { flexGrow: 1, flexBasis: "45%", backgroundColor: "#FFFCFA", padding: 15, borderRadius: 20, elevation: 2, shadowColor: "#A855F7", shadowOpacity: 0.10, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  number: { color: ink, fontWeight: "900", fontSize: 23, flex: 1 },
  caption: { fontSize: 13, lineHeight: 17, color: "#6B6478", marginTop: 6 },
  row: { flexDirection: "row", gap: 8, alignItems: "center", minHeight: 49, borderTopColor: "#F3E2EC", borderTopWidth: 1 },
  rowTitle: { flex: 1, color: ink, fontWeight: "600", paddingVertical: 9 },
  value: { fontWeight: "800", color: ink },
  warning: { color: "#973C25", paddingVertical: 4 },
  chart: { flexDirection: "row", alignItems: "flex-end", marginVertical: 12, minHeight: 120 },
  column: { flex: 1, alignItems: "center", justifyContent: "flex-end", minHeight: 120 },
  bar: { width: "56%", borderRadius: 6 },
});

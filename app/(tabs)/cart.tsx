import React, { useCallback, useContext, useState } from "react";
import { View, Text, FlatList, Image, ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { CartContext } from "../../src/context/CartContext";
import { AuthContext } from "../../src/context/AuthContext";
import { getStorefrontSettings } from "../../src/services/settingsService";
import { calculateDeliveryCharge, freeDeliveryProgress, StorefrontSettings } from "../../src/services/delivery";
import GradientBackground from "../../src/components/GradientBackground";
import YouMayAlsoLike from "../../src/components/YouMayAlsoLike";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function Cart() {
  const { cartItems, increaseQuantity, decreaseQuantity, removeItem } = useContext(CartContext);
  const { user, loading: authLoading } = useContext(AuthContext);
  const subtotal = cartItems.reduce((sum: number, item: any) => sum + Number(item.price) * item.quantity, 0);
  // Delivery from settings/store (Admin > Settings), refreshed each time
  // the bag is opened so an admin change shows without restarting the app.
  const [storeSettings, setStoreSettings] = useState<StorefrontSettings | null>(null);
  useFocusEffect(useCallback(() => {
    let alive = true;
    getStorefrontSettings().then((value) => { if (alive) setStoreSettings(value); });
    return () => { alive = false; };
  }, []));
  const deliveryCharge = storeSettings ? calculateDeliveryCharge(subtotal, storeSettings) : null;
  const total = subtotal + (deliveryCharge ?? 0);
  const itemCount = cartItems.reduce((sum: number, item: any) => sum + item.quantity, 0);
  const savings = cartItems.reduce((sum: number, item: any) => sum + Math.max(0, Number(item.originalPrice ?? item.price) - Number(item.price)) * item.quantity, 0);
  const progress = freeDeliveryProgress(subtotal, storeSettings);

  if (!cartItems.length) return (
    <GradientBackground>
    <SafeAreaView style={styles.page} edges={["top"]}>
    <ScrollView contentContainerStyle={styles.emptyScroll} showsVerticalScrollIndicator={false}>
      <View style={styles.emptyCard}>
        <View style={styles.emptyIcon}><Ionicons name="bag-outline" size={28} color="#FF2E7E" /></View>
        <Text numberOfLines={1} style={styles.eyebrow}>YOUR BAG</Text>
        <Text numberOfLines={1} style={styles.emptyTitle}>Nothing in your bag yet.</Text>
        <Text style={[styles.muted, styles.emptyMuted]}>Find your next favourite and it’ll show up here.</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.blackButton} onPress={() => router.replace("/home")}>
          <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.buttonInner}>
            <Text numberOfLines={1} style={styles.buttonText}>SHOP THE COLLECTION</Text>
            <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
      <YouMayAlsoLike />
    </ScrollView>
    </SafeAreaView>
    </GradientBackground>
  );

  return (
    <GradientBackground>
    <SafeAreaView style={styles.page} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.titleRow}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.title}>Your Cart</Text><LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:0}} style={styles.countPill}><Ionicons name="cart-outline" size={14} color="#FFFFFF" /><Text numberOfLines={1} style={styles.countPillText}>{itemCount} {itemCount === 1 ? "Item" : "Items"}</Text></LinearGradient></View>
        <Text style={styles.muted}>Review your picks & checkout</Text>
        {progress && (
          <View style={styles.freeCard}>
            <View style={styles.freeRow}>
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.freeIcon}><Ionicons name="car-outline" size={18} color="#FFFFFF" /></LinearGradient>
              <View style={styles.freeCopy}>
                <Text accessibilityLiveRegion="polite" style={styles.freeTitle}>
                  {progress.unlocked ? "You’ve unlocked " : `Add ₹${progress.remaining.toLocaleString("en-IN")} more for `}
                  <Text style={styles.freeAccent}>FREE Delivery</Text>
                </Text>
                <Text style={styles.freeSub}>
                  {progress.unlocked
                    ? progress.saved > 0 ? `You save ₹${progress.saved.toLocaleString("en-IN")} on delivery` : "No delivery charge"
                    : `${progress.percent}% · Free at ₹${progress.target.toLocaleString("en-IN")} or more`}
                </Text>
              </View>
            </View>
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Free delivery" accessibilityValue={{ min: 0, max: 100, now: progress.percent }} style={styles.progressTrack}><LinearGradient colors={["#FF8A00", "#FF2E7E", "#7C3AED"]} start={{x:0,y:0}} end={{x:1,y:0}} style={[styles.progressFill, { width: `${progress.percent}%` }]} /></View>
          </View>
        )}
      </View>
      <FlatList data={cartItems} keyExtractor={(item: any) => `${item.id}-${item.size}`} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} renderItem={({ item }: any) => (
        <View style={styles.card}>
          {item.image ? <Image source={{ uri: item.image }} style={styles.image} /> : <View style={[styles.image, styles.imageFallback]}><Text style={styles.fallbackText}>DNA</Text></View>}
          <View style={styles.details}>
            <View style={styles.productHead}><Text style={styles.name} numberOfLines={2}>{item.name}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Remove ${item.name} from bag`} style={styles.removeButton} onPress={() => removeItem(item.id, item.size)}><Ionicons name="trash-outline" size={18} color="#B04A6B" /></TouchableOpacity></View>
            <View style={styles.sizeChip}><Text style={styles.sizeChipText}>Size {item.size}</Text></View><View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 9 }}><Text style={styles.price}>₹{Number(item.price).toLocaleString("en-IN")}</Text>{Number(item.originalPrice) > Number(item.price) && <><Text style={{ color: "#8A93A6", fontSize: 12, textDecorationLine: "line-through" }}>₹{Number(item.originalPrice).toLocaleString("en-IN")}</Text><Text style={{ color: "#FF2E7E", fontSize: 12, fontWeight: "900" }}>{Math.round((1 - Number(item.price) / Number(item.originalPrice)) * 100)}% OFF</Text></>}</View>
            <View style={styles.quantity}><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Decrease quantity of ${item.name}`} style={styles.qtyButton} onPress={() => decreaseQuantity(item.id, item.size)}><View style={styles.qtyCircle}><Text style={styles.qtyText}>−</Text></View></TouchableOpacity><Text style={styles.qtyValue}>{item.quantity}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Increase quantity of ${item.name}`} style={styles.qtyButton} onPress={() => increaseQuantity(item.id, item.size)}><LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.qtyCircle}><Text style={[styles.qtyText, styles.qtyPlus]}>+</Text></LinearGradient></TouchableOpacity></View>
          </View>
        </View>
      )} />
      <View style={styles.footer}><Text style={styles.summaryTitle}>Price Summary</Text><View style={styles.summaryRow}><Text style={styles.summaryLabel}>Items ({itemCount})</Text><Text style={styles.summaryValue}>₹{subtotal.toLocaleString("en-IN")}</Text></View><View style={styles.summaryRow}><Text style={styles.summaryLabel}>Delivery</Text><Text style={[styles.summaryValue, deliveryCharge === 0 && styles.freeValue]}>{deliveryCharge === null ? "…" : deliveryCharge === 0 ? "Free" : `₹${deliveryCharge.toLocaleString("en-IN")}`}</Text></View>{savings > 0 && <View style={styles.summaryRow}><Text style={styles.summaryLabel}>You save</Text><Text style={styles.savingsValue}>₹{savings.toLocaleString("en-IN")}</Text></View>}<View style={styles.totalRow}><Text style={styles.totalLabel}>To Pay</Text><Text style={styles.total}>₹{total.toLocaleString("en-IN")}</Text></View><Text style={styles.taxNote}>Incl. of all taxes · Secure checkout</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel={user ? "Check out" : "Sign in to check out"} style={styles.blackButton} disabled={authLoading} onPress={() => user ? router.push("/checkout") : router.push("/login?returnTo=/checkout" as any)}>
        <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.buttonInner}>
          <Text numberOfLines={1} style={styles.buttonText}>{user ? `Place Order  |  ₹${total.toLocaleString("en-IN")}` : "SIGN IN TO CHECK OUT"}</Text>
          <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
        </LinearGradient>
      </TouchableOpacity></View>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:"transparent"},
  header:{paddingHorizontal: 18,paddingTop: 14,paddingBottom: 18},
  titleRow:{flexDirection:"row",alignItems: "center",gap:12,flexWrap: "nowrap"},
  countPill:{flexDirection:"row",alignItems:"center",gap:5,borderRadius:999,paddingHorizontal:12,paddingVertical:6,marginTop:6},
  countPillText:{color:"#FFFFFF",fontSize:12,fontWeight:"900"},
  freeCard:{backgroundColor: "#FFFCFA",borderRadius:18,padding:14,marginTop:14,elevation:2,shadowColor:"#0B1226",shadowOffset:{width:0,height:6},shadowOpacity:0.07,shadowRadius:14},
  freeRow:{flexDirection:"row",alignItems:"center",gap:12},
  freeIcon:{width:42,height:42,borderRadius:21,alignItems:"center",justifyContent:"center"},
  freeCopy:{flex:1},
  freeTitle:{color:"#0B1226",fontSize:14,fontWeight:"800"},
  freeAccent:{color:"#FF2E7E",fontWeight:"900"},
  freeSub:{color:"#5B6478",fontSize:12,marginTop:2},
  progressTrack:{height:7,borderRadius:4,backgroundColor:"#F3E4EC",overflow:"hidden",marginTop:12},
  progressFill:{height:7,borderRadius:4},
  summaryTitle:{color:"#0B1226",fontSize:16,fontWeight:"900",marginBottom:10},
  savingsValue:{color:"#15803D",fontSize:14,fontWeight:"900"},
  taxNote:{color:"#5B6478",fontSize:11,marginTop:4},
  qtyPlus:{color:"#FFFFFF"},
  eyebrow:{fontSize: 11,fontWeight: "800",letterSpacing: 1.5,color: "#B04A6B", lineHeight: 14, marginBottom: 5, },
  title:{fontSize: 32,fontWeight: "900",letterSpacing: -1,color:"#0B1226",marginTop: 0, lineHeight: 37, flexShrink: 1, },
  muted:{fontSize: 14,color:"#5B6478",marginTop:5, lineHeight: 20, },
  list:{paddingHorizontal: 18,paddingBottom:16,gap:12},
  card:{flexDirection:"row",padding:12,alignItems:"center",backgroundColor: "#FFFCFA",borderRadius:22,elevation:2,shadowColor:"#0B1226",shadowOffset:{width:0,height:6},shadowOpacity:0.07,shadowRadius:14},
  image:{width:82,height:102,backgroundColor:"#FFF1E6",marginRight:14,borderRadius:14},
  imageFallback:{alignItems:"center",justifyContent:"center"},
  fallbackText:{fontSize:18,fontWeight:"900",color:"#FF2E7E"},
  details:{flex:1},
  productHead:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start",gap:6},
  name:{flex:1,fontSize:15,lineHeight:19,fontWeight:"800",color:"#0B1226",paddingTop:4},
  removeButton:{width:44,height:44,alignItems:"center",justifyContent:"center",marginTop:-8,marginRight:-8,backgroundColor:"#FFE3EE",borderRadius:22},
  remove:{fontSize:10,fontWeight:"800",letterSpacing:.6,color:"#5B6478"},
  sizeChip:{alignSelf:"flex-start",backgroundColor:"#0B1226",borderRadius:999,paddingHorizontal:10,paddingVertical:4,marginTop:7},
  sizeChipText:{fontSize:11,fontWeight:"800",color:"#FFFFFF"},
  price:{fontSize:16,fontWeight:"900",color:"#0B1226"},
  quantity:{flexDirection:"row",alignItems:"center",marginTop:6,marginLeft:-6},
  qtyButton:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  qtyCircle:{width:32,height:32,backgroundColor:"#FFF1E6",borderRadius:16,alignItems:"center",justifyContent:"center"},
  qtyText:{fontSize:17,lineHeight:20,fontWeight:"700",color:"#0B1226"},
  qtyValue:{fontSize:15,fontWeight:"800",marginHorizontal:2,minWidth:20,textAlign:"center",color:"#0B1226"},
  footer:{marginHorizontal: 18,marginBottom:104,paddingHorizontal:18,paddingTop:16,paddingBottom:16,backgroundColor: "#FFFCFA",borderRadius:22,elevation:6,shadowColor:"#0B1226",shadowOffset:{width:0,height:-4},shadowOpacity:0.08,shadowRadius:16},
  summaryRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:6},
  summaryLabel:{fontSize:14,fontWeight:"600",color:"#5B6478"},
  summaryValue:{fontSize:14,fontWeight:"800",color:"#0B1226"},
  freeValue:{color:"#15803D"},
  totalRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",borderTopWidth:1,borderTopColor:"#F3E4EC",paddingTop:10,marginTop:2},
  totalLabel:{fontSize:16,fontWeight:"700",color:"#0B1226"},
  total:{fontSize:20,fontWeight:"900",color:"#0B1226"},
  blackButton:{borderRadius:999,overflow:"hidden",marginTop:12,alignSelf:"stretch"},
  buttonInner:{minHeight:54,borderRadius:999,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:10,paddingHorizontal:24},
  buttonText:{fontSize:13,fontWeight:"900",letterSpacing:1,color:"#fff"},
  emptyScroll:{flexGrow:1,padding:20,paddingTop:28,paddingBottom:130},
  emptyCard:{backgroundColor:"#FFFFFF",borderRadius:20,padding:28,alignItems:"flex-start",elevation:2,shadowColor:"#0B1226",shadowOffset:{width:0,height:6},shadowOpacity:0.07,shadowRadius:14},
  emptyIcon:{width:62,height:62,borderRadius:31,backgroundColor:"#FFE3EE",alignItems:"center",justifyContent:"center",marginBottom:18},
  emptyTitle:{fontSize: 32,lineHeight: 37,fontWeight:"900",letterSpacing:-.8,color:"#0B1226",marginTop:10},
  emptyMuted:{lineHeight:20,marginBottom:8},
});

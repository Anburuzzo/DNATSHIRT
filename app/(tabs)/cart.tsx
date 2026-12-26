import React, { useCallback, useContext, useState } from "react";
import { View, Text, FlatList, Image, ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { CartContext } from "../../src/context/CartContext";
import { AuthContext } from "../../src/context/AuthContext";
import { getStorefrontSettings } from "../../src/services/settingsService";
import { calculateDeliveryCharge, StorefrontSettings } from "../../src/services/delivery";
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

  if (!cartItems.length) return (
    <GradientBackground>
    <SafeAreaView style={styles.page} edges={["top"]}>
    <ScrollView contentContainerStyle={styles.emptyScroll} showsVerticalScrollIndicator={false}>
      <View style={styles.emptyCard}>
        <View style={styles.emptyIcon}><Ionicons name="bag-outline" size={28} color="#FF2E7E" /></View>
        <Text style={styles.eyebrow}>YOUR BAG</Text>
        <Text style={styles.emptyTitle}>Nothing in your bag yet.</Text>
        <Text style={[styles.muted, styles.emptyMuted]}>Find your next favourite and it’ll show up here.</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.blackButton} onPress={() => router.replace("/home")}>
          <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.buttonInner}>
            <Text style={styles.buttonText}>SHOP THE COLLECTION</Text>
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
      <View style={styles.header}><Text style={styles.eyebrow}>DNATSHIRT</Text><Text style={styles.title}>Your bag</Text><Text style={styles.muted}>{cartItems.length} {cartItems.length === 1 ? "item" : "items"}</Text></View>
      <FlatList data={cartItems} keyExtractor={(item: any) => `${item.id}-${item.size}`} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} renderItem={({ item }: any) => (
        <View style={styles.card}>
          {item.image ? <Image source={{ uri: item.image }} style={styles.image} /> : <View style={[styles.image, styles.imageFallback]}><Text style={styles.fallbackText}>DNA</Text></View>}
          <View style={styles.details}>
            <View style={styles.productHead}><Text style={styles.name} numberOfLines={2}>{item.name}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Remove ${item.name} from bag`} style={styles.removeButton} onPress={() => removeItem(item.id, item.size)}><Ionicons name="trash-outline" size={18} color="#B04A6B" /></TouchableOpacity></View>
            <View style={styles.sizeChip}><Text style={styles.sizeChipText}>Size {item.size}</Text></View><View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 9 }}><Text style={styles.price}>₹{Number(item.price).toLocaleString("en-IN")}</Text>{Number(item.originalPrice) > Number(item.price) && <><Text style={{ color: "#8A93A6", fontSize: 12, textDecorationLine: "line-through" }}>₹{Number(item.originalPrice).toLocaleString("en-IN")}</Text><Text style={{ color: "#FF2E7E", fontSize: 12, fontWeight: "900" }}>{Math.round((1 - Number(item.price) / Number(item.originalPrice)) * 100)}% OFF</Text></>}</View>
            <View style={styles.quantity}><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Decrease quantity of ${item.name}`} style={styles.qtyButton} onPress={() => decreaseQuantity(item.id, item.size)}><View style={styles.qtyCircle}><Text style={styles.qtyText}>−</Text></View></TouchableOpacity><Text style={styles.qtyValue}>{item.quantity}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Increase quantity of ${item.name}`} style={styles.qtyButton} onPress={() => increaseQuantity(item.id, item.size)}><View style={styles.qtyCircle}><Text style={styles.qtyText}>+</Text></View></TouchableOpacity></View>
          </View>
        </View>
      )} />
      <View style={styles.footer}><View style={styles.summaryRow}><Text style={styles.summaryLabel}>Subtotal</Text><Text style={styles.summaryValue}>₹{subtotal.toLocaleString("en-IN")}</Text></View><View style={styles.summaryRow}><Text style={styles.summaryLabel}>Delivery</Text><Text style={[styles.summaryValue, deliveryCharge === 0 && styles.freeValue]}>{deliveryCharge === null ? "…" : deliveryCharge === 0 ? "Free" : `₹${deliveryCharge.toLocaleString("en-IN")}`}</Text></View><View style={styles.totalRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.total}>₹{total.toLocaleString("en-IN")}</Text></View><TouchableOpacity accessibilityRole="button" accessibilityLabel={user ? "Check out" : "Sign in to check out"} style={styles.blackButton} disabled={authLoading} onPress={() => user ? router.push("/checkout") : router.push("/login?returnTo=/checkout" as any)}>
        <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.buttonInner}>
          <Text style={styles.buttonText}>{user ? "CHECK OUT" : "SIGN IN TO CHECK OUT"}</Text>
          <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
        </LinearGradient>
      </TouchableOpacity></View>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:"transparent"},
  header:{paddingHorizontal:20,paddingTop:16,paddingBottom:14},
  eyebrow:{fontSize:11,fontWeight:"800",letterSpacing:1.5,color:"#B04A6B"},
  title:{fontSize:32,fontWeight:"900",letterSpacing:-1,color:"#0B1226",marginTop:7},
  muted:{fontSize:14,color:"#5B6478",marginTop:5},
  list:{paddingHorizontal:16,paddingBottom:16,gap:12},
  card:{flexDirection:"row",padding:12,alignItems:"center",backgroundColor:"#FFFFFF",borderRadius:18,elevation:2,shadowColor:"#0B1226",shadowOffset:{width:0,height:6},shadowOpacity:0.07,shadowRadius:14},
  image:{width:82,height:102,backgroundColor:"#FFF1E6",marginRight:14,borderRadius:14},
  imageFallback:{alignItems:"center",justifyContent:"center"},
  fallbackText:{fontSize:18,fontWeight:"900",color:"#FF2E7E"},
  details:{flex:1},
  productHead:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start",gap:6},
  name:{flex:1,fontSize:15,lineHeight:19,fontWeight:"800",color:"#0B1226",paddingTop:4},
  removeButton:{width:44,height:44,alignItems:"center",justifyContent:"center",marginTop:-8,marginRight:-8,backgroundColor:"#FFE3EE",borderRadius:22},
  remove:{fontSize:10,fontWeight:"800",letterSpacing:.6,color:"#5B6478"},
  sizeChip:{alignSelf:"flex-start",backgroundColor:"#FFF1E6",borderRadius:999,paddingHorizontal:10,paddingVertical:4,marginTop:7},
  sizeChipText:{fontSize:11,fontWeight:"800",color:"#9A4A00"},
  price:{fontSize:16,fontWeight:"900",color:"#0B1226"},
  quantity:{flexDirection:"row",alignItems:"center",marginTop:6,marginLeft:-6},
  qtyButton:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  qtyCircle:{width:32,height:32,backgroundColor:"#FFF1E6",borderRadius:16,alignItems:"center",justifyContent:"center"},
  qtyText:{fontSize:17,lineHeight:20,fontWeight:"700",color:"#0B1226"},
  qtyValue:{fontSize:15,fontWeight:"800",marginHorizontal:2,minWidth:20,textAlign:"center",color:"#0B1226"},
  footer:{paddingHorizontal:20,paddingTop:16,paddingBottom:112,backgroundColor:"#FFFFFF",borderTopLeftRadius:20,borderTopRightRadius:20,elevation:6,shadowColor:"#0B1226",shadowOffset:{width:0,height:-4},shadowOpacity:0.08,shadowRadius:16},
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
  emptyTitle:{fontSize:30,lineHeight:35,fontWeight:"900",letterSpacing:-.8,color:"#0B1226",marginTop:10},
  emptyMuted:{lineHeight:20,marginBottom:8},
});

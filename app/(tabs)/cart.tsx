import React, { useContext } from "react";
import { View, Text, FlatList, Image, StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { CartContext } from "../../src/context/CartContext";

export default function Cart() {
  const { cartItems, increaseQuantity, decreaseQuantity, removeItem } = useContext(CartContext);
  const total = cartItems.reduce((sum: number, item: any) => sum + Number(item.price) * item.quantity, 0);

  if (!cartItems.length) return (
    <SafeAreaView style={styles.empty}>
      <Text style={styles.eyebrow}>YOUR BAG</Text>
      <Text style={styles.emptyTitle}>Nothing in your bag yet.</Text>
      <Text style={styles.muted}>Find your next favourite and it’ll show up here.</Text>
      <TouchableOpacity style={styles.blackButton} onPress={() => router.replace("/home")}><Text style={styles.buttonText}>SHOP THE COLLECTION</Text></TouchableOpacity>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.page} edges={["top"]}>
      <View style={styles.header}><Text style={styles.eyebrow}>DNATSHIRT</Text><Text style={styles.title}>Your bag</Text><Text style={styles.muted}>{cartItems.length} {cartItems.length === 1 ? "item" : "items"}</Text></View>
      <FlatList data={cartItems} keyExtractor={(item: any) => `${item.id}-${item.size}`} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} renderItem={({ item }: any) => (
        <View style={styles.card}>
          {item.image ? <Image source={{ uri: item.image }} style={styles.image} /> : <View style={[styles.image, styles.imageFallback]}><Text style={styles.fallbackText}>DNA</Text></View>}
          <View style={styles.details}>
            <View style={styles.productHead}><Text style={styles.name} numberOfLines={2}>{item.name}</Text><TouchableOpacity onPress={() => removeItem(item.id, item.size)}><Text style={styles.remove}>REMOVE</Text></TouchableOpacity></View>
            <Text style={styles.meta}>Size {item.size}</Text><View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 9 }}><Text style={styles.price}>₹{Number(item.price).toLocaleString("en-IN")}</Text>{Number(item.originalPrice) > Number(item.price) && <Text style={{ color: "#737373", fontSize: 12, textDecorationLine: "line-through" }}>₹{Number(item.originalPrice).toLocaleString("en-IN")}</Text>}</View>
            <View style={styles.quantity}><TouchableOpacity style={styles.qtyButton} onPress={() => decreaseQuantity(item.id, item.size)}><Text style={styles.qtyText}>−</Text></TouchableOpacity><Text style={styles.qtyValue}>{item.quantity}</Text><TouchableOpacity style={styles.qtyButton} onPress={() => increaseQuantity(item.id, item.size)}><Text style={styles.qtyText}>+</Text></TouchableOpacity></View>
          </View>
        </View>
      )} />
      <View style={styles.footer}><View style={styles.totalRow}><Text style={styles.totalLabel}>Subtotal</Text><Text style={styles.total}>₹{total.toLocaleString("en-IN")}</Text></View><Text style={styles.footerNote}>Delivery and taxes calculated at checkout.</Text><TouchableOpacity style={styles.blackButton} onPress={() => router.push("/checkout")}><Text style={styles.buttonText}>CHECK OUT</Text></TouchableOpacity></View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:"#fff"},header:{paddingHorizontal:20,paddingTop:16,paddingBottom:18},eyebrow:{fontSize:11,fontWeight:"800",letterSpacing:1.5,color:"#737373"},title:{fontSize:32,fontWeight:"900",letterSpacing:-1,color:"#111",marginTop:7},muted:{fontSize:14,color:"#737373",marginTop:5},list:{paddingHorizontal:16,paddingBottom:16},card:{flexDirection:"row",paddingVertical:14,borderBottomWidth:1,borderColor:"#e5e5e5"},image:{width:112,height:132,backgroundColor:"#f3f3f3",marginRight:14},imageFallback:{alignItems:"center",justifyContent:"center"},fallbackText:{fontSize:18,fontWeight:"900",color:"#aaa"},details:{flex:1},productHead:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start",gap:6},name:{flex:1,fontSize:15,fontWeight:"700",color:"#111"},remove:{fontSize:10,fontWeight:"700",letterSpacing:.6,color:"#737373"},meta:{fontSize:13,color:"#737373",marginTop:7},price:{fontSize:15,fontWeight:"700",color:"#111",marginTop:9},quantity:{flexDirection:"row",alignItems:"center",marginTop:13},qtyButton:{width:30,height:30,borderWidth:1,borderColor:"#d4d4d4",borderRadius:20,alignItems:"center",justifyContent:"center"},qtyText:{fontSize:18,color:"#111"},qtyValue:{fontSize:14,fontWeight:"700",marginHorizontal:13,color:"#111"},footer:{paddingHorizontal:20,paddingTop:16,paddingBottom:105,borderTopWidth:1,borderColor:"#eee",backgroundColor:"#fff"},totalRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},totalLabel:{fontSize:16,fontWeight:"700",color:"#111"},total:{fontSize:18,fontWeight:"800",color:"#111"},footerNote:{fontSize:12,color:"#737373",marginTop:6,marginBottom:12},blackButton:{height:54,backgroundColor:"#111",borderRadius:30,alignItems:"center",justifyContent:"center",paddingHorizontal:22,marginTop:12},buttonText:{fontSize:13,fontWeight:"800",letterSpacing:1,color:"#fff"},empty:{flex:1,backgroundColor:"#fff",justifyContent:"center",padding:28},emptyTitle:{fontSize:32,lineHeight:36,fontWeight:"900",letterSpacing:-.8,color:"#111",marginTop:12},
});

import { storefrontSellerId } from "../../src/services/productScope";
import { useContext, useEffect, useState } from "react";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthContext } from "../../src/context/AuthContext";
import ProductCard from "../../src/components/ProductCard";
import { WishlistContext } from "../../src/context/WishlistContext";
import { watchAvailableProducts } from "../../src/services/productService";
import GradientBackground from "../../src/components/GradientBackground";
import YouMayAlsoLike from "../../src/components/YouMayAlsoLike";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";
import { CartContext } from "../../src/context/CartContext";
import { sizesForCategory } from "../../src/types/Product";
import { showPremiumAlert } from "../../src/components/PremiumDialog";
import { ActivityIndicator } from "react-native";

export default function Wishlist() {
  const { user, accountType, loading: authLoading } = useContext(AuthContext);
  const ownerId = storefrontSellerId(accountType, user);
  const { wishlistItems, ready, failed, retry } = useContext(WishlistContext);
  const [catalog, setCatalog] = useState<Map<
    string,
    import("../../src/types/Product").Product
  > | null>(null);
  const [attempt, again] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const { addToCart } = useContext(CartContext);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (authLoading) return;
    setOffline(false);
    setCatalog(null);
    return watchAvailableProducts(
      (products) => setCatalog(new Map(products.map((p) => [p.id, p]))),
      () => setOffline(true),
      ownerId,
    );
  }, [authLoading, ownerId, attempt]);
  const visibleWishlistItems =
    ready && catalog && !authLoading
      ? wishlistItems.flatMap(({ id }: { id: string }) =>
          catalog.has(id) ? [catalog.get(id)!] : [],
        )
      : [];
  // Filter chips come from the real saved items only.
  const categories = [
    "All",
    ...Array.from(new Set(visibleWishlistItems.map((item: any) => item.category).filter(Boolean))),
  ];
  const filteredItems =
    selectedCategory === "All"
      ? visibleWishlistItems
      : visibleWishlistItems.filter((item: any) => item.category === selectedCategory);

  const handleAddToCart = (item: any) => {
    const inStockSizes = sizesForCategory(item.category).filter(
      (size) => Number(item.stockBySize?.[size]) > 0,
    );
    if (inStockSizes.length === 1) {
      addToCart({
        id: item.id,
        name: item.name,
        price: Number(item.price),
        originalPrice: Number(item.originalPrice ?? item.price),
        image: item.image,
        size: inStockSizes[0],
        stockBySize: item.stockBySize,
      });
      showPremiumAlert("Added to cart", `${item.name} (${inStockSizes[0]}) is in your cart.`);
      return;
    }
    // More than one size (or none in stock): choose on the product page.
    router.push({ pathname: "/product/[id]", params: { id: item.id } });
  };

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View accessibilityLabel="DNA TSHIRT">
          <Svg width={92} height={38} viewBox="0 0 118 46">
            <Defs>
              <SvgLinearGradient id="dnaAWishlist" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FF8A00" />
                <Stop offset="1" stopColor="#FF2E7E" />
              </SvgLinearGradient>
            </Defs>
            <SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">
              DN<TSpan fill="url(#dnaAWishlist)">A</TSpan>
            </SvgText>
          </Svg>
          <Text style={styles.logoSub}>T S H I R T</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          style={styles.notificationButton}
          onPress={() => router.push("/notification")}
        >
          <Ionicons
            name="notifications-outline"
            size={21}
            color={colors.black}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.titleRow}>
        <View>
          <Text numberOfLines={1} style={styles.eyebrow}>YOUR COLLECTION</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.title}>My Wishlist</Text>
        </View>
        <View style={styles.countBadge}>
          <Text numberOfLines={1} style={styles.countText}>
            {visibleWishlistItems.length} {visibleWishlistItems.length === 1 ? "item" : "items"}
          </Text>
        </View>
      </View>
      <Text numberOfLines={1} style={styles.subtitle}>
        {visibleWishlistItems.length === 1
          ? "1 item saved for later"
          : `${visibleWishlistItems.length} items saved for later`}
      </Text>

      {visibleWishlistItems.length > 0 && categories.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsRow}
        >
          {categories.map((category) => {
            const selected = category === selectedCategory;
            return (
              <TouchableOpacity
                key={category}
                accessibilityRole="button"
                accessibilityLabel={`Filter ${category}`}
                accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => setSelectedCategory(category)}
                activeOpacity={0.85}
              >
                {selected ? (
                  <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.chipInner}>
                    <Text numberOfLines={1} style={styles.chipTextSelected}>{category}</Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.chipInner}>
                    <Text numberOfLines={1} style={styles.chipText}>{category}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <FlatList
        data={filteredItems}
        numColumns={2}
        keyExtractor={(item) => item.id}
        columnWrapperStyle={
          filteredItems.length ? styles.columns : undefined
        }
        contentContainerStyle={
          filteredItems.length
            ? styles.listContent
            : styles.emptyListContent
        }
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={styles.itemWrap}>
            <ProductCard item={item} fullWidth />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Add ${item.name} to cart`}
              style={styles.addButton}
              onPress={() => handleAddToCart(item)}
              activeOpacity={0.85}
            >
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.addButtonInner}>
                <Ionicons name="cart-outline" size={15} color="#FFFFFF" />
                <Text numberOfLines={1} style={styles.addButtonText}>Add to Cart</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          failed || offline ? (
            <View style={styles.stateCard}>
              <Ionicons name="cloud-offline-outline" size={30} color="#FF2E7E" />
              <Text numberOfLines={1} style={styles.emptyTitle}>WISHLIST UNAVAILABLE</Text>
              <Text style={styles.emptyText}>Check your connection and try again.</Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.retryButton}
                onPress={() => {
                  if (failed) retry();
                  again((n) => n + 1);
                }}
              >
                <Text style={styles.retryButtonText}>Tap to retry</Text>
              </TouchableOpacity>
            </View>
          ) : !ready || !catalog ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color="#FF2E7E" />
              <Text style={styles.emptyText}>Loading wishlist…</Text>
            </View>
          ) : wishlistItems.length ? (
            <View style={styles.stateCard}>
              <Ionicons name="shirt-outline" size={30} color="#FF2E7E" />
              <Text numberOfLines={1} style={styles.emptyTitle}>CURRENTLY UNAVAILABLE</Text>
              <Text style={styles.emptyText}>Saved products are currently unavailable.</Text>
            </View>
          ) : (
            <View>
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="heart-outline" size={27} color="#FF2E7E" />
              </View>
              <Text numberOfLines={1} style={styles.emptyTitle}>NOTHING SAVED YET</Text>
              <Text style={styles.emptyText}>
                {"Save items " +
                  (user ? "on this device." : "for this guest session.")}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.shopButton}
                onPress={() => router.push("/home")}
                activeOpacity={0.85}
              >
                <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.shopButtonInner}>
                  <Text numberOfLines={1} style={styles.shopButtonText}>EXPLORE THE COLLECTION</Text>
                  <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                </LinearGradient>
              </TouchableOpacity>
            </View>
            <YouMayAlsoLike products={catalog ? Array.from(catalog.values()) : []} excludeIds={wishlistItems.map((i: any) => i.id)} />
            </View>
          )
        }
      />
    </SafeAreaView>
    </GradientBackground>
  );
}

const colors = {
  black: "#0B1226",
  gray: "#5B6478",
  light: "#FFE3EE",
  line: "#E6E6E6",
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  logoSub: {
    color: colors.black,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 4.5,
    marginTop: -2, lineHeight: 14, },
  // Keep the horizontal chip row at chip height; without this it stretches
  // vertically in the screen column and the chips become tall ovals.
  chipsScroll: { flexGrow: 0, flexShrink: 0 },
  chipsRow: { gap: 8, paddingBottom: 12, alignItems: "center" },
  chip: {
    height: 38,
    alignSelf: "center",
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.75)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
  },
  chipSelected: { borderColor: "transparent" },
  chipInner: { height: 38, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", borderRadius: 999 },
  chipText: { color: colors.black, fontSize: 12, fontWeight: "800" },
  chipTextSelected: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  itemWrap: { width: "48.5%", marginBottom: 14 },
  addButton: { borderRadius: 999, overflow: "hidden" },
  addButtonInner: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 999,
  },
  addButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between", gap: 12, },
  eyebrow: {
    color: "#B04A6B",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 5, lineHeight: 14, },
  title: {
    color: colors.black,
    fontSize: 32,
    lineHeight: 37,
    fontWeight: "900",
    letterSpacing: -1,
  },
  countBadge: {
    minWidth: 30,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FF2E7E",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginBottom: 0, flexShrink: 0, },
  countText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  subtitle: {
    color: colors.gray,
    fontSize: 14,
    marginTop: 6,
    marginBottom: 12, lineHeight: 20, },
  listContent: { paddingBottom: 126 },
  columns: { justifyContent: "space-between" },
  emptyListContent: { flexGrow: 1, paddingBottom: 126 },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.85)",
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 36,
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  stateCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.85)",
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 36,
    marginBottom: 110,
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  retryButton: { minHeight: 48, justifyContent: "center", paddingHorizontal: 20, borderRadius: 999, backgroundColor: "#0B1226", marginTop: 8 },
  retryButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.light,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  emptyTitle: {
    color: colors.black,
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  emptyText: {
    maxWidth: 260,
    color: colors.gray,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },
  shopButton: {
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 21,
  },
  shopButtonInner: {
    minHeight: 52,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderRadius: 999,
  },
  shopButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
});

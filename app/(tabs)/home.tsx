import { StoreRow } from "../../src/components/StoreDirectory";
import { ProductSkeletons } from "../../src/components/StoreSkeleton";
import { storefrontSellerId } from "../../src/services/productScope";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard, Animated, Easing,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from "react-native-svg";

import { AuthContext } from "../../src/context/AuthContext";
import BannerSlider from "../../src/components/BannerSlider";
import ProductCard from "../../src/components/ProductCard";
import { getAvailableProducts, watchAvailableProducts } from "../../src/services/productService";
import BottomNavigation from "../../src/components/BottomNavigation";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";
import { PRODUCT_CATEGORIES } from "../../src/constants/productCategories";
import { mergeCategories } from "../../src/utils/categories";
import { matchesSearch } from "../../src/services/storefrontHelpers";
import { ALL_PRODUCT_SIZES, type Product, type ProductSize } from "../../src/types/Product";
type PriceRange = "any" | "under500" | "500to999" | "1000plus";
const PRICE_RANGES: { label: string; value: PriceRange }[] = [
  { label: "Any price", value: "any" },
  { label: "Under ₹500", value: "under500" },
  { label: "₹500–₹999", value: "500to999" },
  { label: "₹1,000+", value: "1000plus" },
];



const HINT_HEIGHT = 24;

function RollingHint({ hints }: { hints: readonly string[] }) {
  const offset = useRef(new Animated.Value(0)).current;
  const focused = useIsFocused();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    offset.setValue(0);
    if (!focused || hints.length < 2 || reduceMotion) return;
    // The last panel repeats the first, so the loop resets without a flash.
    const slide = Animated.loop(Animated.sequence(hints.map((_, index) =>
      Animated.timing(offset, {
        toValue: -(index + 1) * HINT_HEIGHT,
        delay: 1750,
        duration: 450,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    )));
    slide.start();
    return () => slide.stop();
  }, [focused, hints, offset, reduceMotion]);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.hintWindow}
    >
      <Animated.View style={{ height: (hints.length + 1) * HINT_HEIGHT, transform: [{ translateY: offset }] }}>
        {[...hints, hints[0]].map((hint, index) => (
          <Text key={index} numberOfLines={1} maxFontSizeMultiplier={1.2}
            style={styles.hintText}>
            {hint}...
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

export default function Home() {
  const { user, accountType, loading: authLoading } = useContext(AuthContext);
  const ownerId = storefrontSellerId(accountType, user);
  const listRef = useRef<FlatList<Product> | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const categories = useMemo(() => [
    "All", ...mergeCategories(PRODUCT_CATEGORIES, products.map((item) => item.category)),
  ], [products]);
  const [suggest,showSuggestions]=useState(false);
  const [search, setSearch] = useState("");
  const searchHints = useMemo(() => {
    const hints = categories.filter((c) => c !== "All").map((c) => c.toLowerCase());
    return hints.length ? hints : ["t-shirts", "shoes", "oversized"];
  }, [categories]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [catalogOffset, setCatalogOffset] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);
  const [priceRange, setPriceRange] = useState<PriceRange>("any");
  const [offersOnly, setOffersOnly] = useState(false);
  const [sort, setSort] = useState<"Default" | "Price low to high" | "Price high to low">("Default");

  useEffect(() => {
    if (authLoading) return;
    const unsubscribe = watchAvailableProducts((data) => {
      setProducts(data as Product[]);
      setLoading(false);
    }, () => {
      setProducts([]);
      setLoading(false);
    }, ownerId);
    return unsubscribe;
  }, [authLoading, ownerId]);

  const loadProducts = async (isRefresh = false) => {
    try {
      if (authLoading) return;
      if (isRefresh) setRefreshing(true);
      const data = await getAvailableProducts(ownerId);
      setProducts(data as Product[]);
    } catch {
      if (!isRefresh) setProducts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    if (authLoading) return [];
    const matches = products.filter((item) => {
      if (ownerId && item.ownerId !== ownerId) return false;
      const name = item.name?.toLowerCase() ?? "";
      const category = item.category?.toLowerCase() ?? name;
      const price = Number(item.price || 0);
      const originalPrice = Number(item.originalPrice ?? item.price ?? 0);
      const matchSearch = matchesSearch(name, category, searchTerm);
      const matchCategory = selectedCategory === "All" || category.includes(selectedCategory.toLowerCase());
      const matchSize = selectedSize === null || Number(item.stockBySize?.[selectedSize] ?? 0) > 0;
      const matchPrice = priceRange === "any"
        || (priceRange === "under500" && price < 500)
        || (priceRange === "500to999" && price >= 500 && price < 1000)
        || (priceRange === "1000plus" && price >= 1000);
      const matchOffer = !offersOnly || originalPrice > price;
      return matchSearch && matchCategory && matchSize && matchPrice && matchOffer;
    });
    if (sort === "Default") return matches;
    const direction = sort === "Price low to high" ? 1 : -1;
    return matches.sort((a, b) => direction * (Number(a.price) - Number(b.price)));
  }, [products, search, selectedCategory, selectedSize, priceRange, offersOnly, authLoading, ownerId, sort]);

  const renderHeader = () => (
    <View style={styles.headerContent}>
      <View style={styles.topBar}>
        <View accessibilityLabel="DNA TSHIRT">
          <Svg width={136} height={44} viewBox="0 0 150 46">
            <Defs>
              <SvgLinearGradient id="dnaLogo13" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FF8A00" />
                <Stop offset="1" stopColor="#FF2E7E" />
              </SvgLinearGradient>
            </Defs>
            {/* Logo 13 — rounded bold DNA, home top only; — rounded DNA, navy D/N, orange-pink gradient A */}
            <Path
              d="M13 38 V8 H29 Q45 8 45 23 Q45 38 29 38 H13"
              fill="none"
              stroke="#0B1226"
              strokeWidth={11}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M58 38 V8 L84 38 V8"
              fill="none"
              stroke="#0B1226"
              strokeWidth={11}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M92 38 L110 8 L128 38 M99 27 H121"
              fill="none"
              stroke="url(#dnaLogo13)"
              strokeWidth={11}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
          <Text style={styles.logoSub}>T S H I R T</Text>
        </View>

        <View style={styles.topActions}>
        <Pressable
          accessibilityLabel="Open notifications"
          style={styles.iconButton}
          onPress={() => router.push("/notification")}
        >
          <Ionicons name="notifications-outline" size={22} color="#0B1226" />
          <View style={styles.notifyDot} />
        </Pressable>
        <Pressable accessibilityLabel="Open cart" style={styles.iconButton} onPress={() => router.push("/cart")}>
          <Ionicons name="bag-outline" size={22} color="#0B1226" />
        </Pressable>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={20} color="#6B7280" />
        <View style={{ flex: 1, justifyContent: "center" }}>
          {!search && <RollingHint key={searchHints.join("|")} hints={searchHints} />}
          <TextInput
            returnKeyType="search"
            accessibilityLabel="Search products"
            value={search}
            onChangeText={v => { setSearch(v); showSuggestions(true); }}
            onSubmitEditing={() => showSuggestions(false)}
            style={styles.searchInput}
          />
        </View>
        {!search && (
          <Pressable accessibilityLabel="Filter products" onPress={() => { Keyboard.dismiss(); setFilterOpen(true); }}>
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:0}} style={styles.searchFilter}>
              <Ionicons name="options-outline" size={19} color="#FFFFFF" />
            </LinearGradient>
          </Pressable>
        )}
        {search.length > 0 && (
          <Pressable
            accessibilityLabel="Clear search"
            hitSlop={10}
            onPress={() => setSearch("")}
          >
            <Ionicons name="close-circle" size={19} color="#9CA3AF" />
          </Pressable>
        )}
      </View>

      {suggest && !!search.trim() && <ScrollView horizontal keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={{gap:8,paddingHorizontal:18}}>
        {Array.from(new Set([...filteredProducts.map(p=>p.name),...categories.filter(c=>c!=="All"&&matchesSearch("",c,search))])).slice(0,6).map(name=>
          <Pressable key={name} accessibilityRole="button" onPress={()=>{setSearch(name);showSuggestions(false);Keyboard.dismiss()}} style={{minHeight:44,justifyContent:"center",paddingHorizontal:16,borderRadius:999,backgroundColor:"#FFFFFF",elevation:1,shadowColor:"#0B1226",shadowOffset:{width:0,height:3},shadowOpacity:0.06,shadowRadius:8}}><Text style={{color:"#0B1226",fontWeight:"700",fontSize:13}}>{name}</Text></Pressable>)}
      </ScrollView>}
      <BannerSlider
        onSelectCategory={(category) => {
          setSelectedCategory(category);
          setSearch("");
          setSelectedSize(null);
          setPriceRange("any");
          setOffersOnly(false);
          requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: catalogOffset, animated: true }));
        }}
      />

      {!authLoading && <StoreRow products={products} scope={ownerId} />}

      <View style={styles.sectionHeader} onLayout={(event) => setCatalogOffset(event.nativeEvent.layout.y + 16)}>
        <View><Text numberOfLines={1} style={styles.sectionTitle}>Trending Now</Text><LinearGradient colors={["#FF8A00","#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:0}} style={styles.titleUnderline} /></View>
        <View style={styles.sectionActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="See all products" hitSlop={8} onPress={() => { setSelectedCategory("All"); setSearch(""); setSelectedSize(null); setPriceRange("any"); setOffersOnly(false); }}><Text numberOfLines={1} style={styles.seeAll}>See All ›</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Filter products" style={styles.filterButton} onPress={() => setFilterOpen(true)}>
            <Ionicons name="options-outline" size={16} color="#0B1226" />
            <Text numberOfLines={1} style={styles.filterButtonText}>Filter</Text>
            {(selectedSize || priceRange !== "any" || offersOnly) && <View style={styles.filterBadge}><Text style={styles.filterBadgeText}>{Number(Boolean(selectedSize)) + Number(priceRange !== "any") + Number(offersOnly)}</Text></View>}
          </Pressable>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryList}
      >
        {categories.map((category) => {
          const isSelected = selectedCategory === category;

          return (
            <Pressable
              key={category}
              onPress={() => setSelectedCategory(category)}
              style={styles.categoryChipWrap}
            >
              {isSelected ? (
                <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:0}} style={styles.categoryChip}>
                  <Ionicons name={category === "All" ? "grid-outline" : "shirt-outline"} size={15} color="#FFFFFF" />
                  <Text style={[styles.categoryText, styles.categoryTextSelected]}>{category}</Text>
                </LinearGradient>
              ) : (
                <View style={styles.categoryChip}>
                  <Ionicons name={category === "All" ? "grid-outline" : "shirt-outline"} size={15} color="#0B1226" />
                  <Text style={styles.categoryText}>{category}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>


      
    </View>
  );

    return (
    <GradientBackground>
    <SafeAreaView style={styles.container}>
        <FlatList keyboardDismissMode="on-drag"
          ref={listRef}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadProducts(true)}
              tintColor="#FF2E7E"
              colors={["#FF2E7E"]}
            />
          }
          data={filteredProducts}
          numColumns={2}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeader()}
          ListEmptyComponent={loading ? <ProductSkeletons /> :
            <View style={styles.emptyState}>
              <Ionicons name="shirt-outline" size={34} color="#FF2E7E" />
              <Text numberOfLines={1} style={styles.emptyTitle}>
                No products found
              </Text>
              <Text style={styles.emptyText}>
                Try another search or switch categories.
              </Text>
            </View>
          }
          columnWrapperStyle={styles.productRow}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <ProductCard item={item} photoFirst />
          )}
          showsVerticalScrollIndicator={false}
        />

      <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
        <View style={styles.filterBackdrop}>
          <Pressable accessibilityLabel="Close filters" style={styles.backdropDismiss} onPress={() => setFilterOpen(false)} />
          <View style={styles.filterSheet}>
            <View style={styles.filterTitleRow}>
              <View><Text style={styles.filterTitle}>Filter products</Text><Text style={styles.filterSubtitle}>Choose size, price and offers</Text></View>
              <Pressable accessibilityLabel="Close filters" hitSlop={10} onPress={() => setFilterOpen(false)}><Ionicons name="close" size={24} color="#0B1226" /></Pressable>
            </View>
            <ScrollView style={styles.filterContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.filterSectionTitle}>SORT BY</Text>
            <View style={styles.filterOptions}>
              {(["Default", "Price low to high", "Price high to low"] as const).map((option) => (
                <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: sort === option }} onPress={() => setSort(option)} style={[styles.filterChip, sort === option && styles.filterChipSelected]}>
                  <Text style={[styles.filterChipText, sort === option && styles.filterChipTextSelected]}>{option}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.filterSectionTitle}>SIZE</Text>
            <View style={styles.filterOptions}>
              <Pressable onPress={() => setSelectedSize(null)} style={[styles.filterChip, selectedSize === null && styles.filterChipSelected]}><Text style={[styles.filterChipText, selectedSize === null && styles.filterChipTextSelected]}>Any size</Text></Pressable>
              {ALL_PRODUCT_SIZES.map((size) => <Pressable key={size} onPress={() => setSelectedSize(selectedSize === size ? null : size)} style={[styles.filterChip, selectedSize === size && styles.filterChipSelected]}><Text style={[styles.filterChipText, selectedSize === size && styles.filterChipTextSelected]}>{size}</Text></Pressable>)}
            </View>
            <Text style={styles.filterSectionTitle}>PRICE</Text>
            <View style={styles.filterOptions}>{PRICE_RANGES.map((range) => <Pressable key={range.value} onPress={() => setPriceRange(range.value)} style={[styles.filterChip, priceRange === range.value && styles.filterChipSelected]}><Text style={[styles.filterChipText, priceRange === range.value && styles.filterChipTextSelected]}>{range.label}</Text></Pressable>)}</View>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: offersOnly }} onPress={() => setOffersOnly((value) => !value)} style={styles.offerToggle}>
              <View style={[styles.offerCheck, offersOnly && styles.offerCheckSelected]}>{offersOnly && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}</View>
              <View style={styles.offerCopy}><Text style={styles.offerTitle}>Offers only</Text><Text style={styles.offerHint}>Show products with a reduced price</Text></View>
              <Ionicons name="pricetag-outline" size={19} color="#0B1226" />
            </Pressable>
            </ScrollView>
            <View style={styles.filterFooter}>
              <Pressable onPress={() => { setSelectedSize(null); setPriceRange("any"); setOffersOnly(false); setSort("Default"); }} style={styles.clearFilters}><Text style={styles.clearFiltersText}>Clear all</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => { setFilterOpen(false); requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: catalogOffset, animated: true })); }} style={styles.applyFilters}>
                <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.applyFiltersInner}>
                  <Text style={styles.applyFiltersText}>Show {filteredProducts.length} products</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <BottomNavigation />

    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },

  listContent: {
    paddingHorizontal: 18, paddingTop: 14,
    paddingBottom: 110,
  },

  headerContent: {
    gap: 16,
  },

  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },

  logoSub: {
    color: "#0B1226",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 6.5,
    marginTop: -2, lineHeight: 17, },

  iconButton: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    elevation: 2,
    height: 44,
    justifyContent: "center",
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: 44,
  },

  topActions: { flexDirection: "row", gap: 10 },
  notifyDot: { position: "absolute", top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: "#FF2E7E" },
  searchFilter: { width: 48, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  titleUnderline: { width: 44, height: 3, borderRadius: 2, marginTop: 3 },
  seeAll: { color: "#0B1226", fontSize: 13, fontWeight: "700" },
  searchBox: {
    alignItems: "center",
    backgroundColor: "#FFFCFA",
    borderRadius: 999,
    elevation: 2,
    flexDirection: "row",
    minHeight: 56,
    paddingHorizontal: 16,
    paddingRight: 8,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },

  hintWindow: { position: "absolute", left: 10, right: 10, height: HINT_HEIGHT, overflow: "hidden" },
  hintText: { height: HINT_HEIGHT, lineHeight: HINT_HEIGHT, fontSize: 15, color: "#737373", flexShrink: 0 },
  searchInput: {
    color: "#0B1226",
    fontSize: 15,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },

  sectionActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  filterButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: "#FFFFFF", borderRadius: 999, paddingHorizontal: 14, backgroundColor: "#FFFFFF", elevation: 1, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8 },
  filterButtonText: { color: "#0B1226", fontSize: 12, fontWeight: "700" },
  filterBadge: { minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, backgroundColor: "#FF2E7E" },
  filterBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  filterBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(15,23,42,0.48)" },
  backdropDismiss: { ...StyleSheet.absoluteFillObject },
  filterSheet: { maxHeight: "86%", borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: "#FFFFFF", paddingHorizontal: 20, paddingTop: 22, paddingBottom: 28 },
  filterTitleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 22 },
  filterContent: { flexShrink: 1 },
  filterTitle: { color: "#0B1226", fontSize: 21, fontWeight: "800" },
  filterSubtitle: { color: "#6B7280", fontSize: 13, marginTop: 4 },
  filterSectionTitle: { color: "#6B7280", fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginBottom: 10, marginTop: 4 },
  filterOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  filterChip: { minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 20, paddingHorizontal: 14, backgroundColor: "#FFFFFF" },
  filterChipSelected: { borderColor: "#0B1226", backgroundColor: "#0B1226" },
  filterChipText: { color: "#374151", fontSize: 13, fontWeight: "600" },
  filterChipTextSelected: { color: "#FFFFFF" },
  offerToggle: { minHeight: 66, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 14, paddingHorizontal: 14, marginTop: 2 },
  offerCheck: { width: 21, height: 21, borderWidth: 1, borderColor: "#9CA3AF", borderRadius: 6, alignItems: "center", justifyContent: "center" },
  offerCheckSelected: { borderColor: "#FF2E7E", backgroundColor: "#FF2E7E" },
  offerCopy: { flex: 1 },
  offerTitle: { color: "#0B1226", fontSize: 14, fontWeight: "700" },
  offerHint: { color: "#6B7280", fontSize: 12, marginTop: 3 },
  filterFooter: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 22 },
  clearFilters: { minHeight: 52, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  clearFiltersText: { color: "#4B5563", fontSize: 14, fontWeight: "700" },
  applyFilters: { flex: 1, borderRadius: 999, overflow: "hidden" },
  applyFiltersInner: { minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 999, paddingHorizontal: 16 },
  applyFiltersText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between", gap: 12, },

  sectionTitle: {
    color: "#0B1226",
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: -0.4, lineHeight: 28, },

  productCount: {
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "600",
  },

  categoryList: {
    gap: 10,
    paddingBottom: 6,
  },

  categoryChipWrap: { borderRadius: 999 },
  categoryChip: {
    backgroundColor: "#FFFCFA",
    borderRadius: 999,
    minHeight: 44,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    elevation: 1,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  categoryChipSelected: {
    backgroundColor: "#0B1226",
  },

  categoryText: {
    color: "#4B5563",
    fontSize: 14,
    fontWeight: "700",
  },

  categoryTextSelected: {
    color: "#FFFFFF",
  },

  productRow: {
    justifyContent: "space-between",
  },

  emptyState: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    marginTop: 10,
    padding: 28,
  },

  emptyTitle: {
    color: "#0B1226",
    fontSize: 17,
    fontWeight: "800",
    marginTop: 10,
  },

  emptyText: {
    color: "#6B7280",
    fontSize: 14,
    marginTop: 6,
    textAlign: "center",
  },

});

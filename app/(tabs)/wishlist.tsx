import { useContext, useEffect, useState } from "react";
import {
  FlatList,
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

export default function Wishlist() {
  const { user, accountType, loading: authLoading } = useContext(AuthContext);
  const ownerId =
    accountType === "admin" ? (user?.uid as string | undefined) : undefined;
  const { wishlistItems, ready, failed, retry } = useContext(WishlistContext);
  const [catalog, setCatalog] = useState<Map<
    string,
    import("../../src/types/Product").Product
  > | null>(null);
  const [attempt, again] = useState(0);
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

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.wordmark}>DNA TSHIRT</Text>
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
          <Text style={styles.eyebrow}>YOUR COLLECTION</Text>
          <Text style={styles.title}>WISHLIST</Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{visibleWishlistItems.length}</Text>
        </View>
      </View>
      <Text style={styles.subtitle}>
        {visibleWishlistItems.length === 1
          ? "1 item saved for later"
          : `${visibleWishlistItems.length} items saved for later`}
      </Text>

      <FlatList
        data={visibleWishlistItems}
        numColumns={2}
        keyExtractor={(item) => item.id}
        columnWrapperStyle={
          visibleWishlistItems.length ? styles.columns : undefined
        }
        contentContainerStyle={
          visibleWishlistItems.length
            ? styles.listContent
            : styles.emptyListContent
        }
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <ProductCard item={item} />}
        ListEmptyComponent={
          failed || offline ? (
            <TouchableOpacity
              onPress={() => {
                if (failed) retry();
                again((n) => n + 1);
              }}
            >
              <Text>Wishlist unavailable · Tap to retry</Text>
            </TouchableOpacity>
          ) : !ready || !catalog ? (
            <Text>Loading wishlist…</Text>
          ) : wishlistItems.length ? (
            <Text>Saved products are currently unavailable.</Text>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="heart-outline" size={27} color={colors.black} />
              </View>
              <Text style={styles.emptyTitle}>NOTHING SAVED YET</Text>
              <Text style={styles.emptyText}>
                {"Save items " +
                  (user ? "on this device." : "for this guest session.")}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.shopButton}
                onPress={() => router.push("/home")}
                activeOpacity={0.8}
              >
                <Text style={styles.shopButtonText}>
                  EXPLORE THE COLLECTION
                </Text>
                <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const colors = {
  black: "#111111",
  gray: "#777777",
  light: "#F2F2F2",
  line: "#E6E6E6",
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 29,
  },
  wordmark: {
    color: colors.black,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.6,
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.light,
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  eyebrow: {
    color: colors.gray,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
    marginBottom: 4,
  },
  title: {
    color: colors.black,
    fontSize: 31,
    lineHeight: 36,
    fontWeight: "900",
    letterSpacing: -1,
  },
  countBadge: {
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.black,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  countText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  subtitle: {
    color: colors.gray,
    fontSize: 13,
    marginTop: 6,
    marginBottom: 18,
  },
  listContent: { paddingBottom: 126 },
  columns: { justifyContent: "space-between" },
  emptyListContent: { flexGrow: 1, paddingBottom: 126 },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingBottom: 35,
  },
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
    minHeight: 48,
    backgroundColor: colors.black,
    borderRadius: 5,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginTop: 21,
  },
  shopButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
});

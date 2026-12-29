import { Shimmer } from "./StoreSkeleton";
import React, { useContext, useEffect, useState } from "react";

import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
} from "react-native";

import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  interpolate,
} from "react-native-reanimated";

import * as Haptics from "expo-haptics";

import { LinearGradient } from "expo-linear-gradient";
import { sizesForCategory } from "../types/Product";
import { getStorefrontSettings } from "../services/settingsService";
import {
  calculateDeliveryCharge,
  StorefrontSettings,
} from "../services/delivery";
import { WishlistContext } from "../context/WishlistContext";
import { logger } from "../utils/logger";

// Store delivery settings (settings/store via settingsService), fetched
// once and shared by every card. Same helper Cart/Checkout use, so the
// card's "+ ₹X delivery" / "Free delivery" matches the charged amount.
let settingsPromise: Promise<StorefrontSettings> | null = null;
const loadDeliverySettings = () => {
  if (!settingsPromise) {
    settingsPromise = getStorefrontSettings();
  }
  return settingsPromise;
};

// photoFirst (home grid): no size chips / star rating / delivery text,
// taller photo, compact details so the product photo stays clear.
function ProductPhoto({ uri, photoFirst }: { uri: string; photoFirst: boolean }) {
  const [pending, setPending] = useState(Boolean(uri && photoFirst));
  return (
    <View style={[styles.image, photoFirst && styles.imagePhotoFirst, { overflow: "hidden" }]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFillObject}
        resizeMode="cover" onLoadEnd={() => setPending(false)} />
      {pending && <Shimmer />}
    </View>
  );
}

export default function ProductCard({ item, photoFirst = false, fullWidth = false }: any) {
  const { wishlistItems, toggleWishlist } =
    useContext(WishlistContext);

  const [delivery, setDelivery] = useState<StorefrontSettings | null>(null);
  useEffect(() => {
    if (photoFirst) return;
    let alive = true;
    loadDeliverySettings().then((value) => { if (alive) setDelivery(value); });
    return () => { alive = false; };
  }, [photoFirst]);

  const price = Number(item.price) || 0;
  const deliveryCharge =
    delivery !== null ? calculateDeliveryCharge(price, delivery) : null;
  const freeDelivery = deliveryCharge === 0;

  // Only real rating data carried on the product; never invent a rating.
  const rating = Number(item.averageRating ?? item.rating) || 0;
  const reviewCount = Number(item.reviewCount ?? item.reviewsCount) || 0;

  // Sizes actually in stock, in category order (UK sizes for shoes).
  const availableSizes = sizesForCategory(item.category).filter(
    (size) => Number(item.stockBySize?.[size]) > 0
  );
  const shownSizes = availableSizes.slice(0, 4);
  const extraSizes = availableSizes.length - shownSizes.length;

  const isFavorite = wishlistItems.some(
    (wishlistItem: any) => wishlistItem.id === item.id
  );

  // Animation values
  const heartScale = useSharedValue(1);
  const burstProgress = useSharedValue(0);

  // Heart animation
  const heartAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  // Burst animations
  const burstTopStyle = useAnimatedStyle(() => ({
    opacity: interpolate(burstProgress.value, [0, 0.2, 1], [0, 1, 0]),
    transform: [
      { translateY: interpolate(burstProgress.value, [0, 1], [0, -30]) },
      { scale: interpolate(burstProgress.value, [0, 0.5, 1], [0, 1, 0.5]) },
    ],
  }));

  const burstLeftStyle = useAnimatedStyle(() => ({
    opacity: interpolate(burstProgress.value, [0, 0.2, 1], [0, 1, 0]),
    transform: [
      { translateX: interpolate(burstProgress.value, [0, 1], [0, -28]) },
      { translateY: interpolate(burstProgress.value, [0, 1], [0, -12]) },
    ],
  }));

  const burstRightStyle = useAnimatedStyle(() => ({
    opacity: interpolate(burstProgress.value, [0, 0.2, 1], [0, 1, 0]),
    transform: [
      { translateX: interpolate(burstProgress.value, [0, 1], [0, 28]) },
      { translateY: interpolate(burstProgress.value, [0, 1], [0, -12]) },
    ],
  }));

  const burstBottomStyle = useAnimatedStyle(() => ({
    opacity: interpolate(burstProgress.value, [0, 0.2, 1], [0, 1, 0]),
    transform: [
      { translateY: interpolate(burstProgress.value, [0, 1], [0, 25]) },
      { scale: interpolate(burstProgress.value, [0, 1], [0.5, 0.8]) },
    ],
  }));

  // Wishlist button handler
  const handleWishlist = async (event: any) => {
    event.stopPropagation();

    const willBeFavorite = !isFavorite;

    // Heart pop animation
    heartScale.value = withSequence(
      withSpring(1.5, {
        damping: 5,
        stiffness: 250,
      }),
      withSpring(1, {
        damping: 8,
        stiffness: 180,
      })
    );

    // Burst only when adding to wishlist
    if (willBeFavorite) {
      burstProgress.value = 0;
      burstProgress.value = withTiming(1, {
        duration: 450,
      });

      try {
        await Haptics.impactAsync(
          Haptics.ImpactFeedbackStyle.Medium
        );
      } catch (error) {
        logger.warn("Haptics unavailable:", error);
      }
    }

    toggleWishlist(item);
  };

  return (
    <TouchableOpacity
      style={[styles.card, fullWidth && styles.cardFullWidth]}
      activeOpacity={0.95}
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={() =>
        router.push({
          pathname: "/product/[id]",
          params: {
            id: item.id,
            name: item.name,
            price: item.price,
            originalPrice: item.originalPrice ?? item.price,
            image: item.image,
          },
        })
      }
    >
      {/* WISHLIST HEART */}
      <TouchableOpacity
        activeOpacity={1}
        style={[styles.heart, photoFirst && styles.heartPhotoFirst]}
        accessibilityRole="button"
        accessibilityLabel={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
        accessibilityState={{ selected: isFavorite }}
        onPress={handleWishlist}
      >
        <View style={[styles.heartAnimationContainer, photoFirst && styles.heartCircleSmall]}>
          {/* BURST PARTICLES */}
          <Animated.View
            style={[styles.burst, burstTopStyle]}
          >
            <Ionicons name="heart" size={10} color="#FF2E7E" />
          </Animated.View>

          <Animated.View
            style={[styles.burst, burstLeftStyle]}
          >
            <Ionicons name="heart" size={9} color="#FF8A00" />
          </Animated.View>

          <Animated.View
            style={[styles.burst, burstRightStyle]}
          >
            <Ionicons name="heart" size={9} color="#FF2E7E" />
          </Animated.View>

          <Animated.View
            style={[styles.burst, burstBottomStyle]}
          >
            <Ionicons name="heart" size={8} color="#FFB25E" />
          </Animated.View>

          {/* MAIN HEART */}
          <Animated.View style={heartAnimatedStyle}>
            <Ionicons
              name={isFavorite ? "heart" : "heart-outline"}
              size={14}
              color={isFavorite ? "#FF2E7E" : "#0B1226"}
            />
          </Animated.View>
        </View>
      </TouchableOpacity>

      {Number(item.originalPrice) > Number(item.price) && Number(item.originalPrice) > 0 && (
        <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.discountChip}>
          <Text numberOfLines={1} style={styles.discountText}>{Math.round((1 - Number(item.price) / Number(item.originalPrice)) * 100)}% OFF</Text>
        </LinearGradient>
      )}

      {/* PRODUCT IMAGE */}
      <ProductPhoto key={item.image} uri={item.image} photoFirst={photoFirst} />

      {/* PRODUCT DETAILS */}
      <View style={[styles.content, photoFirst && styles.contentPhotoFirst]}>
        <Text numberOfLines={1} style={styles.name}>
          {item.name}
        </Text>

        <View style={[styles.metaRow, photoFirst && styles.metaRowPhotoFirst]}>
          <Text numberOfLines={1} style={styles.category}>
            {item.category || "Streetwear"}
          </Text>
          {photoFirst && Number(item.stock) <= 0 && (
            <Text style={styles.outOfStock}>Out of stock</Text>
          )}
          {!photoFirst && rating > 0 && (
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={11} color="#FF8A00" />
              <Text style={styles.ratingText}>
                {rating.toFixed(1)}{reviewCount > 0 ? ` (${reviewCount})` : ""}
              </Text>
            </View>
          )}
        </View>

        {!photoFirst && (shownSizes.length > 0 ? (
          <View style={styles.sizeRow}>
            {shownSizes.map((size) => (
              <View key={size} style={styles.sizeChip}>
                <Text numberOfLines={1} style={styles.sizeText}>{size}</Text>
              </View>
            ))}
            {extraSizes > 0 && (
              <View style={styles.sizeChip}>
                <Text numberOfLines={1} style={styles.sizeText}>+{extraSizes}</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.sizeRow}>
            {Number(item.stock) <= 0 && (
              <Text style={styles.outOfStock}>Out of stock</Text>
            )}
          </View>
        ))}

        <View style={[styles.bottomRow, photoFirst && styles.bottomRowPhotoFirst]}>
          <View style={styles.priceGroup}>
            <View style={styles.priceLine}>
              <Text numberOfLines={1} style={styles.price}>₹{Number(item.price).toLocaleString("en-IN")}</Text>
              {Number(item.originalPrice) > Number(item.price) && (
                <><Text numberOfLines={1} style={styles.originalPrice}>₹{Number(item.originalPrice).toLocaleString("en-IN")}</Text><Text numberOfLines={1} style={styles.offText}>{Math.round((1 - Number(item.price) / Number(item.originalPrice)) * 100)}% OFF</Text></>
              )}
            </View>
            {!photoFirst && (
              <Text numberOfLines={1} style={freeDelivery ? styles.freeDelivery : styles.deliveryCharge}>
                {deliveryCharge !== null
                  ? freeDelivery
                    ? "Free delivery"
                    : `+ ₹${deliveryCharge.toLocaleString("en-IN")} delivery`
                  : " "}
              </Text>
            )}
          </View>

          <LinearGradient
            colors={["#FF8A00", "#FF2E7E"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.arrowButton, photoFirst && styles.arrowButtonSmall]}
          >
            <Ionicons name="arrow-forward" size={photoFirst ? 14 : 17} color="#FFFFFF" />
          </LinearGradient>
        </View>

      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 22,
    marginBottom: 10,
    width: "48%",
    elevation: 3,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
  },
  cardFullWidth: { width: "100%", marginBottom: 8 },
  discountChip: {
    position: "absolute",
    top: 10,
    left: 10,
    zIndex: 10,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  discountText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", letterSpacing: 0.4, lineHeight: 13, },

  heart: {
    position: "absolute",
    top: 8,
    right: 8,
    zIndex: 10,
    backgroundColor: "transparent",
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },

  // Visual circle is 26dp; the 44dp touch target above stays for tapping.
  heartAnimationContainer: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },

  heartPhotoFirst: {},
  heartCircleSmall: {},
  imagePhotoFirst: { aspectRatio: 1.02 },
  contentPhotoFirst: { paddingTop: 5, paddingBottom: 6 },
  metaRowPhotoFirst: { height: 13, marginTop: 0 },
  bottomRowPhotoFirst: { marginTop: 2 },
  arrowButtonSmall: { width: 26, height: 26, borderRadius: 13 },

  burst: {
    position: "absolute",
    zIndex: 5,
  },

  image: {
    width: "100%",
    aspectRatio: 1.45,
    backgroundColor: "#FFF1E6",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },

  content: {
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: 8,
  },

  name: {
    fontSize: 13,
    lineHeight: 15,
    fontWeight: "800",
    color: "#0B1226",
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 15,
    marginTop: 1,
  },
  category: {
    fontSize: 11,
    lineHeight: 14,
    color: "#5B6478",
    flexShrink: 1,
  },

  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 5,
  },

  price: {
    fontSize: 14,
    fontWeight: "900",
    color: "#0B1226", lineHeight: 17, },
  priceGroup: { flexShrink: 1 },
  priceLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 3, flexShrink: 0 },
  ratingText: { fontSize: 11, fontWeight: "800", color: "#0B1226", lineHeight: 14, },
  sizeRow: { flexDirection: "row", flexWrap: "nowrap", overflow: "hidden", gap: 4, height: 18, alignItems: "center", marginTop: 4 },
  sizeChip: {
    backgroundColor: "#FFE4F0",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  sizeText: { fontSize: 10, fontWeight: "800", color: "#0B1226", lineHeight: 13, },
  outOfStock: { fontSize: 11, fontWeight: "700", color: "#B91C1C", lineHeight: 14, },
  arrowButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  freeDelivery: { fontSize: 10, lineHeight: 12, fontWeight: "800", color: "#16A34A" },
  deliveryCharge: { fontSize: 10, lineHeight: 12, fontWeight: "700", color: "#5B6478" },
  offText: { fontSize: 10, fontWeight: "900", color: "#FF2E7E", lineHeight: 13, },
  originalPrice: { fontSize: 11, color: "#8A93A6", textDecorationLine: "line-through", lineHeight: 14, },
});

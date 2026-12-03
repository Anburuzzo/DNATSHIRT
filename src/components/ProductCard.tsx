
import React, { useContext } from "react";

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

import { WishlistContext } from "../context/WishlistContext";

export default function ProductCard({ item }: any) {
  const { wishlistItems, toggleWishlist } =
    useContext(WishlistContext);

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
        console.log("Haptics unavailable:", error);
      }
    }

    toggleWishlist(item);
  };

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.95}
      onPress={() =>
        router.push({
          pathname: "/product/[id]",
          params: {
            id: item.id,
            name: item.name,
            price: item.price,
            image: item.image,
          },
        })
      }
    >
      {/* WISHLIST HEART */}
      <TouchableOpacity
        activeOpacity={1}
        style={styles.heart}
        onPress={handleWishlist}
      >
        <View style={styles.heartAnimationContainer}>
          {/* BURST PARTICLES */}
          <Animated.View
            style={[styles.burst, burstTopStyle]}
          >
            <Ionicons name="heart" size={10} color="#F97316" />
          </Animated.View>

          <Animated.View
            style={[styles.burst, burstLeftStyle]}
          >
            <Ionicons name="heart" size={9} color="#EC4899" />
          </Animated.View>

          <Animated.View
            style={[styles.burst, burstRightStyle]}
          >
            <Ionicons name="heart" size={9} color="#EF4444" />
          </Animated.View>

          <Animated.View
            style={[styles.burst, burstBottomStyle]}
          >
            <Ionicons name="heart" size={8} color="#F59E0B" />
          </Animated.View>

          {/* MAIN HEART */}
          <Animated.View style={heartAnimatedStyle}>
            <Ionicons
              name={isFavorite ? "heart" : "heart-outline"}
              size={21}
              color={isFavorite ? "#EF4444" : "#111827"}
            />
          </Animated.View>
        </View>
      </TouchableOpacity>

      {/* PRODUCT IMAGE */}
      <Image
        source={{
          uri: item.image,
        }}
        style={styles.image}
        resizeMode="cover"
      />

      {/* PRODUCT DETAILS */}
      <View style={styles.content}>
        <Text numberOfLines={1} style={styles.name}>
          {item.name}
        </Text>

        <Text style={styles.category}>
          {item.category || "Streetwear"}
        </Text>

        <View style={styles.bottomRow}>
          <Text style={styles.price}>
            Rs. {item.price}
          </Text>

          <Ionicons
            name="arrow-forward-circle"
            size={24}
            color="#111827"
          />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#F3F4F6",
    borderRadius: 22,
    marginBottom: 16,
    overflow: "hidden",
    width: "48%",
  },

  heart: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 10,
    backgroundColor: "#FFFFFF",
    padding: 7,
    borderRadius: 22,
    elevation: 3,
  },

  heartAnimationContainer: {
    width: 22,
    height: 22,
    justifyContent: "center",
    alignItems: "center",
  },

  burst: {
    position: "absolute",
    zIndex: 5,
  },

  image: {
    width: "100%",
    height: 220,
  },

  content: {
    padding: 12,
  },

  name: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },

  category: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },

  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },

  price: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
});

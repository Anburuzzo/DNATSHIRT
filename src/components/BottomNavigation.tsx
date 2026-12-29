import React, { useEffect, useRef, useContext } from "react";
import { View, TouchableOpacity, StyleSheet, Animated, Text } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";

import { CartContext } from "../context/CartContext";
import { WishlistContext } from "../context/WishlistContext";

type Tab = {
  route: string;
  icon: string;
  label: string;
  match: string[];
};

export default function BottomNavigation() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { cartCount } = useContext(CartContext);
  const { wishlistCount } = useContext(WishlistContext);

  const tabs: Tab[] = [
    { route: "/home", icon: "home", label: "Home", match: ["/home", "/product"] },
    { route: "/wishlist", icon: "heart", label: "Wishlist", match: ["/wishlist"] },
    { route: "/cart", icon: "cart", label: "Cart", match: ["/cart"] },
    { route: "/orders", icon: "receipt", label: "Orders", match: ["/orders", "/tracking"] },
    { route: "/profile", icon: "person", label: "Profile", match: ["/profile", "/address", "/notification"] },
  ];

  return (
    <View style={[styles.outerWrapper, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        {tabs.map((tab) => {
          const isActive = tab.match.some((route) => pathname.startsWith(route));
          return (
            <TabButton
              key={tab.route}
              tab={tab}
              isActive={isActive}
              cartCount={cartCount}
              wishlistCount={wishlistCount}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabButton({
  tab,
  isActive,
  cartCount,
  wishlistCount,
}: {
  tab: Tab;
  isActive: boolean;
  cartCount: number;
  wishlistCount: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isActive ? 1.04 : 1,
      friction: 6,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, [isActive, scale]);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, {
        toValue: isActive ? 1.04 : 1,
        friction: 5,
        tension: 100,
        useNativeDriver: true,
      }),
    ]).start();

    router.push(tab.route as any);
  };

  const badgeCount = tab.route === "/wishlist" ? wishlistCount : tab.route === "/cart" ? cartCount : 0;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={badgeCount > 0 ? `${tab.label}, ${badgeCount} items` : tab.label}
      accessibilityState={{ selected: isActive }}
      activeOpacity={0.8}
      onPress={handlePress}
      style={styles.touchable}
    >
      <Animated.View style={[styles.tabButton, { transform: [{ scale }] }]}>
        {isActive && (
          <LinearGradient
            colors={["#FF8A00", "#FF2E7E"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFillObject}
          />
        )}
        <View style={styles.iconContainer}>
          <Ionicons
            name={(isActive ? tab.icon : `${tab.icon}-outline`) as any}
            size={23}
            color={isActive ? "#FFFFFF" : "#5B6478"}
          />
          {badgeCount > 0 && (
            <View style={styles.badge}>
              <Text numberOfLines={1} style={styles.badgeText}>{badgeCount > 99 ? "99+" : badgeCount}</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={1} style={[styles.label, isActive && styles.activeLabel]}>
          {tab.label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    position: "absolute",
    left: 18,
    right: 18,
    borderRadius: 20,
    zIndex: 999,
    elevation: 8,
    shadowColor: "#7A4A6B",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    backgroundColor: "#FFFFFF",
  },
  bar: {
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  touchable: {
    flex: 1,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  tabButton: {
    alignSelf: "stretch",
    marginHorizontal: 2,
    minHeight: 56,
    borderRadius: 16,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 6,
  },
  iconContainer: {
    position: "relative",
    width: 28,
    height: 26,
    justifyContent: "center",
    alignItems: "center",
  },
  label: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
    color: "#5B6478", lineHeight: 13, },
  activeLabel: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  badge: {
    position: "absolute",
    right: -10,
    top: -7,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: "#FF2E7E",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800", lineHeight: 11, },
});

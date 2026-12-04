import { useContext, useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { router, useRootNavigationState } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthContext } from "../src/context/AuthContext";

export default function Index() {
  const { user, loading: authLoading } = useContext(AuthContext);
  const rootNavigationState = useRootNavigationState();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.86)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, speed: 13, bounciness: 5, useNativeDriver: true }),
      Animated.timing(taglineOpacity, { toValue: 1, duration: 500, delay: 420, useNativeDriver: true }),
    ]);
    animation.start();

    return () => animation.stop();
  }, [opacity, scale, taglineOpacity]);

  useEffect(() => {
    // Wait for auth resolution and a mounted root navigator before replacing
    // the initial route; otherwise the nested (tabs) navigator may not exist yet.
    if (authLoading || !rootNavigationState?.key) return;
    const redirectTimer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
        if (finished) router.replace(user ? "/home" : "/login");
      });
    }, 1750);

    return () => clearTimeout(redirectTimer);
  }, [authLoading, opacity, rootNavigationState?.key, user]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Animated.View style={[styles.brand, { opacity, transform: [{ scale }] }]}>
        <Image source={require("../assets/images/splash-icon.png")} style={styles.logo} resizeMode="contain" />
        <Animated.View style={[styles.taglineWrap, { opacity: taglineOpacity }]}>
          <View style={styles.rule} />
          <Text style={styles.tagline}>WEAR YOUR STORY</Text>
        </Animated.View>
      </Animated.View>
      <Text style={styles.footer}>DNATSHIRT · EST. FOR EVERYDAY</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  brand: { alignItems: "center", justifyContent: "center" },
  logo: { width: 250, height: 250 },
  taglineWrap: { alignItems: "center", marginTop: -18 },
  rule: { width: 30, height: 3, backgroundColor: "#1689E8", marginBottom: 12, borderRadius: 2 },
  tagline: { color: "#111111", fontSize: 11, fontWeight: "800", letterSpacing: 3.2 },
  footer: { position: "absolute", bottom: 46, color: "#A0A0A0", fontSize: 9, fontWeight: "700", letterSpacing: 1.7 },
});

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
  const nameOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, speed: 13, bounciness: 5, useNativeDriver: true }),
      Animated.timing(nameOpacity, { toValue: 1, duration: 500, delay: 420, useNativeDriver: true }),
    ]);
    animation.start();

    return () => animation.stop();
  }, [opacity, scale, nameOpacity]);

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
      <StatusBar style="light" />
      <Animated.View style={[styles.brand, { opacity, transform: [{ scale }] }]}>
        <Image source={require("../assets/images/g-boss-icon.png")} style={styles.logo} resizeMode="contain" />
        <Animated.View style={[styles.nameWrap, { opacity: nameOpacity }]}>
          <Text style={styles.name}>G Boss</Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#59071C", alignItems: "center", justifyContent: "center" },
  brand: { alignItems: "center", justifyContent: "center" },
  logo: { width: 176, height: 176, borderRadius: 28 },
  nameWrap: { alignItems: "center", marginTop: 16 },
  name: { color: "#FFF2D7", fontSize: 30, fontWeight: "800", letterSpacing: 0.5 },
});

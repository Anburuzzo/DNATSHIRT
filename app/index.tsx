import { useContext, useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";
import GradientBackground from "../src/components/GradientBackground";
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
    <GradientBackground>
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <Animated.View
          accessibilityLabel="DNA TSHIRT"
          style={[styles.brand, { opacity, transform: [{ scale }] }]}
        >
          <Svg width={196} height={78} viewBox="0 0 118 46">
            <Defs>
              <SvgLinearGradient id="dnaASplash" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FF8A00" />
                <Stop offset="1" stopColor="#FF2E7E" />
              </SvgLinearGradient>
            </Defs>
            <SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">
              DN<TSpan fill="url(#dnaASplash)">A</TSpan>
            </SvgText>
          </Svg>
          <Animated.View style={[styles.nameWrap, { opacity: nameOpacity }]}>
            <Text style={styles.name}>T S H I R T</Text>
          </Animated.View>
        </Animated.View>
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" },
  brand: { alignItems: "center", justifyContent: "center" },
  nameWrap: { alignItems: "center", marginTop: 10 },
  name: { color: "#0B1226", fontSize: 20, fontWeight: "800", letterSpacing: 4 },
});

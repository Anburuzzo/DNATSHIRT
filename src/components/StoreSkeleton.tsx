import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

export function Shimmer() {
  const phase = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  useEffect(() => {
    let alive = true;
    const createLoop = () => Animated.loop(Animated.timing(phase, {
      toValue: 1, duration: 1250, easing: Easing.linear,
      useNativeDriver: true, isInteraction: false,
    }));
    let loop: ReturnType<typeof createLoop> | undefined;
    const toggle = (reduce: boolean) => {
      if (!alive) return;
      loop?.stop();
      phase.setValue(0);
      if (!reduce) {
        loop = createLoop();
        loop.start();
      }
    };
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", toggle);
    AccessibilityInfo.isReduceMotionEnabled().then(toggle).catch(() => {});
    return () => { alive = false; sub.remove(); loop?.stop(); };
  }, [phase]);

  return (
    <View pointerEvents="none" onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={[StyleSheet.absoluteFillObject, { backgroundColor: "#E4E7EC", overflow: "hidden" }]}>
      {width > 0 && (
        <Animated.View style={[StyleSheet.absoluteFillObject, { transform: [{
          translateX: phase.interpolate({ inputRange: [0, 1], outputRange: [-width, width] }),
        }] }]}>
          <LinearGradient colors={["#FFFFFF00", "#FFFFFFB0", "#FFFFFF00"]}
            start={{ x: 0, y: 0.35 }} end={{ x: 1, y: 0.65 }} style={StyleSheet.absoluteFillObject} />
        </Animated.View>
      )}
    </View>
  );
}

export function ProductSkeletons() {
  return (
    <View accessible accessibilityLabel="Loading products" accessibilityState={{ busy: true }}
      style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
      {[0, 1, 2, 3].map(key => (
        <View key={key} style={{ width: "48%", backgroundColor: "white", borderRadius: 18,
          overflow: "hidden", marginBottom: 10 }}>
          <View style={{ aspectRatio: 1.02, width: "100%" }}><Shimmer /></View>
          <View style={{ padding: 10, gap: 9 }}>
            <View style={[styles.line, { width: "82%" }]} />
            <View style={[styles.line, { width: "55%" }]} />
            <View style={[styles.line, { width: "36%" }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 12, borderRadius: 5, backgroundColor: "#E4E7EC" },
});

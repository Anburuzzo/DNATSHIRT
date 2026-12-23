import { useRef, useState } from "react";
import { View, Image, Pressable, Text, PanResponder } from "react-native";

export function PhotoZoom({ uri }: { uri: string }) {
  const [size, measure] = useState({ width: 0, height: 0 });
  const [scale, zoom] = useState(1);
  const [point, move] = useState({ x: 0, y: 0 });
  const start = useRef(point);
  const bound = (n: number, axis: number) =>
    Math.max((-axis * (scale - 1)) / 2, Math.min((axis * (scale - 1)) / 2, n));
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: () => scale > 1,
    onPanResponderGrant: () => {
      start.current = point;
    },
    onPanResponderMove: (_, g) =>
      move({
        x: bound(start.current.x + g.dx, size.width),
        y: bound(start.current.y + g.dy, size.height),
      }),
  });
  return (
    <View style={{ width: "100%", height: "74%" }}>
      <View
        {...pan.panHandlers}
        onLayout={(e) => measure(e.nativeEvent.layout)}
        style={{ flex: 1, overflow: "hidden" }}
      >
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={{
            width: "100%",
            height: "100%",
            transform: [
              { translateX: point.x },
              { translateY: point.y },
              { scale },
            ],
          }}
        />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center" }}>
        {[1, 2, 3].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={"Zoom " + n + " times"}
            accessibilityState={{ selected: n === scale }}
            onPress={() => {
              zoom(n);
              move({ x: 0, y: 0 });
            }}
            style={{
              padding: 14,
              borderRadius: 20,
              backgroundColor: scale === n ? "white" : "#222",
            }}
          >
            <Text style={{ color: scale === n ? "black" : "white" }}>{n}×</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

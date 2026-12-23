import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, Text } from "react-native";
import Constants from "expo-constants";
import { market } from "../services/market";

export function OrderAlerts() {
  const projectId =
    Constants.easConfig?.projectId || process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  const [device, save] = useState("");
  const [enabled, set] = useState(false);
  const [busy, wait] = useState(false);
  const [unknown, uncertain] = useState(false);
  const supported = !!projectId && ["ios", "android"].includes(Platform.OS);
  async function check(tapped: boolean) {
    if (!supported || busy) return;
    wait(true);
    try {
      const push = await import("expo-notifications");
      let token = device;
      if (!token) {
        if (Platform.OS === "android")
          await push.setNotificationChannelAsync("orders", {
            name: "Order updates",
            importance: push.AndroidImportance.DEFAULT,
          });
        let permission = await push.getPermissionsAsync();
        if (!permission.granted && !tapped) return;
        if (!permission.granted)
          permission = await push.requestPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            "Notifications off",
            "Allow notifications in device settings to enable order alerts.",
          );
          return;
        }
        token = (await push.getExpoPushTokenAsync({ projectId })).data;
        save(token);
      }
      const result = await market("pushDevice", {
        token,
        ...(tapped && !unknown ? { enabled: !enabled } : {}),
      });
      set(result === true);
      uncertain(false);
    } catch {
      uncertain(true);
      if (tapped)
        Alert.alert(
          "Could not confirm alert settings",
          "Retry or use device settings to turn off notifications.",
        );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (supported) void check(false);
  }, [supported]);
  if (!supported) return null;
  return (
    <Pressable
      disabled={busy}
      accessibilityRole="button"
      onPress={() => check(true)}
      style={{ paddingVertical: 14 }}
    >
      <Text style={{ fontWeight: "700" }}>
        {busy
          ? "Checking alerts…"
          : unknown
            ? "Retry alert settings"
            : enabled
              ? "Turn off order alerts"
              : "Turn on order alerts"}
      </Text>
      <Text style={{ fontSize: 12, color: "#555" }}>
        Device alerts stay on until disabled. Turn off before sharing this
        device.
      </Text>
    </Pressable>
  );
}

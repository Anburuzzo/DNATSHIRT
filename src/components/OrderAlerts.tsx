import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Constants from "expo-constants";
import { market } from "../services/market";
import { showPremiumAlert } from "./PremiumDialog";

export function OrderAlerts({ arrivals = false }: { arrivals?: boolean }) {
  const topic = arrivals ? "new arrival" : "order";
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
          await push.setNotificationChannelAsync(arrivals ? "arrivals" : "orders", {
            name: arrivals ? "New arrivals" : "Order updates",
            importance: push.AndroidImportance.DEFAULT,
          });
        let permission = await push.getPermissionsAsync();
        if (!permission.granted && !tapped) return;
        if (!permission.granted)
          permission = await push.requestPermissionsAsync();
        if (!permission.granted) {
          showPremiumAlert(
            "Notifications off",
            `Allow notifications in device settings to enable ${topic} alerts.`,
          );
          return;
        }
        token = (await push.getExpoPushTokenAsync({ projectId })).data;
        save(token);
      }
      const result = await market(arrivals ? "arrivalDevice" : "pushDevice", {
        token,
        ...(tapped && !unknown ? { enabled: !enabled } : {}),
      });
      set(result === true);
      uncertain(false);
    } catch {
      uncertain(true);
      if (tapped)
        showPremiumAlert(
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
  if (!supported) return arrivals ? <Text>New arrivals appear in Updates. Device push is unavailable here.</Text> : null;
  return (
    <Pressable
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={enabled ? `Turn off ${topic} alerts` : `Turn on ${topic} alerts`}
      accessibilityState={{ disabled: busy, selected: enabled }}
      onPress={() => check(true)}
      style={styles.card}
    >
      <View style={styles.iconWrap}>
        <Ionicons name={enabled ? "notifications" : "notifications-outline"} size={20} color="#FF2E7E" />
      </View>
      <View style={styles.copy}>
      <Text style={styles.title}>
        {busy
          ? "Checking alerts…"
          : unknown
            ? "Retry alert settings"
            : enabled
              ? `Turn off ${topic} alerts`
              : `Turn on ${topic} alerts`}
      </Text>
      <Text style={styles.hint}>
        Device alerts stay on until disabled. Turn off before sharing this
        device.
      </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#8A93A6" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 14,
    elevation: 2,
    shadowColor: "#0B1226",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFE3EE",
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 3 },
  title: { color: "#0B1226", fontWeight: "800", fontSize: 14 },
  hint: { fontSize: 12, lineHeight: 17, color: "#5B6478" },
});

import { useEffect } from "react";
import { Platform } from "react-native";
import { router } from "expo-router";

// Handles push display + tap: order notifications open that order's tracking.
export function PushNotificationHandler() {
  useEffect(() => {
    if (!["ios", "android"].includes(Platform.OS)) return;
    let subscription: { remove: () => void } | undefined;
    let cancelled = false;
    (async () => {
      try {
        const Notifications = await import("expo-notifications");
        if (cancelled) return;
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });
        const open = (data: Record<string, unknown> | undefined) => {
          const orderId = typeof data?.orderId === "string" ? data.orderId : "";
          if (data?.type === "order" && /^[A-Za-z0-9_-]{1,128}$/.test(orderId)) {
            router.push({ pathname: "/tracking/[id]", params: { id: orderId } });
          } else if (data?.type === "order") {
            router.push("/orders");
          }
        };
        subscription = Notifications.addNotificationResponseReceivedListener(
          (response) => open(response.notification.request.content.data),
        );
        // App was closed when the notification was tapped.
        const last = await Notifications.getLastNotificationResponseAsync();
        if (!cancelled && last) open(last.notification.request.content.data);
      } catch {
        // Push is optional (e.g. Expo Go / no EAS project) — never block the app.
      }
    })();
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);
  return null;
}

import { useEffect, useState, useContext, useRef } from "react";
import { Platform } from "react-native";
import { AuthContext } from "../context/AuthContext";
import { router, usePathname } from "expo-router";

// Wait for the splash redirect before routing a cold-start product tap.
export function PushNotificationHandler() {
  const { user, loading } = useContext(AuthContext);
  const path = usePathname();
  const handled = useRef("");
  const [arrival, setArrival] = useState<{ id: string; uid: string }>();
  useEffect(() => {
    if (!arrival || loading || path === "/") return;
    setArrival(undefined);
    if (user?.uid === arrival.uid) {
      router.push({ pathname: "/product/[id]", params: { id: arrival.id } });
    }
  }, [arrival, loading, user?.uid, path]);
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
        const open = (response: import("expo-notifications").NotificationResponse) => {
          const request = response.notification.request;
          if (cancelled || handled.current === request.identifier) return;
          handled.current = request.identifier;
          const data = request.content.data;
          if (data?.type === "arrival") {
            if (typeof data.productId === "string" && typeof data.uid === "string" &&
                /^[A-Za-z0-9_-]{1,128}$/.test(data.productId)) {
              setArrival({ id: data.productId, uid: data.uid });
            }
            void Notifications.clearLastNotificationResponseAsync().catch(() => {});
            return;
          }
          const orderId = typeof data?.orderId === "string" ? data.orderId : "";
          if (data?.type === "order" && /^[A-Za-z0-9_-]{1,128}$/.test(orderId)) {
            router.push({ pathname: "/tracking/[id]", params: { id: orderId } });
          } else if (data?.type === "order") {
            router.push("/orders");
          }
        };
        subscription = Notifications.addNotificationResponseReceivedListener(
          open,
        );
        // App was closed when the notification was tapped.
        const last = await Notifications.getLastNotificationResponseAsync();
        if (!cancelled && last && !handled.current) open(last);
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

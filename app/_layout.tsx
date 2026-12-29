import { Stack } from "expo-router";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { PremiumDialogProvider } from "../src/components/PremiumDialog";
import { AccessGate } from "../src/components/AccessGate";
import AuthProvider from "../src/context/AuthContext";
import OrderUpdatesProvider from "../src/context/OrderUpdatesContext";
import CartProvider from "../src/context/CartContext";
import OrderProvider from "../src/context/OrderContext";
import WishlistProvider from "../src/context/WishlistContext";
import { PushNotificationHandler } from "../src/components/PushNotificationHandler";

export default function RootLayout() {
  return (
    <ErrorBoundary>
    <PremiumDialogProvider>
    <AuthProvider>
      <CartProvider>

        <OrderProvider>

           <WishlistProvider>

            <OrderUpdatesProvider>
            <PushNotificationHandler />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: "#FFE8D6" },
                animation: "fade",
              }}
              screenLayout={({ route, children }) =>
                ["index", "(tabs)", "(auth)", "product", "shops", "privacy", "terms", "size-guide"].includes(route.name.split("/")[0])
                  ? children : <AccessGate>{children}</AccessGate>
              }
            />
            </OrderUpdatesProvider>

          </WishlistProvider>

        </OrderProvider>

      </CartProvider>
    </AuthProvider>
    </PremiumDialogProvider>
    </ErrorBoundary>
  );
}
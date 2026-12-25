import { AccessGate } from "../../src/components/AccessGate";
import { Tabs } from "expo-router";
import BottomNavigation from "../../src/components/BottomNavigation";

export default function TabLayout() {
  return (
    <Tabs
      screenLayout={({ route, children }) =>
        ["profile", "orders"].includes(route.name)
          ? <AccessGate>{children}</AccessGate> : children
      }
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "#FFE8D6" },
        tabBarStyle: {
          display: "none",
        },
      }}
      tabBar={() => <BottomNavigation />}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
        }}
      />

      <Tabs.Screen
        name="wishlist"
        options={{
          title: "Wishlist",
        }}
      />

      <Tabs.Screen
        name="cart"
        options={{
          title: "Cart",
        }}
      />

      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
        }}
      />
    </Tabs>
  );
}
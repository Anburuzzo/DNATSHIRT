import { useContext } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import GradientBackground from "../../src/components/GradientBackground";
import { isStoreOwnerUser } from "../../src/services/productScope";
import { Redirect, Slot, usePathname } from "expo-router";
import { AuthContext } from "../../src/context/AuthContext";

export default function AdminLayout() {
  const path = usePathname();
  const { user, accountType, loading } = useContext(AuthContext);

  if (loading) {
    return (
      <GradientBackground>
        <View style={styles.loading}>
          <ActivityIndicator color="#FF3D8A" size="large" />
          <Text style={styles.loadingText}>Loading…</Text>
        </View>
      </GradientBackground>
    );
  }

  if (!user) return <Redirect href="/login" />;

  const hasAdminAccess = accountType === "admin";

  if (!hasAdminAccess) return <Redirect href="/profile" />;

  if (path === "/admin/settings" && !isStoreOwnerUser(user)) {
    return <Redirect href="/admin" />;
  }
  return <Slot />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { color: "#5B5566", fontWeight: "600" },
});

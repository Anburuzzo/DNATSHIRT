import { useContext } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect, Slot } from "expo-router";
import { AuthContext } from "../../src/context/AuthContext";
import { isApprovedAdminEmail } from "../../src/config/accountRoles";

export default function AdminLayout() {
  const { user, accountType, loading } = useContext(AuthContext);

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator color="#111111" /></View>;
  }

  if (!user) return <Redirect href="/login" />;

  const hasAdminAccess = accountType === "admin"
    && isApprovedAdminEmail(user.email);

  if (!hasAdminAccess) return <Redirect href="/profile" />;

  return <Slot />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
});

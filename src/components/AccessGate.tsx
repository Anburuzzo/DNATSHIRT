import { useContext, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { AuthContext } from "../context/AuthContext";
import GradientBackground from "./GradientBackground";

export function AccessGate({ children }: { children: ReactNode }) {
  const { user, loading } = useContext(AuthContext);
  const focused = useIsFocused();
  if (loading) {
    return (
      <GradientBackground>
        <View style={styles.loading} accessibilityLabel="Loading">
          <Text style={styles.wordmark}>
            DN<Text style={styles.wordmarkAccent}>A</Text>
          </Text>
          <Text style={styles.wordmarkSub}>T S H I R T</Text>
          <ActivityIndicator size="large" color="#FF2E7E" style={styles.spinner} />
        </View>
      </GradientBackground>
    );
  }
  if (!user) return focused ? <Redirect href="/login" /> : null;
  return <>{children}</>;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  wordmark: { color: "#0B1226", fontSize: 44, fontWeight: "900", letterSpacing: 0.5 },
  wordmarkAccent: { color: "#FF2E7E" },
  wordmarkSub: { color: "#0B1226", fontSize: 13, fontWeight: "800", letterSpacing: 5, marginTop: 2 },
  spinner: { marginTop: 28 },
});

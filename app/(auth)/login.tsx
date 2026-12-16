import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";

import { loginUser } from "../../src/services/authService";
import { openAdminDashboard } from "../../src/services/adminDashboardService";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", () => {
      if (passwordRef.current?.isFocused()) {
        scrollRef.current?.scrollToEnd({ animated: true });
      }
    });
    return () => subscription.remove();
  }, []);

  const handleLogin = async () => {
    if (loading) return;
    if (!email.trim() || !password) {
      Alert.alert("Details needed", "Enter your email and password.");
      return;
    }
    try {
      Keyboard.dismiss();
      setLoading(true);
      const { user } = await loginUser(email.trim(), password);
      router.replace("/home");
      try {
        const token = await user.getIdTokenResult();
        if (token.claims.admin === true) await openAdminDashboard(user);
      } catch {
        Alert.alert("Dashboard unavailable", "You are signed in. Try Admin Dashboard again from Profile.");
      }
    } catch (error: any) {
      Alert.alert("Could not sign in", error?.message || "Check your details and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.wordmark}>DNA TSHIRT</Text>
          <Text style={styles.eyebrow}>WELCOME BACK</Text>
          <Text style={styles.title}>SIGN IN.</Text>
          <Text style={styles.subtitle}>Your next favorite fit is waiting.</Text>

          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder="you@example.com"
            placeholderTextColor="#999999"
            value={email}
            onChangeText={setEmail}
            style={styles.input}
          />

          <View style={styles.passwordLabelRow}>
            <Text style={styles.label}>PASSWORD</Text>
            <TouchableOpacity onPress={() => router.push("/(auth)/forgot-password")}>
              <Text style={styles.forgotText}>FORGOT?</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            ref={passwordRef}
            autoComplete="password"
            returnKeyType="go"
            onFocus={() => {
              if (Keyboard.isVisible()) scrollRef.current?.scrollToEnd({ animated: true });
            }}
            onSubmitEditing={() => void handleLogin()}
            placeholder="Enter your password"
            placeholderTextColor="#999999"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />

          <TouchableOpacity style={styles.primaryButton} onPress={handleLogin} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>SIGN IN</Text>}
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to DNATSHIRT?</Text>
            <TouchableOpacity onPress={() => router.push("/(auth)/signup")}>
              <Text style={styles.footerLink}> CREATE ACCOUNT</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", padding: 24, paddingBottom: 35 },
  wordmark: { color: "#111111", fontSize: 17, fontWeight: "900", letterSpacing: 0.4, marginBottom: 58 },
  eyebrow: { color: "#737373", fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginBottom: 6 },
  title: { color: "#111111", fontSize: 38, lineHeight: 42, fontWeight: "900", letterSpacing: -1.1 },
  subtitle: { color: "#737373", fontSize: 14, marginTop: 7, marginBottom: 34 },
  label: { color: "#111111", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  passwordLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 7 },
  forgotText: { color: "#555555", fontSize: 9, fontWeight: "900", letterSpacing: 0.6 },
  input: { height: 50, borderWidth: 1, borderColor: "#D8D8D8", borderRadius: 5, paddingHorizontal: 13, color: "#111111", marginTop: 7, marginBottom: 18 },
  primaryButton: { minHeight: 52, backgroundColor: "#111111", borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 3 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  footerRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 24 },
  footerText: { color: "#737373", fontSize: 12 },
  footerLink: { color: "#111111", fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
});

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

import * as Apple from "expo-apple-authentication";
import type { User } from "firebase/auth";
import { googleLogin, googleReady, appleLogin } from "../../src/services/socialLogin";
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
        scrollRef.current?.scrollTo({ y: 175, animated: true });
      }
    });
    return () => subscription.remove();
  }, []);

  const [appleReady, setAppleReady] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    if (Platform.OS === "ios") Apple.isAvailableAsync().then(setAppleReady).catch(() => setAppleReady(false));
  }, []);

  async function finishLogin(user: User) {
      router.replace("/home");
      try {
        const token = await user.getIdTokenResult();
        if (token.claims.admin === true) await openAdminDashboard(user);
      } catch {
        Alert.alert("Dashboard unavailable", "You are signed in. Try Admin Dashboard again from Profile.");
      }
  }

  async function social(provider: "Google" | "Apple") {
    if (busy.current) return;
    busy.current = true;
    Keyboard.dismiss();
    setLoading(true);
    try {
      const session = await (provider === "Google" ? googleLogin() : appleLogin());
      if (session) await finishLogin(session.user);
    } catch (error: any) {
      if (["ERR_REQUEST_CANCELED", "SIGN_IN_CANCELLED"].includes(error?.code)) return;
      Alert.alert("Could not sign in", error?.code === "auth/account-exists-with-different-credential"
        ? "Use your original sign-in method for this email."
        : provider + " sign-in is unavailable. Try again or use email.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  const handleLogin = async () => {
    if (busy.current) return;
    if (!email.trim() || !password) {
      Alert.alert("Details needed", "Enter your email and password.");
      return;
    }
    busy.current = true;
    try {
      Keyboard.dismiss();
      setLoading(true);
      const { user } = await loginUser(email.trim(), password);
      await finishLogin(user);
    } catch (error: any) {
      Alert.alert("Could not sign in", error?.message || "Check your details and try again.");
    } finally {
      busy.current = false;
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
              if (Keyboard.isVisible()) scrollRef.current?.scrollTo({ y: 175, animated: true });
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

          {googleReady && (
            <TouchableOpacity accessibilityRole="button" disabled={loading} style={styles.google}
              onPress={() => social("Google")}>
              <Text style={styles.googleLabel}>Continue with Google</Text>
            </TouchableOpacity>
          )}
          {appleReady && (
            <View pointerEvents={loading ? "none" : "auto"}>
              <Apple.AppleAuthenticationButton
                buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={Apple.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={5} style={styles.apple} onPress={() => social("Apple")} />
            </View>
          )}
          <TouchableOpacity accessibilityRole="button" disabled={loading} style={styles.guest}
            onPress={() => router.replace("/home")}>
            <Text style={styles.googleLabel}>Continue as guest</Text>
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
  wordmark: { color: "#111111", fontSize: 17, fontWeight: "900", letterSpacing: 0.4, marginBottom: 28 },
  eyebrow: { color: "#737373", fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginBottom: 6 },
  title: { color: "#111111", fontSize: 38, lineHeight: 42, fontWeight: "900", letterSpacing: -1.1 },
  subtitle: { color: "#737373", fontSize: 14, marginTop: 7, marginBottom: 34 },
  label: { color: "#111111", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  passwordLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 7 },
  forgotText: { color: "#555555", fontSize: 9, fontWeight: "900", letterSpacing: 0.6 },
  input: { height: 50, borderWidth: 1, borderColor: "#D8D8D8", borderRadius: 5, paddingHorizontal: 13, color: "#111111", marginTop: 7, marginBottom: 18 },
  primaryButton: { minHeight: 52, backgroundColor: "#111111", borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 3 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  google: { minHeight: 48, marginTop: 12, borderColor: "#999", borderWidth: 1, borderRadius: 5, alignItems: "center", justifyContent: "center" },
  googleLabel: { color: "#111", fontWeight: "600", fontSize: 15 },
  apple: { width: "100%", height: 48, marginTop: 12 },
  guest: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 8 },
  footerRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 24 },
  footerText: { color: "#737373", fontSize: 12 },
  footerLink: { color: "#111111", fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
});

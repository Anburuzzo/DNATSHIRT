import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";

import * as Apple from "expo-apple-authentication";
import type { User } from "firebase/auth";
import { googleLogin, googleReady, appleLogin } from "../../src/services/socialLogin";
import { loginUser } from "../../src/services/authService";
import { openAdminDashboard } from "../../src/services/adminDashboardService";
import GradientBackground from "../../src/components/GradientBackground";
import { showPremiumAlert } from "../../src/components/PremiumDialog";
import { resolveReturnTo } from "../../src/services/storefrontHelpers";

export default function Login() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const destination = resolveReturnTo(returnTo);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState<"email" | "password" | null>(null);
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
      router.replace(destination as any);
      // A checkout/cart/orders return destination wins over the admin
      // dashboard shortcut; plain sign-in still opens it for admins.
      if (destination !== "/home") return;
      try {
        const token = await user.getIdTokenResult();
        if (token.claims.admin === true) await openAdminDashboard(user);
      } catch {
        showPremiumAlert("Dashboard unavailable", "You are signed in. Try Admin Dashboard again from Profile.");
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
      showPremiumAlert("Could not sign in", error?.code === "auth/account-exists-with-different-credential"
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
      showPremiumAlert("Details needed", "Enter your email and password.");
      return;
    }
    busy.current = true;
    try {
      Keyboard.dismiss();
      setLoading(true);
      const { user } = await loginUser(email.trim(), password);
      await finishLogin(user);
    } catch (error: any) {
      showPremiumAlert("Could not sign in", error?.message || "Check your details and try again.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View accessibilityLabel="DNA TSHIRT" style={styles.logoWrap}>
            <Svg width={104} height={42} viewBox="0 0 118 46">
              <Defs>
                <SvgLinearGradient id="dnaALogin" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FF8A00" />
                  <Stop offset="1" stopColor="#FF2E7E" />
                </SvgLinearGradient>
              </Defs>
              <SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">
                DN<TSpan fill="url(#dnaALogin)">A</TSpan>
              </SvgText>
            </Svg>
            <Text style={styles.logoSub}>T S H I R T</Text>
          </View>

          <View style={styles.card}>
          <Text style={styles.eyebrow}>WELCOME BACK</Text>
          <Text style={styles.title}>Sign in</Text>
          <Text style={styles.subtitle}>Your next favorite fit is waiting.</Text>

          <Text style={styles.label}>Email address</Text>
          <TextInput
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            onFocus={() => setFocused("email")}
            onBlur={() => setFocused(null)}
            placeholder="you@example.com"
            placeholderTextColor="#9AA1B5"
            value={email}
            onChangeText={setEmail}
            style={[styles.input, focused === "email" && styles.inputFocused]}
          />

          <View style={styles.passwordLabelRow}>
            <Text style={styles.label}>Password</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Forgot password"
              style={styles.forgotButton}
              onPress={() => router.push("/(auth)/forgot-password")}
            >
              <Text style={styles.forgotText}>Forgot?</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            ref={passwordRef}
            accessibilityLabel="Password"
            autoComplete="password"
            returnKeyType="go"
            onFocus={() => {
              setFocused("password");
              if (Keyboard.isVisible()) scrollRef.current?.scrollTo({ y: 175, animated: true });
            }}
            onBlur={() => setFocused(null)}
            onSubmitEditing={() => void handleLogin()}
            placeholder="Enter your password"
            placeholderTextColor="#9AA1B5"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={[styles.input, focused === "password" && styles.inputFocused]}
          />

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            accessibilityState={{ disabled: loading, busy: loading }}
            style={[styles.primaryButton, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.primaryGradient}>
              {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>SIGN IN</Text>}
            </LinearGradient>
          </TouchableOpacity>

          {googleReady && (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Continue with Google" disabled={loading} style={styles.google}
              onPress={() => social("Google")}>
              <Text style={styles.googleLabel}>Continue with Google</Text>
            </TouchableOpacity>
          )}
          {appleReady && (
            <View pointerEvents={loading ? "none" : "auto"}>
              <Apple.AppleAuthenticationButton
                buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={Apple.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={16} style={styles.apple} onPress={() => social("Apple")} />
            </View>
          )}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Continue as guest" disabled={loading} style={styles.guest}
            onPress={() => router.replace("/home")}>
            <Text style={styles.guestLabel}>Continue as guest</Text>
          </TouchableOpacity>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to DNA TSHIRT?</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Create account"
              style={styles.footerButton}
              onPress={() => router.push((destination !== "/home" ? `/(auth)/signup?returnTo=${destination}` : "/(auth)/signup") as any)}
            >
              <Text style={styles.footerLink}>Create account</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32 },
  logoWrap: { alignSelf: "flex-start", marginBottom: 20, marginLeft: 4 },
  logoSub: { color: "#0B1226", fontSize: 12, fontWeight: "800", letterSpacing: 5, marginTop: -2 },
  card: {
    backgroundColor: "#FFFFFF", borderRadius: 20, padding: 22,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 24, elevation: 4,
  },
  eyebrow: { color: "#FF2E7E", fontSize: 11, fontWeight: "800", letterSpacing: 1.6, marginBottom: 6 },
  title: { color: "#0B1226", fontSize: 32, lineHeight: 38, fontWeight: "900", letterSpacing: -0.6 },
  subtitle: { color: "#5B6478", fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 26 },
  label: { color: "#0B1226", fontSize: 13, fontWeight: "700", marginBottom: 8 },
  passwordLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  forgotButton: { minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "center", paddingLeft: 12, marginTop: -10 },
  forgotText: { color: "#FF2E7E", fontSize: 13, fontWeight: "800" },
  input: {
    minHeight: 56, borderWidth: 1.5, borderColor: "#E5E7F0", borderRadius: 14, paddingHorizontal: 16,
    color: "#0B1226", fontSize: 15, backgroundColor: "#F8F9FC", marginBottom: 18,
  },
  inputFocused: { borderColor: "#FF2E7E", backgroundColor: "#FFFFFF" },
  primaryButton: { borderRadius: 16, overflow: "hidden", marginTop: 2 },
  primaryGradient: { minHeight: 56, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900", letterSpacing: 1.2 },
  google: {
    minHeight: 52, marginTop: 12, borderColor: "#E5E7F0", borderWidth: 1.5, borderRadius: 16,
    alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF",
  },
  googleLabel: { color: "#0B1226", fontWeight: "700", fontSize: 15 },
  apple: { width: "100%", height: 52, marginTop: 12 },
  guest: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 6 },
  guestLabel: { color: "#5B6478", fontWeight: "700", fontSize: 14 },
  footerRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 14 },
  footerText: { color: "#3D465E", fontSize: 14 },
  footerButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 6 },
  footerLink: { color: "#FF2E7E", fontSize: 14, fontWeight: "900" },
});

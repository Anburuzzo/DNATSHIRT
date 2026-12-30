import { TextInput, FormScroll } from "../../src/components/KeyboardForm";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";

import { requestPasswordReset } from "../../src/services/authService";
import GradientBackground from "../../src/components/GradientBackground";
import { showPremiumAlert } from "../../src/components/PremiumDialog";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [focused, setFocused] = useState(false);

  const handleReset = async () => {
    if (!email.trim()) {
      showPremiumAlert("Email required", "Enter the email address on your account.");
      return;
    }
    try {
      setSending(true);
      await requestPasswordReset(email);
      showPremiumAlert("Check your email", "We sent a password reset link if an account exists for that email.", [
        { text: "Back to login", onPress: () => router.replace("/login") },
      ]);
    } catch (error: any) {
      showPremiumAlert("Could not send link", error?.message || "Please check the email and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FormScroll style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View accessibilityLabel="DNA TSHIRT" style={styles.logoWrap}>
            <Svg width={104} height={42} viewBox="0 0 118 46">
              <Defs>
                <SvgLinearGradient id="dnaAForgot" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FF8A00" />
                  <Stop offset="1" stopColor="#FF2E7E" />
                </SvgLinearGradient>
              </Defs>
              <SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">
                DN<TSpan fill="url(#dnaAForgot)">A</TSpan>
              </SvgText>
            </Svg>
            <Text style={styles.logoSub}>T S H I R T</Text>
          </View>

          <View style={styles.card}>
          <Text numberOfLines={1} style={styles.eyebrow}>ACCOUNT SUPPORT</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.title}>Reset your password</Text>
          <Text style={styles.description}>Enter your account email and we’ll send a link to reset your password.</Text>
          <Text style={styles.label}>Email address</Text>
          <TextInput
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="go"
            onSubmitEditing={() => void handleReset()}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="you@example.com"
            placeholderTextColor="#9AA1B5"
            value={email}
            onChangeText={setEmail}
            style={[styles.input, focused && styles.inputFocused]}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Send reset link"
            accessibilityState={{ disabled: sending, busy: sending }}
            style={[styles.primaryButton, sending && styles.buttonDisabled]}
            onPress={handleReset}
            disabled={sending}
            activeOpacity={0.85}
          >
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.primaryGradient}>
              {sending ? <ActivityIndicator color="#FFFFFF" /> : <Text numberOfLines={1} style={styles.primaryButtonText}>SEND RESET LINK</Text>}
            </LinearGradient>
          </TouchableOpacity>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Back to sign in</Text>
          </TouchableOpacity>
        </FormScroll>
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
    backgroundColor: "#FFFFFF", borderRadius: 28, padding: 24,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 24, elevation: 4,
  },
  eyebrow: { color: "#FF2E7E", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 6, lineHeight: 14, },
  title: { color: "#0B1226", fontSize: 32, lineHeight: 38, fontWeight: "900", letterSpacing: -0.6},
  description: { color: "#5B6478", fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 24},
  label: { color: "#0B1226", fontSize: 13, fontWeight: "700", marginBottom: 8 },
  input: {
    minHeight: 58, borderWidth: 1.5, borderColor: "#E5E7F0", borderRadius: 999, paddingHorizontal: 18,
    color: "#0B1226", fontSize: 15, backgroundColor: "#F8F9FC", marginBottom: 18,
  },
  inputFocused: { borderColor: "#FF2E7E", backgroundColor: "#FFFFFF" },
  primaryButton: { borderRadius: 16, overflow: "hidden" },
  primaryGradient: { minHeight: 56, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900", letterSpacing: 1 },
  backButton: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 10 },
  backButtonText: { color: "#0B1226", fontSize: 14, fontWeight: "800" },
});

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

import { signupUser } from "../../src/services/authService";
import { logoutUser } from "../../src/services/authService";
import { AccountType } from "../../src/config/accountRoles";
import GradientBackground from "../../src/components/GradientBackground";
import { showPremiumAlert } from "../../src/components/PremiumDialog";
import { resolveReturnTo } from "../../src/services/storefrontHelpers";

export default function Signup() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const destination = resolveReturnTo(returnTo);
  const loginHref = (destination !== "/home" ? `/login?returnTo=${destination}` : "/login") as any;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState<"email" | "password" | null>(null);
  const [accountType, setAccountType] = useState<AccountType>("customer");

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

  const handleSignup = async () => {
    if (loading) return;
    if (!email.trim() || password.length < 6) {
      showPremiumAlert("Check your details", "Enter an email and a password with at least 6 characters.");
      return;
    }
    try {
      Keyboard.dismiss();
      setLoading(true);
      const signupResult = await signupUser(email.trim(), password, accountType);
      if (accountType === "admin") {
        await logoutUser();
        const request = signupResult.adminRequest;
        const message = !request
          ? "Sign in and tap Request admin access in Profile to send the request."
          : request.status === "approved"
            ? "Sign in to open Store Admin."
            : request.verificationEmailSent
              ? "Verify your email using the link we sent. Then use Profile → Request admin access to upload your documents."
              : request.verificationEmailNeeded
                ? "Your request is saved. Open Profile to resend the verification email."
                : "Sign in and open Profile → Request admin access to upload your documents.";
        showPremiumAlert("Account created", message, [{ text: "OK", onPress: () => router.replace(loginHref) }]);
        return;
      }
      router.replace(destination as any);
    } catch (error: any) {
      if (error?.code === "auth/email-already-in-use") {
        showPremiumAlert("Account already exists", "Sign in with this email, then request admin access from Profile.", [{ text: "Sign in", onPress: () => router.replace(loginHref) }]);
      } else {
        showPremiumAlert("Could not create account", error?.message || "Please try again.");
      }
    } finally {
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
                <SvgLinearGradient id="dnaASignup" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FF8A00" />
                  <Stop offset="1" stopColor="#FF2E7E" />
                </SvgLinearGradient>
              </Defs>
              <SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">
                DN<TSpan fill="url(#dnaASignup)">A</TSpan>
              </SvgText>
            </Svg>
            <Text style={styles.logoSub}>T S H I R T</Text>
          </View>

          <View style={styles.card}>
          <Text numberOfLines={1} style={styles.eyebrow}>JOIN THE MOVEMENT</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.title}>Create account</Text>
          <Text numberOfLines={1} style={styles.subtitle}>Create your account and get first access to new drops.</Text>

          <Text style={styles.label}>Account type</Text>
          <View style={styles.accountTypeRow}>
            {(["customer", "admin"] as AccountType[]).map((type) => (
              <TouchableOpacity
                key={type}
                accessibilityRole="radio"
                accessibilityLabel={type === "customer" ? "Customer, shop the collection" : "Admin, manage the store"}
                accessibilityState={{ selected: accountType === type }}
                style={[styles.accountTypeCard, accountType === type && styles.accountTypeSelected]}
                onPress={() => setAccountType(type)}
                activeOpacity={0.85}
              >
                <Text style={[styles.accountTypeTitle, accountType === type && styles.accountTypeTitleSelected]}>
                  {type === "customer" ? "Customer" : "Admin"}
                </Text>
                <Text style={[styles.accountTypeCaption, accountType === type && styles.accountTypeCaptionSelected]}>
                  {type === "customer" ? "Shop the collection" : "Manage the store"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {accountType === "admin" && (
            <Text style={styles.adminNote}>New admin accounts need a verified email and approval from the store admin.</Text>
          )}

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
          <Text style={styles.label}>Password</Text>
          <TextInput
            ref={passwordRef}
            accessibilityLabel="Password, at least 6 characters"
            autoComplete="new-password"
            returnKeyType="go"
            onFocus={() => {
              setFocused("password");
              if (Keyboard.isVisible()) scrollRef.current?.scrollToEnd({ animated: true });
            }}
            onBlur={() => setFocused(null)}
            onSubmitEditing={() => void handleSignup()}
            placeholder="At least 6 characters"
            placeholderTextColor="#9AA1B5"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={[styles.input, focused === "password" && styles.inputFocused]}
          />

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Create account"
            accessibilityState={{ disabled: loading, busy: loading }}
            style={[styles.primaryButton, loading && styles.buttonDisabled]}
            onPress={handleSignup}
            disabled={loading}
            activeOpacity={0.85}
          >
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.primaryGradient}>
              {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text numberOfLines={1} style={styles.primaryButtonText}>CREATE ACCOUNT</Text>}
            </LinearGradient>
          </TouchableOpacity>
          </View>

          <Text style={styles.legalText}>
            By creating an account you agree to our{" "}
            <Text style={styles.footerLink} onPress={() => router.push("/terms")}>Terms</Text>
            {" "}and{" "}
            <Text style={styles.footerLink} onPress={() => router.push("/privacy")}>Privacy Policy</Text>.
          </Text>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Already a member? Sign in"
            style={styles.footerButton}
            onPress={() => router.replace(loginHref)}
          >
            <Text style={styles.footerText}>Already a member? <Text style={styles.footerLink}>Sign in</Text></Text>
          </TouchableOpacity>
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
    backgroundColor: "#FFFFFF", borderRadius: 28, padding: 24,
    shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 24, elevation: 4,
  },
  eyebrow: { color: "#FF2E7E", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 6, lineHeight: 14, },
  title: { color: "#0B1226", fontSize: 32, lineHeight: 38, fontWeight: "900", letterSpacing: -0.6},
  subtitle: { color: "#5B6478", fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 24},
  label: { color: "#0B1226", fontSize: 13, fontWeight: "700", marginBottom: 8 },
  accountTypeRow: { flexDirection: "row", gap: 10, marginBottom: 18 },
  accountTypeCard: {
    flex: 1, minHeight: 68, paddingHorizontal: 14, paddingVertical: 12, justifyContent: "center",
    borderWidth: 1.5, borderColor: "#E5E7F0", borderRadius: 16, backgroundColor: "#F8F9FC",
  },
  accountTypeSelected: { borderColor: "#FF2E7E", backgroundColor: "#FFF0F6" },
  accountTypeTitle: { color: "#0B1226", fontSize: 15, fontWeight: "800" },
  accountTypeTitleSelected: { color: "#0B1226" },
  accountTypeCaption: { color: "#5B6478", fontSize: 12, marginTop: 3 },
  accountTypeCaptionSelected: { color: "#C2185B" },
  adminNote: { color: "#5B6478", fontSize: 12, lineHeight: 17, marginTop: -6, marginBottom: 16 },
  input: {
    minHeight: 58, borderWidth: 1.5, borderColor: "#E5E7F0", borderRadius: 999, paddingHorizontal: 18,
    color: "#0B1226", fontSize: 15, backgroundColor: "#F8F9FC", marginBottom: 18,
  },
  inputFocused: { borderColor: "#FF2E7E", backgroundColor: "#FFFFFF" },
  primaryButton: { borderRadius: 16, overflow: "hidden", marginTop: 2 },
  primaryGradient: { minHeight: 56, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900", letterSpacing: 1 },
  footerButton: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 10 },
  legalText: { color: "#5B6478", fontSize: 12, lineHeight: 17, textAlign: "center", marginTop: 16 },
  footerText: { color: "#3D465E", fontSize: 14 },
  footerLink: { color: "#FF2E7E", fontWeight: "900" },
});

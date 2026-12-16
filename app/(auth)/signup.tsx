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

import { signupUser } from "../../src/services/authService";
import { logoutUser } from "../../src/services/authService";
import { AccountType } from "../../src/config/accountRoles";

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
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
      Alert.alert("Check your details", "Enter an email and a password with at least 6 characters.");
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
        Alert.alert("Account created", message, [{ text: "OK", onPress: () => router.replace("/login") }]);
        return;
      }
      router.replace("/home");
    } catch (error: any) {
      if (error?.code === "auth/email-already-in-use") {
        Alert.alert("Account already exists", "Sign in with this email, then request admin access from Profile.", [{ text: "Sign in", onPress: () => router.replace("/login") }]);
      } else {
        Alert.alert("Could not create account", error?.message || "Please try again.");
      }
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
          <Text style={styles.eyebrow}>JOIN THE MOVEMENT</Text>
          <Text style={styles.title}>CREATE ACCOUNT.</Text>
          <Text style={styles.subtitle}>Create your account and get first access to new drops.</Text>

          <Text style={styles.label}>ACCOUNT TYPE</Text>
          <View style={styles.accountTypeRow}>
            {(["customer", "admin"] as AccountType[]).map((type) => (
              <TouchableOpacity
                key={type}
                accessibilityRole="radio"
                accessibilityState={{ selected: accountType === type }}
                style={[styles.accountTypeCard, accountType === type && styles.accountTypeSelected]}
                onPress={() => setAccountType(type)}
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
          <Text style={styles.label}>PASSWORD</Text>
          <TextInput
            ref={passwordRef}
            autoComplete="new-password"
            returnKeyType="go"
            onFocus={() => {
              if (Keyboard.isVisible()) scrollRef.current?.scrollToEnd({ animated: true });
            }}
            onSubmitEditing={() => void handleSignup()}
            placeholder="At least 6 characters"
            placeholderTextColor="#999999"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />

          <TouchableOpacity style={styles.primaryButton} onPress={handleSignup} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>CREATE ACCOUNT</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.footerButton} onPress={() => router.replace("/login")}>
            <Text style={styles.footerText}>ALREADY A MEMBER? <Text style={styles.footerLink}>SIGN IN</Text></Text>
          </TouchableOpacity>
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
  title: { color: "#111111", fontSize: 32, lineHeight: 37, fontWeight: "900", letterSpacing: -0.8 },
  subtitle: { color: "#737373", fontSize: 14, lineHeight: 20, marginTop: 7, marginBottom: 30 },
  label: { color: "#111111", fontSize: 10, fontWeight: "900", letterSpacing: 0.8, marginBottom: 7 },
  accountTypeRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  accountTypeCard: { flex: 1, minHeight: 65, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: "#D8D8D8", borderRadius: 5 },
  accountTypeSelected: { borderColor: "#111111", backgroundColor: "#111111" },
  accountTypeTitle: { color: "#111111", fontSize: 13, fontWeight: "800" },
  accountTypeTitleSelected: { color: "#FFFFFF" },
  accountTypeCaption: { color: "#737373", fontSize: 10, marginTop: 4 },
  accountTypeCaptionSelected: { color: "#D0D0D0" },
  adminNote: { color: "#737373", fontSize: 11, lineHeight: 16, marginTop: -8, marginBottom: 14 },
  input: { height: 50, borderWidth: 1, borderColor: "#D8D8D8", borderRadius: 5, paddingHorizontal: 13, color: "#111111", marginBottom: 18 },
  primaryButton: { minHeight: 52, backgroundColor: "#111111", borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 0.8 },
  footerButton: { alignItems: "center", paddingVertical: 18 },
  footerText: { color: "#737373", fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  footerLink: { color: "#111111", fontWeight: "900" },
});

import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";

import { requestPasswordReset } from "../../src/services/authService";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);

  const handleReset = async () => {
    if (!email.trim()) {
      Alert.alert("Email required", "Enter the email address on your account.");
      return;
    }
    try {
      setSending(true);
      await requestPasswordReset(email);
      Alert.alert("Check your email", "We sent a password reset link if an account exists for that email.", [
        { text: "Back to login", onPress: () => router.replace("/login") },
      ]);
    } catch (error: any) {
      Alert.alert("Could not send link", error?.message || "Please check the email and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.content}>
          <Text style={styles.wordmark}>DNA TSHIRT</Text>
          <Text style={styles.eyebrow}>ACCOUNT SUPPORT</Text>
          <Text style={styles.title}>RESET YOUR PASSWORD</Text>
          <Text style={styles.description}>Enter your account email and we’ll send a link to reset your password.</Text>
          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor="#999999"
            value={email}
            onChangeText={setEmail}
            style={styles.input}
          />
          <TouchableOpacity style={styles.primaryButton} onPress={handleReset} disabled={sending}>
            {sending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>SEND RESET LINK</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>BACK TO SIGN IN</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  content: { flex: 1, justifyContent: "center", padding: 24 },
  wordmark: { color: "#111111", fontSize: 17, fontWeight: "900", letterSpacing: 0.4, marginBottom: 58 },
  eyebrow: { color: "#737373", fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginBottom: 7 },
  title: { color: "#111111", fontSize: 29, lineHeight: 34, fontWeight: "900", letterSpacing: -0.7 },
  description: { color: "#737373", fontSize: 14, lineHeight: 21, marginTop: 10, marginBottom: 28 },
  label: { color: "#111111", fontSize: 10, fontWeight: "900", letterSpacing: 0.8, marginBottom: 7 },
  input: { height: 50, borderWidth: 1, borderColor: "#D8D8D8", borderRadius: 5, paddingHorizontal: 13, color: "#111111", marginBottom: 14 },
  primaryButton: { minHeight: 51, backgroundColor: "#111111", borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 5 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 0.8 },
  backButton: { alignItems: "center", paddingVertical: 16 },
  backButtonText: { color: "#111111", fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
});

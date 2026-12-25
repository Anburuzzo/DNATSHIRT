import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import GradientBackground from "./GradientBackground";
import { logger } from "../utils/logger";

type Props = { children: React.ReactNode };
type State = { hasError: boolean };

/**
 * Catches render errors anywhere below it so the app shows a friendly
 * retry screen instead of crashing to a blank screen.
 *
 * TODO(crash-reporting): send the caught error + component stack to a
 * crash-reporting service once an account is chosen.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    logger.error("Unhandled UI error:", error, info.componentStack);
  }

  private reset = () => this.setState({ hasError: false });

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <GradientBackground>
        <View style={styles.container}>
          <Text style={styles.wordmark} accessibilityLabel="DNA TSHIRT">
            DN<Text style={styles.wordmarkAccent}>A</Text>
          </Text>
          <Text style={styles.wordmarkSub}>T S H I R T</Text>
          <View style={styles.card}>
            <Text style={styles.title}>Something went wrong</Text>
            <Text style={styles.message}>
              Sorry, the app hit an unexpected problem. Please try again.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try again"
              onPress={this.reset}
              style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            >
              <LinearGradient
                colors={["#FF8A00", "#FF2E7E"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.buttonGradient}
              >
                <Text style={styles.buttonText}>Try again</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </GradientBackground>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  wordmark: { color: "#0B1226", fontSize: 40, fontWeight: "900", letterSpacing: 0.5 },
  wordmarkAccent: { color: "#FF2E7E" },
  wordmarkSub: { color: "#0B1226", fontSize: 12, fontWeight: "800", letterSpacing: 5, marginTop: 2, marginBottom: 28 },
  card: {
    alignSelf: "stretch",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    shadowColor: "#7A4A6B",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 4,
  },
  title: { fontSize: 20, fontWeight: "900", color: "#0B1226", textAlign: "center", marginBottom: 8 },
  message: { fontSize: 15, lineHeight: 21, color: "#5B6478", textAlign: "center", marginBottom: 22 },
  button: { alignSelf: "stretch", borderRadius: 16, overflow: "hidden" },
  buttonPressed: { opacity: 0.85 },
  buttonGradient: { minHeight: 54, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  buttonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900", letterSpacing: 0.6 },
});

export default ErrorBoundary;

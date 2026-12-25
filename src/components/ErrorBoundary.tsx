import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
      <View style={styles.container}>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.message}>
          Sorry, the app hit an unexpected problem. Please try again.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={this.reset}
          style={styles.button}
        >
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#FFFFFF",
  },
  title: { fontSize: 20, fontWeight: "700", color: "#59071C", marginBottom: 8 },
  message: { fontSize: 15, color: "#444444", textAlign: "center", marginBottom: 20 },
  button: {
    backgroundColor: "#59071C",
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});

export default ErrorBoundary;

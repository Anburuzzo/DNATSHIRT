import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

export type PremiumDialogButton = {
  text?: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void | Promise<void>;
};

type DialogRequest = {
  id: number;
  title: string;
  message?: string;
  buttons: PremiumDialogButton[];
};

let nextId = 1;
let listener: ((request: DialogRequest) => void) | null = null;
const pending: DialogRequest[] = [];

/**
 * Premium DNA replacement for Alert.alert — same call shape
 * (title, message, buttons with text/style/onPress), so existing
 * confirm/success/error flows keep their exact behaviour.
 */
export function showPremiumAlert(
  title: string,
  message?: string,
  buttons?: PremiumDialogButton[],
) {
  const request: DialogRequest = {
    id: nextId++,
    title,
    message,
    buttons: buttons?.length ? buttons : [{ text: "OK" }],
  };
  if (listener) listener(request);
  else pending.push(request);
}

type Kind = "success" | "danger" | "error" | "confirm" | "info";

function kindOf(request: DialogRequest): Kind {
  const title = request.title.toLowerCase();
  if (
    request.buttons.some((b) => b.style === "destructive") ||
    /delete|remove/.test(title)
  )
    return "danger";
  if (
    /success|placed|submitted|saved|updated|approved|done|received|sent|added|live|complete|welcome|thank/.test(
      title,
    )
  )
    return "success";
  if (
    /error|fail|could not|couldn't|unable|invalid|missing|needed|required|unavailable|limit|empty|denied|not found|check|select|enter|fill|permission|out of stock|stock limit|cancelled/.test(
      title,
    )
  )
    return "error";
  if (title.includes("?") || request.buttons.length > 1) return "confirm";
  return "info";
}

const KIND_STYLE: Record<
  Kind,
  { icon: keyof typeof Ionicons.glyphMap; colors: [string, string] }
> = {
  success: { icon: "checkmark", colors: ["#22C55E", "#16A34A"] },
  danger: { icon: "trash-outline", colors: ["#F43F5E", "#C81E5B"] },
  error: { icon: "alert-circle-outline", colors: ["#F97316", "#EC4899"] },
  confirm: { icon: "help-circle-outline", colors: ["#F97316", "#EC4899"] },
  info: { icon: "information-circle-outline", colors: ["#F97316", "#EC4899"] },
};

export function PremiumDialogProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<DialogRequest[]>([]);
  const current = queue[0];

  useEffect(() => {
    listener = (request) => setQueue((q) => [...q, request]);
    if (pending.length) {
      const early = pending.splice(0, pending.length);
      setQueue((q) => [...early, ...q]);
    }
    return () => {
      listener = null;
    };
  }, []);

  const press = (button?: PremiumDialogButton) => {
    setQueue((q) => q.slice(1));
    void button?.onPress?.();
  };

  const dismiss = () => {
    if (!current) return;
    const cancel = current.buttons.find((b) => b.style === "cancel");
    if (cancel) press(cancel);
    else if (current.buttons.length === 1) press(current.buttons[0]);
    // Multi-button confirm without a cancel button: backdrop/back does
    // nothing, matching native Alert behaviour.
  };

  const kind = current ? kindOf(current) : "info";
  const kindStyle = KIND_STYLE[kind];
  const stacked = (current?.buttons.length ?? 0) > 2;

  return (
    <>
      {children}
      <Modal
        visible={!!current}
        transparent
        animationType="fade"
        onRequestClose={dismiss}
      >
        <Pressable style={styles.backdrop} onPress={dismiss}>
          <Pressable style={styles.card} onPress={() => {}}>
            <LinearGradient
              colors={kindStyle.colors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons name={kindStyle.icon} size={30} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.title}>{current?.title}</Text>
            {!!current?.message && (
              <Text style={styles.message}>{current.message}</Text>
            )}
            <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
              {current?.buttons.map((button, index) => {
                const isCancel = button.style === "cancel";
                const isDestructive =
                  button.style === "destructive" ||
                  (kind === "danger" && !isCancel);
                if (isCancel) {
                  return (
                    <Pressable
                      key={index}
                      accessibilityRole="button"
                      accessibilityLabel={button.text ?? "Cancel"}
                      style={({ pressed }) => [
                        styles.button,
                        styles.cancelButton,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => press(button)}
                    >
                      <Text style={styles.cancelText}>
                        {button.text ?? "Cancel"}
                      </Text>
                    </Pressable>
                  );
                }
                return (
                  <Pressable
                    key={index}
                    accessibilityRole="button"
                    accessibilityLabel={button.text ?? "OK"}
                    style={({ pressed }) => [
                      styles.button,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => press(button)}
                  >
                    <LinearGradient
                      colors={
                        isDestructive
                          ? ["#F43F5E", "#C81E5B"]
                          : kind === "success"
                            ? ["#22C55E", "#16A34A"]
                            : ["#F97316", "#EC4899"]
                      }
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryButton}
                    >
                      <Text style={styles.primaryText}>
                        {button.text ?? "OK"}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(43, 16, 48, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    alignItems: "center",
    shadowColor: "#7C2D5E",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0B1226",
    textAlign: "center",
  },
  message: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 21,
    color: "#5B6478",
    textAlign: "center",
  },
  buttons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 22,
    alignSelf: "stretch",
  },
  buttonsStacked: { flexDirection: "column" },
  button: { flex: 1, minHeight: 50 },
  pressed: { opacity: 0.85 },
  primaryButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  cancelButton: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#F3C6DA",
    backgroundColor: "#FFF5F9",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  cancelText: { color: "#C81E5B", fontSize: 16, fontWeight: "700" },
});

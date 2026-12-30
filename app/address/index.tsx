import { TextInput, FormScroll } from "../../src/components/KeyboardForm";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { Address, AddressType, deleteAddress, getAddresses, saveAddress, setDefaultAddress } from "../../src/services/addressService";
import { isValidPhone, isValidPostalCode, normalizePhone } from "../../src/utils/validation";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";

type Draft = Omit<Address, "id">;
import { showPremiumAlert } from "../../src/components/PremiumDialog";
const emptyDraft: Draft = {
  type: "HOME",
  name: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  emirate: "",
  postalCode: "",
  isDefault: false,
};

export default function AddressScreen() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadAddresses = useCallback(async () => {
    try {
      setLoading(true);
      setAddresses(await getAddresses());
    } catch (error: any) {
      showPremiumAlert("Could not load addresses", error?.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadAddresses(); }, [loadAddresses]));

  const openAdd = () => { setEditingId(null); setDraft({ ...emptyDraft, isDefault: addresses.length === 0 }); setModalVisible(true); };
  const openEdit = (address: Address) => {
    setEditingId(address.id);
    const { id, ...rest } = address;
    setDraft({ ...emptyDraft, ...rest });
    setModalVisible(true);
  };

  const saveNewAddress = async () => {
    if ([draft.name, draft.phone, draft.addressLine1, draft.city, draft.emirate].some((value) => !value.trim())) {
      showPremiumAlert("Missing details", "Fill in your name, phone, street address, city and state/emirate.");
      return;
    }
    if (!isValidPhone(draft.phone)) {
      showPremiumAlert("Check phone number", "Enter a valid phone number (7 to 15 digits).");
      return;
    }
    if (!isValidPostalCode(draft.postalCode)) {
      showPremiumAlert("Check postal code", "Enter a valid postal code, or leave it empty.");
      return;
    }
    const address: Address = {
      ...draft,
      id: editingId || `address_${Date.now()}`,
      name: draft.name.trim(),
      phone: normalizePhone(draft.phone),
      addressLine1: draft.addressLine1.trim(),
      addressLine2: draft.addressLine2?.trim(),
      city: draft.city.trim(),
      emirate: draft.emirate.trim(),
      postalCode: draft.postalCode?.trim(),
      isDefault: !!draft.isDefault || addresses.length === 0 || !addresses.some((a) => a.id !== editingId && a.isDefault),
    };
    try {
      setSaving(true);
      await saveAddress(address);
      await loadAddresses();
      setDraft(emptyDraft);
      setEditingId(null);
      setModalVisible(false);
    } catch (error: any) {
      showPremiumAlert("Could not save address", error?.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (address: Address) => {
    try {
      await setDefaultAddress(address.id);
      await loadAddresses();
    } catch (error: any) {
      showPremiumAlert("Could not set default", error?.message || "Please try again.");
    }
  };

  const confirmDelete = (address: Address) => {
    showPremiumAlert("Remove address?", `Remove ${address.type.toLowerCase()} address for ${address.name}?`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteAddress(address.id);
            await loadAddresses();
          } catch (error: any) {
            showPremiumAlert("Could not remove address", error?.message || "Please try again.");
          }
        },
      },
    ]);
  };

  const updateDraft = (key: "type" | "name" | "phone" | "addressLine1" | "addressLine2" | "city" | "emirate" | "postalCode", value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <GradientBackground>
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={20} color={colors.black} />
        </TouchableOpacity>
        <Text numberOfLines={1} style={styles.wordmark}>DNA TSHIRT</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.headingRow}>
        <View>
          <Text numberOfLines={1} style={styles.eyebrow}>DELIVERY DETAILS</Text>
          <Text numberOfLines={1} style={styles.title}>YOUR ADDRESSES</Text>
          {!loading && addresses.length > 0 && (
            <Text numberOfLines={1} style={styles.subtitle}>{addresses.length} saved {addresses.length === 1 ? "address" : "addresses"}</Text>
          )}
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add an address"
          style={styles.addIcon}
          onPress={openAdd}
        >
          <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.addIconInner}>
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loading}><View style={styles.stateCard}><ActivityIndicator size="large" color="#FF2E7E" /><Text style={styles.stateText}>Loading your addresses…</Text></View></View>
      ) : addresses.length ? (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {addresses.map((address) => (
            <View key={address.id} style={styles.addressCard}>
              <View style={styles.cardTop}>
                <View style={styles.typeBadge}>
                  <Ionicons name={address.type === "HOME" ? "home-outline" : "briefcase-outline"} size={14} color="#9A4A00" />
                  <Text style={styles.typeText}>{address.type}</Text>
                </View>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Remove ${address.type.toLowerCase()} address for ${address.name}`} style={styles.deleteButton} onPress={() => confirmDelete(address)}>
                  <Ionicons name="trash-outline" size={18} color="#C81E5B" />
                </TouchableOpacity>
              </View>
              <Text style={styles.personName}>{address.name}</Text>
              <Text style={styles.addressLine}>{address.addressLine1}</Text>
              {!!address.addressLine2 && <Text style={styles.addressLine}>{address.addressLine2}</Text>}
              <Text style={styles.addressLine}>{address.city}, {address.emirate}{address.postalCode ? ` ${address.postalCode}` : ""}</Text>
              <Text style={styles.phone}>{address.phone}</Text>
              <View style={styles.cardActions}>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Edit address for ${address.name}`} style={styles.actionButton} onPress={() => openEdit(address)}>
                  <Ionicons name="create-outline" size={16} color="#C81E5B" /><Text numberOfLines={1} style={styles.actionText}>Edit</Text>
                </TouchableOpacity>
                {!address.isDefault && (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Set address for ${address.name} as default`} style={styles.actionButton} onPress={() => makeDefault(address)}>
                    <Ionicons name="star-outline" size={16} color="#C81E5B" /><Text numberOfLines={1} style={styles.actionText}>Set default</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}><Ionicons name="location-outline" size={27} color="#FF2E7E" /></View>
          <Text numberOfLines={1} style={styles.emptyTitle}>NO SAVED ADDRESSES</Text>
          <Text style={styles.emptyText}>Add an address for a faster checkout next time.</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add your first address" style={styles.emptyButton} onPress={openAdd}>
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.emptyButtonInner}>
              <Text style={styles.emptyButtonText}>ADD YOUR FIRST ADDRESS</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View><Text numberOfLines={1} style={styles.eyebrow}>DELIVERY DETAILS</Text><Text numberOfLines={1} style={styles.modalTitle}>{editingId ? "EDIT ADDRESS" : "ADD ADDRESS"}</Text></View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close address form" style={styles.closeButton} onPress={() => setModalVisible(false)}><Ionicons name="close" size={20} color={colors.black} /></TouchableOpacity>
            </View>
            <FormScroll keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>SAVE ADDRESS AS</Text>
              <View style={styles.typeRow}>
                {(["HOME", "OFFICE"] as AddressType[]).map((type) => (
                  <TouchableOpacity key={type} accessibilityRole="radio" accessibilityLabel={`Save address as ${type.toLowerCase()}`} accessibilityState={{ selected: draft.type === type }} style={[styles.typeChoice, draft.type === type && styles.typeChoiceActive]} onPress={() => setDraft((current) => ({ ...current, type }))}>
                    <Text style={[styles.typeChoiceText, draft.type === type && styles.typeChoiceTextActive]}>{type}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Field label="FULL NAME" value={draft.name} onChangeText={(value) => updateDraft("name", value)} placeholder="Name for delivery" />
              <Field label="PHONE NUMBER" value={draft.phone} onChangeText={(value) => updateDraft("phone", value)} placeholder="Phone number" keyboardType="phone-pad" />
              <Field label="ADDRESS LINE 1" value={draft.addressLine1} onChangeText={(value) => updateDraft("addressLine1", value)} placeholder="Building, street, apartment" />
              <Field label="ADDRESS LINE 2 (OPTIONAL)" value={draft.addressLine2 || ""} onChangeText={(value) => updateDraft("addressLine2", value)} placeholder="Area or landmark" />
              <Field label="CITY" value={draft.city} onChangeText={(value) => updateDraft("city", value)} placeholder="City" />
              <Field label="STATE / EMIRATE" value={draft.emirate} onChangeText={(value) => updateDraft("emirate", value)} placeholder="State or emirate" />
              <Field label="POSTAL CODE (OPTIONAL)" value={draft.postalCode || ""} onChangeText={(value) => updateDraft("postalCode", value)} placeholder="Postal code" />
              <TouchableOpacity accessibilityRole="switch" accessibilityLabel="Set as default address" accessibilityState={{ checked: !!draft.isDefault }} style={styles.defaultToggle} onPress={() => setDraft((current) => ({ ...current, isDefault: !current.isDefault }))}>
                <Ionicons name={draft.isDefault ? "checkbox" : "square-outline"} size={22} color="#FF2E7E" />
                <Text style={styles.defaultToggleText}>Set as default address</Text>
              </TouchableOpacity>
            </FormScroll>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Save address" accessibilityState={{ disabled: saving, busy: saving }} style={[styles.saveButton, saving && styles.buttonDisabled]} onPress={saveNewAddress} disabled={saving}>
              <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveButtonInner}>
                {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>SAVE ADDRESS</Text>}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
    </GradientBackground>
  );
}

function Field({ label, ...props }: React.ComponentProps<typeof TextInput> & { label: string }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput {...props} accessibilityLabel={label.toLowerCase()} style={styles.input} placeholderTextColor="#9CA3AF" autoCorrect={false} /></View>;
}

const colors = { black: "#0B1226", gray: "#5B6478", light: "#FFF1E6", border: "#F3E4EC" };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent", paddingHorizontal: 18 },
  header: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 0, marginBottom: 20},
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", elevation: 1, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8 },
  headerSpacer: { width: 44 },
  wordmark: { color: colors.black, fontSize: 15, fontWeight: "900", letterSpacing: 0.5, lineHeight: 18, },
  headingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18, gap: 12 },
  eyebrow: { color: "#B04A6B", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 5, lineHeight: 14, },
  title: { color: colors.black, fontSize: 28, fontWeight: "900", letterSpacing: -0.6, lineHeight: 34, },
  subtitle: { color: colors.gray, fontSize: 13, marginTop: 5, lineHeight: 18, },
  addIcon: { borderRadius: 24, overflow: "hidden" },
  addIconInner: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 60 },
  stateCard: { backgroundColor: "#FFFFFF", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, borderRadius: 20, alignItems: "center", gap: 12, paddingHorizontal: 28, paddingVertical: 32 },
  stateText: { color: colors.gray, fontSize: 14 },
  list: { paddingBottom: 30 },
  addressCard: { backgroundColor: "#FFFFFF", borderRadius: 18, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, padding: 18, marginBottom: 12 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  typeBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FFF1E6", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  typeText: { color: "#9A4A00", fontSize: 10, fontWeight: "900", letterSpacing: 0.7 },
  deleteButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center" },
  personName: { color: colors.black, fontSize: 16, fontWeight: "800", marginBottom: 5 },
  addressLine: { color: "#3D465E", fontSize: 13, lineHeight: 20 },
  phone: { color: colors.black, fontSize: 13, fontWeight: "700", marginTop: 8 },
  emptyState: { backgroundColor: "#FFFFFF", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14, borderRadius: 20, alignItems: "center", paddingHorizontal: 24, paddingVertical: 36, marginTop: 8 },
  emptyIcon: { width: 62, height: 62, borderRadius: 31, backgroundColor: "#FFE3EE", alignItems: "center", justifyContent: "center", marginBottom: 17 },
  emptyTitle: { color: colors.black, fontSize: 16, fontWeight: "900", letterSpacing: 0.5, textAlign: "center" },
  emptyText: { color: colors.gray, fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 8 },
  emptyButton: { borderRadius: 999, overflow: "hidden", marginTop: 20, alignSelf: "stretch" },
  emptyButtonInner: { minHeight: 52, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 20 },
  emptyButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 0.6 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(11,18,38,0.45)" },
  modalCard: { maxHeight: "92%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
  modalHandle: { width: 42, height: 4, borderRadius: 2, backgroundColor: "#E7D9E4", alignSelf: "center", marginBottom: 15 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 15 },
  modalTitle: { color: colors.black, fontSize: 21, fontWeight: "900" },
  closeButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFF1E6", alignItems: "center", justifyContent: "center" },
  field: { marginBottom: 12 },
  fieldLabel: { color: colors.black, fontSize: 10, fontWeight: "900", letterSpacing: 0.7, marginBottom: 7 },
  typeRow: { flexDirection: "row", gap: 9, marginBottom: 15 },
  typeChoice: { minWidth: 96, minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: "#E7D9E4", borderRadius: 999, alignItems: "center", paddingHorizontal: 16, backgroundColor: "#FFF7FA" },
  typeChoiceActive: { backgroundColor: colors.black, borderColor: colors.black },
  typeChoiceText: { color: colors.black, fontSize: 11, fontWeight: "800" },
  typeChoiceTextActive: { color: "#FFFFFF" },
  input: { minHeight: 50, borderWidth: 1, borderColor: "#E7D9E4", borderRadius: 14, paddingHorizontal: 14, color: colors.black, fontSize: 14, backgroundColor: "#FFF7FA" },
  saveButton: { borderRadius: 999, overflow: "hidden", marginTop: 9 },
  saveButtonInner: { minHeight: 54, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  buttonDisabled: { opacity: 0.55 },
  saveButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", letterSpacing: 0.7 },
  defaultBadge: { backgroundColor: "#DCFCE7", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  defaultText: { color: "#166534", fontSize: 10, fontWeight: "900", letterSpacing: 0.7 },
  cardActions: { flexDirection: "row", gap: 10, marginTop: 14 },
  actionButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#FFE3EE", borderRadius: 999, paddingHorizontal: 16 },
  actionText: { color: "#C81E5B", fontSize: 13, fontWeight: "800" },
  defaultToggle: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  defaultToggleText: { color: colors.black, fontSize: 14, fontWeight: "700" },
});

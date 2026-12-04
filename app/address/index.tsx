import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { Address, AddressType, deleteAddress, getAddresses, saveAddress } from "../../src/services/addressService";

type Draft = Omit<Address, "id">;
const emptyDraft: Draft = {
  type: "HOME",
  name: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  emirate: "",
  postalCode: "",
};

export default function AddressScreen() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);

  const loadAddresses = useCallback(async () => {
    try {
      setLoading(true);
      setAddresses(await getAddresses());
    } catch (error: any) {
      Alert.alert("Could not load addresses", error?.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadAddresses(); }, [loadAddresses]));

  const saveNewAddress = async () => {
    if ([draft.name, draft.phone, draft.addressLine1, draft.city, draft.emirate].some((value) => !value.trim())) {
      Alert.alert("Missing details", "Fill in your name, phone, street address, city and state/emirate.");
      return;
    }
    const address: Address = {
      ...draft,
      id: `address_${Date.now()}`,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      addressLine1: draft.addressLine1.trim(),
      addressLine2: draft.addressLine2?.trim(),
      city: draft.city.trim(),
      emirate: draft.emirate.trim(),
      postalCode: draft.postalCode?.trim(),
    };
    try {
      setSaving(true);
      await saveAddress(address);
      setAddresses((current) => [address, ...current]);
      setDraft(emptyDraft);
      setModalVisible(false);
    } catch (error: any) {
      Alert.alert("Could not save address", error?.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (address: Address) => {
    Alert.alert("Remove address?", `Remove ${address.type.toLowerCase()} address for ${address.name}?`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteAddress(address.id);
            setAddresses((current) => current.filter((item) => item.id !== address.id));
          } catch (error: any) {
            Alert.alert("Could not remove address", error?.message || "Please try again.");
          }
        },
      },
    ]);
  };

  const updateDraft = (key: keyof Draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={20} color={colors.black} />
        </TouchableOpacity>
        <Text style={styles.wordmark}>DNA TSHIRT</Text>
        <View style={styles.backButton} />
      </View>

      <View style={styles.headingRow}>
        <View>
          <Text style={styles.eyebrow}>DELIVERY DETAILS</Text>
          <Text style={styles.title}>YOUR ADDRESSES</Text>
        </View>
        <TouchableOpacity
          accessibilityLabel="Add an address"
          style={styles.addIcon}
          onPress={() => { setDraft(emptyDraft); setModalVisible(true); }}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={colors.black} /></View>
      ) : addresses.length ? (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {addresses.map((address) => (
            <View key={address.id} style={styles.addressCard}>
              <View style={styles.cardTop}>
                <View style={styles.typeBadge}>
                  <Ionicons name={address.type === "HOME" ? "home-outline" : "briefcase-outline"} size={14} color={colors.black} />
                  <Text style={styles.typeText}>{address.type}</Text>
                </View>
                <TouchableOpacity accessibilityLabel={`Remove ${address.type.toLowerCase()} address`} onPress={() => confirmDelete(address)}>
                  <Ionicons name="trash-outline" size={18} color={colors.gray} />
                </TouchableOpacity>
              </View>
              <Text style={styles.personName}>{address.name}</Text>
              <Text style={styles.addressLine}>{address.addressLine1}</Text>
              {!!address.addressLine2 && <Text style={styles.addressLine}>{address.addressLine2}</Text>}
              <Text style={styles.addressLine}>{address.city}, {address.emirate}{address.postalCode ? ` ${address.postalCode}` : ""}</Text>
              <Text style={styles.phone}>{address.phone}</Text>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}><Ionicons name="location-outline" size={27} color={colors.black} /></View>
          <Text style={styles.emptyTitle}>NO SAVED ADDRESSES</Text>
          <Text style={styles.emptyText}>Add an address for a faster checkout next time.</Text>
          <TouchableOpacity style={styles.emptyButton} onPress={() => setModalVisible(true)}>
            <Text style={styles.emptyButtonText}>ADD YOUR FIRST ADDRESS</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View><Text style={styles.eyebrow}>DELIVERY DETAILS</Text><Text style={styles.modalTitle}>ADD ADDRESS</Text></View>
              <TouchableOpacity style={styles.closeButton} onPress={() => setModalVisible(false)}><Ionicons name="close" size={20} color={colors.black} /></TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>SAVE ADDRESS AS</Text>
              <View style={styles.typeRow}>
                {(["HOME", "OFFICE"] as AddressType[]).map((type) => (
                  <TouchableOpacity key={type} style={[styles.typeChoice, draft.type === type && styles.typeChoiceActive]} onPress={() => setDraft((current) => ({ ...current, type }))}>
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
            </ScrollView>
            <TouchableOpacity style={styles.saveButton} onPress={saveNewAddress} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>SAVE ADDRESS</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function Field({ label, ...props }: React.ComponentProps<typeof TextInput> & { label: string }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput {...props} style={styles.input} placeholderTextColor="#999999" autoCorrect={false} /></View>;
}

const colors = { black: "#111111", gray: "#737373", light: "#F3F3F3", border: "#E5E5E5" };
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF", paddingHorizontal: 20 },
  header: { height: 50, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4, marginBottom: 28 },
  backButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.light, alignItems: "center", justifyContent: "center" },
  wordmark: { color: colors.black, fontSize: 15, fontWeight: "900", letterSpacing: 0.5 },
  headingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 20 },
  eyebrow: { color: colors.gray, fontSize: 10, fontWeight: "800", letterSpacing: 1.4, marginBottom: 5 },
  title: { color: colors.black, fontSize: 27, fontWeight: "900", letterSpacing: -0.6 },
  addIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.black, alignItems: "center", justifyContent: "center" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingBottom: 30 },
  addressCard: { borderWidth: 1, borderColor: colors.border, borderRadius: 7, padding: 15, marginBottom: 12 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  typeBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.light, paddingHorizontal: 9, paddingVertical: 6 },
  typeText: { color: colors.black, fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  personName: { color: colors.black, fontSize: 15, fontWeight: "800", marginBottom: 5 },
  addressLine: { color: "#4B4B4B", fontSize: 12, lineHeight: 19 },
  phone: { color: colors.black, fontSize: 12, fontWeight: "700", marginTop: 7 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 22, paddingBottom: 60 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.light, alignItems: "center", justifyContent: "center", marginBottom: 17 },
  emptyTitle: { color: colors.black, fontSize: 16, fontWeight: "900", letterSpacing: 0.5 },
  emptyText: { color: colors.gray, fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 8 },
  emptyButton: { backgroundColor: colors.black, paddingHorizontal: 19, paddingVertical: 14, borderRadius: 4, marginTop: 20 },
  emptyButtonText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", letterSpacing: 0.6 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  modalCard: { maxHeight: "92%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
  modalHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: "#D6D6D6", alignSelf: "center", marginBottom: 15 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 15 },
  modalTitle: { color: colors.black, fontSize: 21, fontWeight: "900" },
  closeButton: { width: 35, height: 35, borderRadius: 18, backgroundColor: colors.light, alignItems: "center", justifyContent: "center" },
  field: { marginBottom: 12 },
  fieldLabel: { color: colors.black, fontSize: 9, fontWeight: "900", letterSpacing: 0.7, marginBottom: 6 },
  typeRow: { flexDirection: "row", gap: 9, marginBottom: 15 },
  typeChoice: { minWidth: 88, borderWidth: 1, borderColor: colors.border, borderRadius: 4, alignItems: "center", paddingVertical: 10 },
  typeChoiceActive: { backgroundColor: colors.black, borderColor: colors.black },
  typeChoiceText: { color: colors.black, fontSize: 10, fontWeight: "800" },
  typeChoiceTextActive: { color: "#FFFFFF" },
  input: { minHeight: 43, borderWidth: 1, borderColor: "#D8D8D8", borderRadius: 5, paddingHorizontal: 11, color: colors.black, fontSize: 13 },
  saveButton: { minHeight: 49, backgroundColor: colors.black, borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 9 },
  saveButtonText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", letterSpacing: 0.7 },
});

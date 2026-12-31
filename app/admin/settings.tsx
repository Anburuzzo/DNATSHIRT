import { collection, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { auth, db } from "../../src/config/firebase";
import { isApprovedAdminEmail } from "../../src/config/accountRoles";
import { TextInput, KeyboardFrame, FormScroll } from "../../src/components/KeyboardForm";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Switch,
  
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Settings } from "../../src/types/Settings";
import { uploadImage } from "../../src/services/cloudinary";
import {
  getSettings,
  saveSettings,
  defaultSettings,
} from "../../src/services/settingsService";
import { logger } from "../../src/utils/logger";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import GradientBackground from "../../src/components/GradientBackground";
import { showPremiumAlert } from "../../src/components/PremiumDialog";

function CouponVisibility() {
  const [rows, setRows] = useState<{id:string; code:string; active:boolean; visible:boolean}[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => onSnapshot(collection(db, "coupons"), snapshot => {
    setRows(snapshot.docs.map(row => ({
      id: row.id, code: String(row.get("code") ?? row.id),
      active: row.get("active") === true, visible: row.get("showAtCheckout") === true,
    })));
  }, () => { setRows(null); setFailed(true); }), []);
  async function publish(id: string, visible: boolean) {
    setBusy(true);
    try {
      await updateDoc(doc(db, "coupons", id), { showAtCheckout: visible });
    } catch {
      showPremiumAlert("Could not save visibility", "Please check access and try again.");
    } finally { setBusy(false); }
  }
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>Show at checkout</Text>
    <Text>Only switch on public codes. Changes save immediately.</Text>
    {failed ? <Text>Could not load coupon settings.</Text> : !rows ? <ActivityIndicator /> :
      !rows.length ? <Text>No coupons created yet.</Text> : rows.map(row =>
      <View style={styles.switchRow} key={row.id}>
        <Text style={[styles.label, {flex:1}]}>{row.code}{row.active ? "" : " · Inactive"}</Text>
        <Switch accessibilityLabel={"Show " + row.code + " at checkout"} disabled={busy || (!row.active && !row.visible)}
          value={row.visible} onValueChange={value => void publish(row.id, value)} />
      </View>)}
  </View>;
}

export default function SettingsScreen() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
const [uploadProgress, setUploadProgress] = useState(0);
  const CLOUD_NAME = "ues5tn61";
const UPLOAD_PRESET = "dnatshirt_upload";

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await getSettings();
      setSettings(data);
    } catch (e) {
      logger.error(e);
    } finally {
      setLoading(false);
    }
  };


const onSave = async () => {
  try {
    setLoading(true);

   let logoUrl = settings.logo;

if (selectedLogo) {
  const uploaded = await uploadImage(
    selectedLogo,
    (progress) => {
      setUploadProgress(progress);
    }
  );

  logoUrl = uploaded.secure_url;
}

    const saved = await saveSettings({
      ...settings,
      logo: logoUrl,
    });
    if (!saved) {
      throw new Error(
        "Settings could not be saved. Check your connection and try again."
      );
    }

    setUploadProgress(0);
    setSelectedLogo(null);

    showPremiumAlert("Success", "Settings saved successfully");
  } catch (error: any) {
    logger.error(error);
    showPremiumAlert("Error", error.message);
  } finally {
    setLoading(false);
  }
};

  const update = (key: keyof Settings, value: any) => {
  setSettings(prev => ({
    ...prev,
    [key]: value,
  }));
};


 const [selectedLogo, setSelectedLogo] = useState<any>(null);

const pickLogo = async () => {
  const permission =
    await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    showPremiumAlert(
      "Permission Required",
      "Please allow gallery access."
    );
    return;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.8,
  });

  if (result.canceled) return;

  const image = result.assets[0];

  // Show preview immediately
  setSelectedLogo(image);

  // Update UI with local image
  update("logo", image.uri);
};
  return (
    <GradientBackground>
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardFrame>
    <View style={styles.header}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.backBtn}
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin"))}
      >
        <Ionicons name="arrow-back" size={22} color="#0B1226" />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={styles.title}>Settings</Text>
        <Text numberOfLines={1} style={styles.subtitle}>Configure your DNATSHIRT store.</Text>
      </View>
      {loading && <ActivityIndicator color="#FF3D8A" />}
    </View>
    <FormScroll
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 8 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >

      {/* ========================= */}
      {/* STORE INFORMATION */}
      {/* ========================= */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Store Information
        </Text>

        <Text style={styles.label}>
          Store Name
        </Text>

        <TextInput
          value={settings.storeName}
          onChangeText={(v) => update("storeName", v)}
          placeholder="Store Name"
          accessibilityLabel="Store Name"
          style={styles.input}
        />

        <Text style={styles.label}>
          Email
        </Text>

        <TextInput
          value={settings.storeEmail}
          onChangeText={(v) => update("storeEmail", v)}
          placeholder="Email"
          accessibilityLabel="Email"
          keyboardType="email-address"
          style={styles.input}
        />

        <Text style={styles.label}>
          Phone
        </Text>

        <TextInput
          value={settings.phone}
          onChangeText={(v) => update("phone", v)}
          placeholder="Phone Number"
          accessibilityLabel="Phone Number"
          keyboardType="phone-pad"
          style={styles.input}
        />

        <Text style={styles.label}>
          Address
        </Text>

        <TextInput
          value={settings.address}
          onChangeText={(v) => update("address", v)}
          placeholder="Store Address"
          accessibilityLabel="Store Address"
          multiline
          style={[styles.input, { height: 90 }]}
        />


           
<Text style={styles.label}>Store Logo</Text>

<TouchableOpacity onPress={pickLogo} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Upload store logo">
  {settings.logo ? (
    <Image
      source={{ uri: settings.logo }}
      style={styles.logo}
      resizeMode="contain"
    />
  ) : (
    <View style={styles.emptyLogo}>
      <Text style={styles.logoIcon}>📷</Text>
      <Text style={styles.logoText}>Tap to upload logo</Text>
    </View>
  )}
</TouchableOpacity>
</View>
        

      {/* ========================= */}
      {/* PAYMENT */}
      {/* ========================= */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Payment Settings
        </Text>

        <Text style={styles.label}>
          Currency
        </Text>

        <TextInput
          value={settings.currency}
          onChangeText={(v) =>
            update("currency", v)
          }
          placeholder="INR"
          accessibilityLabel="INR"
          style={styles.input}
        />

        <View style={styles.switchRow}>
          <View>
            <Text style={styles.switchTitle}>
              Cash On Delivery
            </Text>

            <Text style={styles.switchSub}>
              Enable COD orders
            </Text>
          </View>

          <Switch
            accessibilityLabel="Cash on delivery"
            trackColor={{ false: "#E8DCE6", true: "#FF3D8A" }}
            thumbColor="#FFFFFF"
            value={settings.cashOnDelivery}
            onValueChange={(v) =>
              update("cashOnDelivery", v)
            }
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View>
            <Text style={styles.switchTitle}>
              Online Payment
            </Text>

            <Text style={styles.switchSub}>
              Stripe / Razorpay
            </Text>
          </View>

          <Switch
            accessibilityLabel="Online payment"
            trackColor={{ false: "#E8DCE6", true: "#FF3D8A" }}
            thumbColor="#FFFFFF"
            value={settings.onlinePayment}
            onValueChange={(v) =>
              update("onlinePayment", v)
            }
          />
        </View>
      </View>

      {/* ========================= */}
      {/* DELIVERY */}
      {/* ========================= */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Delivery Settings
        </Text>

        <Text style={styles.label}>
          Shipping Charge
        </Text>

        <TextInput
          value={String(settings.shippingCharge)}
          accessibilityLabel="Shipping charge"
          keyboardType="numeric"
          onChangeText={(v) =>
            update(
              "shippingCharge",
              Number(v)
            )
          }
          style={styles.input}
        />

        <Text style={styles.label}>
          Free Shipping Above
        </Text>

        <TextInput
          value={String(
            settings.freeShippingAbove
          )}
          accessibilityLabel="Free shipping above"
          keyboardType="numeric"
          onChangeText={(v) =>
            update(
              "freeShippingAbove",
              Number(v)
            )
          }
          style={styles.input}
        />

        <Text style={styles.label}>
          Delivery Days
        </Text>

        <TextInput
          value={String(settings.deliveryDays)}
          accessibilityLabel="Delivery days"
          keyboardType="numeric"
          onChangeText={(v) =>
            update(
              "deliveryDays",
              Number(v)
            )
          }
          style={styles.input}
        />
      </View>

      {/* ========================= */}
      {/* INVENTORY */}
      {/* ========================= */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Inventory Settings
        </Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>
              Auto Reduce Stock
            </Text>

            <Text style={styles.switchSub}>
              Reduce inventory after every order
            </Text>
          </View>

          <Switch
            accessibilityLabel="Auto reduce stock"
            trackColor={{ false: "#E8DCE6", true: "#FF3D8A" }}
            thumbColor="#FFFFFF"
            value={settings.autoReduceStock}
            onValueChange={(v) =>
              update("autoReduceStock", v)
            }
          />
        </View>

        <View style={styles.divider} />

        <Text style={styles.label}>
          Low Stock Alert
        </Text>

        <TextInput
          value={String(settings.lowStockAlert)}
          accessibilityLabel="Low stock alert"
          keyboardType="numeric"
          style={styles.input}
          onChangeText={(v) =>
            update(
              "lowStockAlert",
              Number(v)
            )
          }
        />
      </View>

      {/* ========================= */}
      {/* NOTIFICATIONS */}
      {/* ========================= */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Notification Settings
        </Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>
              Order Notifications
            </Text>

            <Text style={styles.switchSub}>
              Receive notification for every order
            </Text>
          </View>

          <Switch
            accessibilityLabel="Order notifications"
            trackColor={{ false: "#E8DCE6", true: "#FF3D8A" }}
            thumbColor="#FFFFFF"
            value={settings.orderNotification}
            onValueChange={(v) =>
              update(
                "orderNotification",
                v
              )
            }
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>
              Low Stock Notifications
            </Text>

            <Text style={styles.switchSub}>
              Notify when stock reaches limit
            </Text>
          </View>

          <Switch
            accessibilityLabel="Low stock notifications"
            trackColor={{ false: "#E8DCE6", true: "#FF3D8A" }}
            thumbColor="#FFFFFF"
            value={settings.lowStockNotification}
            onValueChange={(v) =>
              update(
                "lowStockNotification",
                v
              )
            }
          />
        </View>
      </View>

      {/* ========================= */}
      {/* APPEARANCE */}
      {/* ========================= */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Appearance
        </Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>
              Dark Mode
            </Text>

            <Text style={styles.switchSub}>
              Enable dark appearance
            </Text>
          </View>

          <Switch
            accessibilityLabel="Dark mode"
            trackColor={{ false: "#E8DCE6", true: "#FF3D8A" }}
            thumbColor="#FFFFFF"
            value={settings.darkMode}
            onValueChange={(v) =>
              update("darkMode", v)
            }
          />
        </View>
      </View>

      {/* ========================= */}
      {/* ABOUT */}
      {/* ========================= */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          About
        </Text>

        <View style={styles.aboutRow}>
          <Text style={styles.aboutLabel}>
            App Version
          </Text>

          <Text style={styles.version}>
            {settings.version}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.aboutRow}>
          <Text style={styles.aboutLabel}>
            Store
          </Text>

          <Text style={styles.version}>
            DNATSHIRT
          </Text>
        </View>
      </View>

      {/* ========================= */}
      {/* SAVE BUTTON */}
      {/* ========================= */}

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Save settings"
        activeOpacity={0.9}
        disabled={saving}
        onPress={onSave}
      >
        <LinearGradient
          colors={["#FF8A3D", "#FF3D8A"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.saveButton}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveText}>Save settings</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {auth.currentUser?.emailVerified && isApprovedAdminEmail(auth.currentUser.email) && <CouponVisibility />}
      <View style={{ height: 40 }} />

    </FormScroll>
    </KeyboardFrame>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16, paddingTop: 4, },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },

  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0B1226", lineHeight: 27, },

  subtitle: {
    fontSize: 13,
    color: "#5B5566",
    marginTop: 2, lineHeight: 18, },

  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  cardTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0B1226",
    marginBottom: 14,
  },

  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0B1226",
    marginBottom: 8,
    marginTop: 8,
  },

  input: {
    backgroundColor: "#FFFBFD",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 52,
    fontSize: 16,
    color: "#0B1226",
    borderWidth: 1,
    borderColor: "#E8DCE6",
    marginBottom: 15,
  },

  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    minHeight: 56,
  },

  switchTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0B1226",
  },

  switchSub: {
    marginTop: 5,
    color: "#606571",
    fontSize: 13,
  },

  divider: {
    height: 1,
    backgroundColor: "#F3E2EC",
    marginVertical: 15,
  },

  aboutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },

  aboutLabel: {
    fontSize: 16,
    color: "#0B1226",
    fontWeight: "600",
  },

  version: {
    fontSize: 15,
    color: "#8A2A52",
    fontWeight: "600",
  },

  saveButton: {
    borderRadius: 16,
    minHeight: 56,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 6,
    marginBottom: 10,
  },

  saveText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },

  logoContainer: {
  alignItems: "center",
  marginBottom: 20,
},





uploadButton: {
  backgroundColor: "#FF3D8A",
  paddingHorizontal: 20,
  paddingVertical: 12,
  borderRadius: 12,
  marginBottom: 10,
},

uploadText: {
  color: "#fff",
  fontWeight: "700",
},

removeButton: {
  backgroundColor: "#ff4444",
  paddingHorizontal: 20,
  paddingVertical: 12,
  borderRadius: 12,
},

removeText: {
  color: "#fff",
  fontWeight: "700",
},



logoPlaceholder: {
  fontSize: 10,
  color: "#777",
  fontWeight: "600",
},

logo: {
  width: 120,
  height: 120,
  borderRadius: 16,
  alignSelf: "center",
  marginVertical: 15,
  borderWidth: 1,
  borderColor: "#E8DCE6",
  backgroundColor: "#FFFBFD",
},

emptyLogo: {
  width: 140,
  height: 120,
  borderRadius: 16,
  borderWidth: 1.5,
  borderColor: "#FFB9D6",
  backgroundColor: "#FFF1F7",
  borderStyle: "dashed",
  justifyContent: "center",
  alignItems: "center",
  alignSelf: "center",
  marginVertical: 15,
},

logoIcon: {
  fontSize: 36,
},

logoText: {
  marginTop: 8,
  color: "#B23A6B",
  fontSize: 14,
},
});

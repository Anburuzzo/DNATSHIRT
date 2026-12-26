import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "../../src/config/firebase";
import { Settings } from "../types/Settings";
import { logger } from "../utils/logger";
import {
  normalizeStorefrontSettings,
  StorefrontSettings,
} from "./delivery";

const SETTINGS_DOC = "store";

export const defaultSettings: Settings = {
  storeName: "DNATSHIRT",
  storeEmail: "admin@dnatshirt.com",
  phone: "",
  address: "",
  logo: "",

  currency: "INR",

  cashOnDelivery: true,
  onlinePayment: false,

  shippingCharge: 0,
  freeShippingAbove: 0,
  deliveryDays: 3,

  autoReduceStock: true,
  lowStockAlert: 5,

  orderNotification: true,
  lowStockNotification: true,

  darkMode: false,

  version: "1.0.0",
};

// Admin view of settings/store: stored values merged over the defaults, so
// fields added later (or never saved) still have a value in the form.
// Reading never writes: a missing document just returns the defaults, and
// the document is only created when the admin saves. (The old write-on-read
// also failed for customers, who cannot write settings.)
export const getSettings = async (): Promise<Settings> => {
  try {
    const ref = doc(db, "settings", SETTINGS_DOC);

    const snapshot = await getDoc(ref);

    if (!snapshot.exists()) {
      return { ...defaultSettings };
    }

    return { ...defaultSettings, ...(snapshot.data() as Partial<Settings>) };
  } catch (error) {
    logger.error("Get Settings Error :", error);
    return { ...defaultSettings };
  }
};

// Storefront view of settings/store for delivery + payment availability
// (ProductCard, Cart, Checkout). Unlike getSettings this does NOT merge
// the admin defaults: a missing cashOnDelivery/onlinePayment field stays
// undefined so only an explicit `false` disables a payment method, which
// matches the payment backend. A missing document or a read error means
// no delivery charge and both methods available.
export const getStorefrontSettings = async (): Promise<StorefrontSettings> => {
  try {
    const snapshot = await getDoc(doc(db, "settings", SETTINGS_DOC));
    return normalizeStorefrontSettings(
      snapshot.exists() ? snapshot.data() : null,
    );
  } catch (error) {
    logger.error("Get Storefront Settings Error :", error);
    return normalizeStorefrontSettings(null);
  }
};

export const saveSettings = async (
  settings: Settings
): Promise<boolean> => {
  try {
    const ref = doc(db, "settings", SETTINGS_DOC);

    await setDoc(ref, settings, { merge: true });

    return true;
  } catch (error) {
    logger.error("Save Settings Error :", error);
    return false;
  }
};

export const updateSettings = async (
  data: Partial<Settings>
): Promise<boolean> => {
  try {
    const ref = doc(db, "settings", SETTINGS_DOC);

    await updateDoc(ref, data);

    return true;
  } catch (error) {
    logger.error("Update Settings Error :", error);
    return false;
  }
};

export const resetSettings = async (): Promise<boolean> => {
  try {
    const ref = doc(db, "settings", SETTINGS_DOC);

    await setDoc(ref, defaultSettings);

    return true;
  } catch (error) {
    logger.error("Reset Settings Error :", error);
    return false;
  }
};



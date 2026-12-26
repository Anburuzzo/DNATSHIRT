import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";

import { db, auth } from "../config/firebase";

export type AddressType = "HOME" | "OFFICE";

export type Address = {
  id: string;
  type: AddressType;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  emirate: string;
  postalCode?: string;
  isDefault?: boolean;
};

const addressesRef = (uid: string) => collection(db, "users", uid, "addresses");

export const getAddresses = async (): Promise<Address[]> => {
  const user = auth.currentUser;
  if (!user) return [];
  const snapshot = await getDocs(addressesRef(user.uid));
  const addresses = snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  })) as Address[];
  // Default first so checkout pre-selects it.
  return addresses.sort((a, b) => Number(b.isDefault || false) - Number(a.isDefault || false));
};

export const saveAddress = async (address: Address) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Please login to save your address.");
  if (!address.isDefault) {
    await setDoc(doc(db, "users", user.uid, "addresses", address.id), address);
    return;
  }
  // Only one default: clear the flag on every other address in one batch.
  const snapshot = await getDocs(addressesRef(user.uid));
  const batch = writeBatch(db);
  snapshot.docs.forEach((item) => {
    if (item.id !== address.id && item.data().isDefault) {
      batch.update(item.ref, { isDefault: false });
    }
  });
  batch.set(doc(db, "users", user.uid, "addresses", address.id), address);
  await batch.commit();
};

export const setDefaultAddress = async (addressId: string) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Please login to manage your addresses.");
  const snapshot = await getDocs(addressesRef(user.uid));
  const batch = writeBatch(db);
  snapshot.docs.forEach((item) => {
    batch.update(item.ref, { isDefault: item.id === addressId });
  });
  await batch.commit();
};

export const deleteAddress = async (addressId: string) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Please login to manage your addresses.");
  const snapshot = await getDocs(addressesRef(user.uid));
  const wasDefault = snapshot.docs.some(
    (item) => item.id === addressId && item.data().isDefault,
  );
  await deleteDoc(doc(db, "users", user.uid, "addresses", addressId));
  // Promote another address so checkout still has a default.
  if (wasDefault) {
    const next = snapshot.docs.find((item) => item.id !== addressId);
    if (next) await setDefaultAddress(next.id);
  }
};

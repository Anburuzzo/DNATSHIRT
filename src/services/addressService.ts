import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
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
};

export const getAddresses = async (): Promise<Address[]> => {
  const user = auth.currentUser;

  if (!user) {
    return [];
  }

  const snapshot = await getDocs(
    collection(db, "users", user.uid, "addresses"),
  );

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  })) as Address[];
};

export const saveAddress = async (address: Address) => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login to save your address.");
  }

  await setDoc(
    doc(db, "users", user.uid, "addresses", address.id),
    address,
  );
};

export const deleteAddress = async (addressId: string) => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please login to manage your addresses.");
  }
  await deleteDoc(doc(db, "users", user.uid, "addresses", addressId));
};

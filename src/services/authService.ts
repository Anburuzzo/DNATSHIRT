import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../config/firebase";

import { auth } from "../config/firebase";
import type { AccountType } from "../config/accountRoles";
import { requestAdminAccess } from "./adminAccessService";

export const signupUser = async (
  email: string,
  password: string,
  accountType: AccountType = "customer",
) => {
  const credential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  if (accountType === "customer") return { credential, adminRequest: null };

  try {
    return { credential, adminRequest: await requestAdminAccess() };
  } catch {
    // Firebase Auth already created the account. The request can be retried from Profile.
    return { credential, adminRequest: null };
  }
};

export const loginUser = (
  email: string,
  password: string
) => {
  return signInWithEmailAndPassword(
    auth,
    email,
    password
  );
};


export const logoutUser = () => {
  return signOut(auth);
};

export const requestPasswordReset = (email: string) => {
  return sendPasswordResetEmail(auth, email.trim());
};

export const getProfileDetails = async (): Promise<{ name: string; phone: string }> => {
  const user = auth.currentUser;
  if (!user) return { name: "", phone: "" };
  try {
    const snapshot = await getDoc(doc(db, "users", user.uid));
    const data = snapshot.data() || {};
    return {
      name: String(data.name || user.displayName || ""),
      phone: String(data.phone || ""),
    };
  } catch {
    return { name: user.displayName || "", phone: "" };
  }
};

export const updateProfileDetails = async (name: string, phone: string) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Please login to edit your profile.");
  await updateProfile(user, { displayName: name.trim() });
  await setDoc(
    doc(db, "users", user.uid),
    { name: name.trim(), phone: phone.trim(), updatedAt: new Date().toISOString() },
    { merge: true },
  );
};

export const hasPasswordProvider = () =>
  !!auth.currentUser?.providerData.some((provider) => provider.providerId === "password");

export const changePassword = async (currentPassword: string, newPassword: string) => {
  const user = auth.currentUser;
  if (!user?.email) throw new Error("Please login to change your password.");
  if (!hasPasswordProvider()) {
    throw new Error("This account signs in with Google/Apple, so there is no app password to change.");
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
};

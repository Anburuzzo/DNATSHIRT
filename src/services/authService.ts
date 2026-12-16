import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from "firebase/auth";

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

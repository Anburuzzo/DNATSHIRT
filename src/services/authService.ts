import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut
} from "firebase/auth";

import { auth } from "../config/firebase";
import { AccountType, isApprovedAdminEmail } from "../config/accountRoles";
import { saveAccountType } from "./accountService";
import { isAdminFunctionsMissing, requestAdminAccess } from "./adminAccessService";
export const signupUser = (
  email: string,
  password: string,
  accountType: AccountType = "customer",
) => {
  const normalizedEmail = email.trim().toLowerCase();
  return createUserWithEmailAndPassword(auth, normalizedEmail, password).then(async (credential) => {
    // All new accounts remain customers until a trusted admin approves the request.
    await saveAccountType(credential.user.uid, normalizedEmail, "customer");
    let adminRequestSubmitted = false;
    if (accountType === "admin") {
      await sendEmailVerification(credential.user);
      if (isApprovedAdminEmail(normalizedEmail)) {
        adminRequestSubmitted = true;
      } else {
        try {
          await requestAdminAccess();
          adminRequestSubmitted = true;
        } catch (error: any) {
          // Keep account creation usable if Functions have not been deployed yet.
          if (!isAdminFunctionsMissing(error)) throw error;
        }
      }
    }
    return { credential, adminRequestSubmitted };
  });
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

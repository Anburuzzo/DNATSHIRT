import { doc, setDoc } from "firebase/firestore";
import { db } from "../config/firebase";
import { AccountType, isApprovedAdminEmail } from "../config/accountRoles";

export const saveAccountType = async (
  uid: string,
  email: string,
  accountType: AccountType,
) => {
  if (accountType === "admin" && !isApprovedAdminEmail(email)) {
    throw new Error("Admin accounts are restricted to approved email addresses.");
  }
  await setDoc(doc(db, "users", uid), {
    email: email.trim().toLowerCase(),
    accountType,
    updatedAt: new Date().toISOString(),
  }, { merge: true });
};

import {
  createContext,
  useEffect,
  useState,
} from "react";

import {
  onAuthStateChanged,
  User,
} from "firebase/auth";

import { auth } from "../config/firebase";
import { AccountType, isApprovedAdminEmail } from "../config/accountRoles";

export const AuthContext =
  createContext<any>(null);

export default function AuthProvider({
  children,
}: any) {
  const [user, setUser] =
    useState<User | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [accountType, setAccountType] = useState<AccountType>("customer");

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoading(true);
      if (!currentUser) {
        setAccountType("customer");
        setLoading(false);
        return;
      }

      let nextAccountType: AccountType = "customer";
      try {
        const token = await currentUser.getIdTokenResult(true);
        if (
          (currentUser.emailVerified && token.claims.admin === true) ||
          isApprovedAdminEmail(currentUser.email)
        ) nextAccountType = "admin";
      } catch (error) {
        console.warn("Could not load account claims:", error);
        if (isApprovedAdminEmail(currentUser.email)) {
          nextAccountType = "admin";
        }
      }

      if (!active || auth.currentUser?.uid !== currentUser.uid) return;
      setAccountType(nextAccountType);
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, accountType, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
}

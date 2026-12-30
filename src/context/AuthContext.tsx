import {
  createContext,
  useEffect,
  useState,
} from "react";

import {
  onAuthStateChanged,
  User,
} from "firebase/auth";

import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../config/firebase";
import type { AccountType } from "../config/accountRoles";
import { logger } from "../utils/logger";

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
    let revision = 0;
    let stopBlock: (() => void) | undefined;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      const current = ++revision;
      stopBlock?.();
      stopBlock = undefined;
      setAccountType("customer");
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
        if (token.claims.admin === true) nextAccountType = "admin";
      } catch (error) {
        logger.warn("Could not load account claims:", error);
      }

      const valid = () => active && current === revision && auth.currentUser?.uid === currentUser.uid;
      if (!valid()) return;
      if (nextAccountType === "admin") {
        // Do not grant admin access from a cached absence of a suspension.
        stopBlock = onSnapshot(doc(db, "adminBlocks", currentUser.uid),
          { includeMetadataChanges: true },
          snapshot => {
            if (!valid()) return;
            setAccountType(snapshot.exists() || snapshot.metadata.fromCache ? "customer" : "admin");
            setLoading(false);
          }, error => {
            if (!valid()) return;
            logger.warn("Could not confirm store access:", error);
            setAccountType("customer");
            setLoading(false);
          });
        return;
      }
      setLoading(false);
    });

    return () => {
      active = false;
      stopBlock?.();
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

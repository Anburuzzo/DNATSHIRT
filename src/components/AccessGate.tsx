import { useContext, type ReactNode } from "react";
import { Redirect } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { AuthContext } from "../context/AuthContext";

export function AccessGate({ children }: { children: ReactNode }) {
  const { user, loading } = useContext(AuthContext);
  const focused = useIsFocused();
  if (loading) return null;
  if (!user) return focused ? <Redirect href="/login" /> : null;
  return <>{children}</>;
}

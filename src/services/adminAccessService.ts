import { getFunctions, httpsCallable } from "firebase/functions";
import app from "../config/firebase";

const functions = getFunctions(app);

export type AdminRequest = {
  uid: string;
  email: string;
  emailVerified: boolean;
  status: "pending";
  createdAt: string | null;
};

export const isAdminFunctionsMissing = (error: any) =>
  error?.code === "functions/not-found" ||
  error?.code === "not-found" ||
  error?.message === "not-found";

export const requestAdminAccess = async () => {
  const call = httpsCallable<void, { status: string }>(functions, "requestAdminAccess");
  return (await call()).data;
};

export const getPendingAdminRequests = async () => {
  const call = httpsCallable<void, { requests: AdminRequest[] }>(functions, "listAdminRequests");
  return (await call()).data.requests;
};

export const reviewAdminRequest = async (uid: string, decision: "approve" | "reject") => {
  const call = httpsCallable<{ uid: string; decision: "approve" | "reject" }, { status: string }>(functions, "reviewAdminRequest");
  return (await call({ uid, decision })).data;
};


import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
  type Auth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyAZTYQBsGi26bFMyKK7vx-flvrETLbFv_4",
  authDomain: "dnatshirt-dd769.firebaseapp.com",
  projectId: "dnatshirt-dd769",
  storageBucket: "dnatshirt-dd769.firebasestorage.app",
  messagingSenderId: "1054986002200",
  appId: "1:1054986002200:web:7b78b77d568c8bc393886d",
  measurementId: "G-V24CP93TS8",
};

const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);

let auth: Auth;

try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error: any) {
  if (error.code === "auth/already-initialized") {
    auth = getAuth(app);
  } else {
    throw error;
  }
}

export { auth };
export const db = getFirestore(app);
export const functions = getFunctions(app);

export default app;

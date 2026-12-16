import type AsyncStorage from "@react-native-async-storage/async-storage";
import type { Persistence } from "firebase/auth";

// Metro resolves the native Firebase Auth implementation. The public TypeScript
// entry point omits the native-only persistence helper.
declare module "firebase/auth" {
  export function getReactNativePersistence(storage: Pick<typeof AsyncStorage, "getItem" | "setItem" | "removeItem">): Persistence;
}

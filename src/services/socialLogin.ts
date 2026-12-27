import { Platform } from "react-native";
import { GoogleAuthProvider, OAuthProvider, signInWithCredential } from "firebase/auth";
import * as Apple from "expo-apple-authentication";
import { auth } from "../config/firebase";

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "1054986002200-uervomigu17o12av5l6nkhd3jodjncbm.apps.googleusercontent.com";
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
export const googleReady = !!webClientId && (Platform.OS === "android" ||
  (Platform.OS === "ios" && !!iosClientId));

export async function googleLogin() {
  if (!googleReady) throw new Error("Missing Google configuration");
  const { GoogleSignin, isSuccessResponse } = await import("@react-native-google-signin/google-signin");
  GoogleSignin.configure({ webClientId, iosClientId });
  if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await GoogleSignin.signIn();
  if (!isSuccessResponse(result)) return null;
  if (!result.data.idToken) throw new Error("Missing Google token");
  return signInWithCredential(auth, GoogleAuthProvider.credential(result.data.idToken));
}

export async function appleLogin() {
  if (Platform.OS !== "ios") throw new Error("Apple sign-in requires iOS");
  const Crypto = await import("expo-crypto");
  const bytes = await Crypto.getRandomBytesAsync(32);
  const rawNonce = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  const result = await Apple.signInAsync({
    nonce, requestedScopes: [Apple.AppleAuthenticationScope.EMAIL],
  });
  if (!result.identityToken) throw new Error("Missing Apple token");
  return signInWithCredential(auth, new OAuthProvider("apple.com").credential({
    idToken: result.identityToken, rawNonce,
  }));
}

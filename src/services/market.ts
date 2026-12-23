import { httpsCallable } from "firebase/functions";
import { functions } from "../config/firebase";
import * as ImagePicker from "expo-image-picker";
import { uploadImage } from "./cloudinary";
export const market = async (
  action: string,
  data: Record<string, unknown> = {},
) =>
  (
    await httpsCallable<Record<string, unknown>, any>(
      functions,
      "marketplace",
    )({ ...data, action })
  ).data;
export async function photo() {
  const pick = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.75,
  });
  return pick.canceled
    ? ""
    : ((await uploadImage(pick.assets[0])).secure_url as string);
}

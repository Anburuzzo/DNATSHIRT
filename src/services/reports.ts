import { Alert, Platform, Share } from "react-native";
import {
  StorageAccessFramework as SAF,
  EncodingType,
} from "expo-file-system/legacy";
import { type OrderRecord } from "./orderService";
function safe(s: unknown) {
  const value = String(s ?? "").replace(/[\r\n]/g, " ");
  return (
    '"' +
    (/^[\s]*[=+@-]/.test(value) ? "'" : "") +
    value.replace(/"/g, '""') +
    '"'
  );
}
export function salesCsv(orders: OrderRecord[]) {
  return [
    "Order ID,Status,Order total INR,Delivered sales INR",
    ...orders.map((o) =>
      [o.id, o.status, o.total, o.status === "Delivered" ? o.total : 0]
        .map(safe)
        .join(","),
    ),
  ].join("\r\n");
}
export async function download(name: string, mime: string, body: string) {
  try {
    if (Platform.OS !== "android") {
      if (mime === "text/csv") await Share.share({ message: body });
      else Alert.alert("PDF export requires Android");
      return;
    }
    const folder = await SAF.requestDirectoryPermissionsAsync();
    if (!folder.granted) return;
    const file = await SAF.createFileAsync(folder.directoryUri, name, mime);
    await SAF.writeAsStringAsync(file, body, { encoding: EncodingType.UTF8 });
    Alert.alert("Saved", name);
  } catch {
    Alert.alert("Export failed", "Choose a writable folder and try again.");
  }
}

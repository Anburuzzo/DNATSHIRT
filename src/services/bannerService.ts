import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../config/firebase";

export type StoreBanner = {
  id: string;
  eyebrow: string;
  title: string;
  detail: string;
  category: string;
  action: string;
  image: string;
  sortOrder: number;
  isActive: boolean;
};

export function watchStoreBanners(onBanners: (banners: StoreBanner[]) => void, onError?: (error: Error) => void) {
  return onSnapshot(collection(db, "banners"), (snapshot) => {
    const banners = snapshot.docs.map((item) => {
      const data = item.data();
      return {
        id: item.id,
        eyebrow: String(data.eyebrow || ""),
        title: String(data.title || ""),
        detail: String(data.detail || ""),
        category: String(data.category || "All"),
        action: String(data.action || "SHOP NOW"),
        image: String(data.image || ""),
        sortOrder: Number(data.sortOrder || 0),
        isActive: data.isActive !== false,
      };
    }).sort((a, b) => a.sortOrder - b.sortOrder);
    onBanners(banners);
  }, (error) => onError?.(error));
}
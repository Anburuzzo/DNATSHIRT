import { Shimmer } from "./StoreSkeleton";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import {
  ImageBackground,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { watchStoreBanners, type StoreBanner } from "../services/bannerService";

type Banner = Omit<StoreBanner, "id" | "sortOrder" | "isActive">;

const fallbackBanners: Banner[] = [
  {
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab",
    eyebrow: "DNA TSHIRT  /  NEW DROP",
    title: "MAKE ROOM\nFOR YOUR STYLE.",
    detail: "Everyday pieces. Your own point of view.",
    category: "Oversized",
    action: "SHOP OVERSIZED",
  },
  {
    image: "https://images.unsplash.com/photo-1503341504253-dff4815485f1",
    eyebrow: "MADE TO MOVE WITH YOU",
    title: "YOUR LOOK.\nYOUR RULES.",
    detail: "Find the fit that feels like you.",
    category: "Streetwear",
    action: "SHOP STREETWEAR",
  },
  {
    image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7",
    eyebrow: "THE LAYERING EDIT",
    title: "COLD DAYS.\nBOLD FITS.",
    detail: "Reach for your new everyday layer.",
    category: "Hoodie",
    action: "SHOP HOODIES",
  },
];

type BannerSliderProps = {
  onSelectCategory?: (category: string) => void;
};

export default function BannerSlider({ onSelectCategory }: BannerSliderProps) {
  const [settled, setSettled] = useState<Record<string, boolean>>({});
  const focused = useIsFocused();
  const scrollRef = useRef<ScrollView>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [banners, setBanners] = useState<Banner[]>(fallbackBanners);
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = screenWidth - 36;

  useEffect(() => watchStoreBanners((items) => {
    const active = items.filter((banner) => banner.isActive && banner.image);
    const next = items.length === 0 ? fallbackBanners : active;
    setBanners(next);
    setCurrentIndex(index => Math.min(index, Math.max(0, next.length - 1)));
  }), []);

  useEffect(() => {
    if (!focused || banners.length < 2) return;
    const interval = setInterval(() => {
      setCurrentIndex((current) => {
        const next = (current + 1) % banners.length;
        scrollRef.current?.scrollTo({ x: next * cardWidth, animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(interval);
  }, [focused, cardWidth, banners.length]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!banners.length) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / cardWidth);
    setCurrentIndex(Math.max(0, Math.min(index, banners.length - 1)));
  };

  return (
    <View>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        accessibilityLabel="Featured collections"
      >
        {banners.map((banner, index) => (
          <ImageBackground
            key={`${banner.image}-${index}`}
            onLoadEnd={() => setSettled(prev => ({ ...prev, [banner.image]: true }))}
            source={{ uri: banner.image }}
            style={[styles.slide, { width: cardWidth }]}
            imageStyle={styles.photo}
            resizeMode="cover"
          >
            <LinearGradient colors={["rgba(255,138,0,0.88)","rgba(255,46,126,0.82)","rgba(124,58,237,0.78)"]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.shade} />
            <View style={styles.copy}>
              {!!banner.eyebrow && (
                <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saleBadge}>
                  <Ionicons name="sparkles" size={12} color="#FFFFFF" />
                  <Text numberOfLines={1} style={styles.saleBadgeText}>{banner.eyebrow}</Text>
                </LinearGradient>
              )}
              <Text style={styles.headline}>{banner.title}</Text>
              <Text numberOfLines={2} style={styles.detail}>{banner.detail}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={banner.action}
                style={styles.action}
                onPress={() => onSelectCategory?.(banner.category)}
              >
                <Text numberOfLines={1} style={styles.actionText}>{banner.action}</Text>
                <Ionicons name="arrow-forward" size={15} color="#0B1226" />
              </Pressable>
            </View>
            <Text style={styles.slideNumber}>0{currentIndex + 1} / 0{banners.length}</Text>
            {!settled[banner.image] && <Shimmer />}
          </ImageBackground>
        ))}
      </ScrollView>

      <View style={styles.pagination} accessibilityLabel={`Slide ${currentIndex + 1} of ${banners.length}`}>
        {banners.map((banner, index) => (
          <View key={`${banner.category}-${index}`} style={[styles.dot, index === currentIndex && styles.activeDot]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { height: 230, overflow: "hidden", justifyContent: "flex-end", backgroundColor: "#333333", borderRadius: 24 },
  photo: { borderRadius: 24 },
  shade: { ...StyleSheet.absoluteFillObject },
  copy: { paddingHorizontal: 18, paddingBottom: 18, paddingTop: 18, alignItems: "flex-start" },
  saleBadge: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 10 },
  saleBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", letterSpacing: 1.2, lineHeight: 13, },
  headline: { color: "#FFFFFF", fontSize: 30, lineHeight: 32, fontWeight: "900", letterSpacing: -0.6 },
  detail: { color: "#F0F0F0", fontSize: 13, lineHeight: 18, marginTop: 7, marginBottom: 13 },
  action: { minHeight: 44, paddingHorizontal: 16, backgroundColor: "#FFFFFF", borderRadius: 999, flexDirection: "row", alignItems: "center", gap: 8 },
  actionText: { color: "#0B1226", fontSize: 10, fontWeight: "900", letterSpacing: 0.5, lineHeight: 13, },
  slideNumber: { position: "absolute", right: 16, top: 15, color: "#FFFFFF", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  pagination: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(11,18,38,0.25)" },
  activeDot: { width: 20, backgroundColor: "#FF2E7E" },
});

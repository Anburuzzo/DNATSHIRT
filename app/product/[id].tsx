import { Shimmer } from "../../src/components/StoreSkeleton";
import {PhotoZoom} from "../../src/components/PhotoZoom";
import React, { useContext, useEffect, useRef, useState } from "react";

import {
  Dimensions,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { router, useLocalSearchParams } from "expo-router";

import BottomNavigation from "../../src/components/BottomNavigation";
import { CartContext } from "../../src/context/CartContext";
import { WishlistContext } from "../../src/context/WishlistContext";
import {watchSize} from "../../src/components/Restock"; import {Discover} from "../../src/components/Discover";
import { watchStoreProduct } from "../../src/services/productService";

import { Product, PRODUCT_SIZES, isShoeCategory, sizesForCategory, ProductSize } from "../../src/types/Product";
import { SHOE_SIZE_CHART, STANDARD_CHEST_INCHES } from "../../src/utils/sizeGuide";
import { deliveryByLabel } from "../../src/utils/deliveryEstimate";
import { logger } from "../../src/utils/logger";
import GradientBackground from "../../src/components/GradientBackground";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";

const SCREEN_WIDTH = Dimensions.get("window").width;
import { showPremiumAlert } from "../../src/components/PremiumDialog";
const IMAGE_WIDTH = SCREEN_WIDTH - 40;

type ProductWithImages = Product & {
  images?: string[];
};

function ProductHeader() {
  return (
    <View style={styles.topBar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" style={styles.topIcon} onPress={() => router.back()}>
        <Ionicons name="chevron-back" size={22} color="#0B1226" />
      </Pressable>
      <Text style={styles.topLogo}>DN<Text style={styles.topLogoA}>A</Text></Text>
      <View style={styles.topActions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open cart" style={styles.topIcon} onPress={() => router.push("/cart")}>
          <Ionicons name="bag-outline" size={21} color="#0B1226" />
        </Pressable>
      </View>
    </View>
  );
}

function ProductPhoto({ uri }: { uri: string }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  return (
    <View style={[styles.image, { overflow: "hidden", alignItems: "center", justifyContent: "center" }]}>
      <Image source={{ uri }} style={styles.image} resizeMode="cover"
        onLoad={() => setState("ready")} onError={() => setState("error")} />
      {state === "loading" && <Shimmer />}
      {state === "error" && <Text style={[styles.stateText, { position: "absolute" }]}>Photo unavailable</Text>}
    </View>
  );
}

function ProductSkeleton({ top }: { top: number }) {
  return (
    <GradientBackground>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: top + 14 }]}
        showsVerticalScrollIndicator={false}>
        <ProductHeader />
        <View accessible accessibilityLabel="Loading product" accessibilityState={{ busy: true }}>
          <View style={[styles.image, { overflow: "hidden" }]}><Shimmer /></View>
          <View style={[styles.detailsCard, { gap: 12 }]}>
            <View style={[styles.placeholder, { width: "72%", height: 26 }]} />
            <View style={[styles.placeholder, { width: "38%" }]} />
            <View style={[styles.placeholder, { width: "32%", height: 30 }]} />
            <View style={[styles.placeholder, { width: "53%" }]} />
            <View style={[styles.placeholder, { width: "35%", marginTop: 15 }]} />
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[0, 1, 2, 3].map(key => <View key={key} style={[styles.placeholder, { width: "22%", height: 48, borderRadius: 16 }]} />)}
            </View>
          </View>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}

export default function ProductDetails() {
  const insets = useSafeAreaInsets();
  const { id, preferredSize } = useLocalSearchParams<{ id: string; preferredSize?: ProductSize }>();
  const { addToCart, cartItems } = useContext(CartContext);
  const { wishlistItems, toggleWishlist } = useContext(WishlistContext);

  const [product, setProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);

  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [added, setAdded] = useState(false);
  const [zoomVisible, setZoomVisible] = useState(false);
  const [sizeGuideVisible, setSizeGuideVisible] = useState(false);
  const [stockState, setStockState] = useState<"checking" | "live" | "unavailable">("checking");

  const galleryRef = useRef<ScrollView>(null);
  const resetAddedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scale = useSharedValue(1);

  const animatedButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  useEffect(() => {
    setProduct(null);
    setSelectedSize(null);
    setActiveImage(0);
    setStockState("checking");
    setLoading(Boolean(id));
    if (!id) return;

    let firstLiveSnapshot = true;
    // An empty local snapshot can precede the first server response.
    const timeout = setTimeout(() => setLoading(false), 10000);
    const unsubscribe = watchStoreProduct(id, (data, fromCache) => {
      if (fromCache && !data && firstLiveSnapshot) return;
      clearTimeout(timeout);
      if (data) setProduct(data);
      if (fromCache) {
        setStockState("checking");
        setLoading(false);
        return;
      }
      setStockState(data ? "live" : "unavailable");
      const suggested = firstLiveSnapshot && preferredSize && sizesForCategory(data?.category).includes(preferredSize) ? preferredSize : null;
      firstLiveSnapshot = false;
      setSelectedSize((previous) => {
        const size = previous ?? suggested;
        const count = size ? Number(data?.stockBySize?.[size]) : 0;
        return Number.isSafeInteger(count) && count > 0 ? size : null;
      });
      setLoading(false);
    }, (error) => {
      clearTimeout(timeout);
      const unavailable = "code" in error && error.code === "permission-denied";
      setStockState(unavailable ? "unavailable" : "checking");
      if (unavailable) setSelectedSize(null);
      setLoading(false);
    });
    return () => { clearTimeout(timeout); unsubscribe(); };
  }, [id, preferredSize]);

  useEffect(() => {
    return () => {
      if (resetAddedTimer.current) {
        clearTimeout(resetAddedTimer.current);
      }
    };
  }, []);

  if (loading) return <ProductSkeleton top={insets.top} />;

  if (!product) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <View style={styles.stateCard}>
            <Ionicons name="shirt-outline" size={32} color="#FF2E7E" />
            <Text style={styles.stateTitle}>{stockState === "checking" ? "Stock could not be checked" : "Currently unavailable"}</Text>
            <Text style={styles.stateText}>{stockState === "checking" ? "Reopen this product to try again." : "This product is currently unavailable."}</Text>
          </View>
        </View>
      </GradientBackground>
    );
  }

  // Supports multiple images and existing single-image products
  const productImages =
    (product as ProductWithImages).images?.filter(
      (image): image is string =>
        typeof image === "string" && image.trim().length > 0,
    ) ?? [];

  const images =
    productImages.length > 0
      ? productImages
      : product.image
        ? [product.image]
        : [];

  const availableStock = (size: ProductSize) => {
    const count = Number(product.stockBySize?.[size]);
    return stockState === "live" && Number.isSafeInteger(count) && count > 0 ? count : 0;
  };
  const hasAvailableSize = sizesForCategory(product.category).some((size) => availableStock(size) > 0);
  const selectedStock = selectedSize ? availableStock(selectedSize) : 0;
  const chestMeasurements = PRODUCT_SIZES.flatMap((size) => {
    const inches = Number(product.chestBySizeInches?.[size]);
    return Number.isFinite(inches) && inches > 0 ? [{ size, inches }] : [];
  });

  const handleImageScroll = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / IMAGE_WIDTH);

    const safeIndex = Math.max(0, Math.min(index, images.length - 1));

    setActiveImage(safeIndex);
  };

  const selectImage = (index: number) => {
    setActiveImage(index);

    galleryRef.current?.scrollTo({
      x: index * IMAGE_WIDTH,
      animated: true,
    });
  };

  const handleAddToCart = (): boolean => {
    // Guests can add to cart too; sign-in is only needed at checkout, and
    // the guest cart merges into the account cart on sign-in.
    if (!selectedSize) {
      showPremiumAlert("Select Size", "Please select your size first");
      return false;
    }

    const stock = availableStock(selectedSize);

    if (stock <= 0) {
      showPremiumAlert("Out of Stock", "This size is currently unavailable");
      return false;
    }

    const inCart = cartItems.find((item: { id: string; size: ProductSize; quantity: number }) =>
      item.id === product.id && item.size === selectedSize,
    );
    if (inCart && inCart.quantity >= stock) {
      showPremiumAlert("Stock limit", "You already have all available units of this size in your cart.");
      return false;
    }

    try {
      addToCart({
        id: product.id,
        name: product.name,
        price: Number(product.price),
        originalPrice: Number(product.originalPrice ?? product.price),
        image: images[0] || product.image,
        size: selectedSize,
        stockBySize: product.stockBySize,
      });

      setAdded(true);

      if (resetAddedTimer.current) {
        clearTimeout(resetAddedTimer.current);
      }

      resetAddedTimer.current = setTimeout(() => {
        setAdded(false);
      }, 1500);
      return true;
    } catch (error) {
      logger.error("Add to cart error:", error);
      showPremiumAlert("Error", "Unable to add product to cart");
      return false;
    }
  };

  const handleBuyNow = () => {
    if (handleAddToCart()) router.push("/cart");
  };
  const isFavorite = wishlistItems.some((item: any) => item.id === product.id);
  const discount = Number(product.originalPrice) > Number(product.price) && Number(product.originalPrice) > 0
    ? Math.round((1 - Number(product.price) / Number(product.originalPrice)) * 100) : 0;

  return (
    <GradientBackground>
    <View style={styles.main}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 14 }]}
        showsVerticalScrollIndicator={false}
      >
        <ProductHeader />
        {/* PREMIUM PRODUCT IMAGE GALLERY */}
        <View style={styles.gallery}>
          {images.length > 0 ? (
            <>
              <ScrollView
                ref={galleryRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handleImageScroll}
                decelerationRate="fast"
              >
                {images.map((image, index) => (
                  <Pressable
                    key={`${image}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={`View product photo ${index + 1}, tap to zoom`}
                    style={styles.gallerySlide}
                    onPress={() => {
                      setActiveImage(index);
                      setZoomVisible(true);
                    }}
                  >
                    <ProductPhoto uri={image} />

                    <View style={styles.imageLabel}>
                      <Text style={styles.imageLabelText}>
                        {index === 0
                          ? "FRONT VIEW"
                          : index === 1
                            ? "BACK VIEW"
                            : `VIEW ${index + 1}`}
                      </Text>
                    </View>

                    <View style={styles.zoomHint}>
                      <Text style={styles.zoomHintText}>TAP TO ZOOM</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>

              {/* IMAGE COUNTER */}
              {images.length > 1 && (
                <View style={styles.imageCounter}>
                  <Text style={styles.imageCounterText}>
                    {activeImage + 1} / {images.length}
                  </Text>
                </View>
              )}

              <View style={styles.galleryActions}>
                <Pressable accessibilityRole="button" accessibilityLabel={isFavorite ? "Remove from wishlist" : "Add to wishlist"} style={styles.galleryIcon} onPress={() => toggleWishlist(product)}>
                  <Ionicons name={isFavorite ? "heart" : "heart-outline"} size={21} color={isFavorite ? "#FF2E7E" : "#0B1226"} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Share product" style={styles.galleryIcon} onPress={() => Share.share({ message: `${product.name} - ₹${Number(product.price).toLocaleString("en-IN")} on DNA TSHIRT` }).catch(() => {})}>
                  <Ionicons name="share-social-outline" size={20} color="#0B1226" />
                </Pressable>
              </View>
              {/* IMAGE THUMBNAILS */}
              {images.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbnailContainer}
                >
                  {images.map((image, index) => (
                    <Pressable
                      key={`${image}-thumb-${index}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Show product photo ${index + 1}`}
                      accessibilityState={{ selected: activeImage === index }}
                      onPress={() => selectImage(index)}
                      style={[
                        styles.thumbnailWrapper,
                        activeImage === index && styles.activeThumbnail,
                      ]}
                    >
                      <Image
                        source={{ uri: image }}
                        style={styles.thumbnail}
                        resizeMode="cover"
                      />

                      <View style={styles.thumbnailLabel}>
                        <Text style={styles.thumbnailLabelText}>
                          {index === 0
                            ? "FRONT"
                            : index === 1
                              ? "BACK"
                              : `VIEW ${index + 1}`}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              )}

              {images.length > 1 && (
                <Text style={styles.swipeHint}>
                  Swipe or select a thumbnail to view more
                </Text>
              )}
            </>
          ) : (
            <View style={styles.noImage}>
              <Text style={styles.noImageText}>No Product Image</Text>
            </View>
          )}
        </View>

        {/* PRODUCT DETAILS */}
        <View style={styles.detailsCard}>
        <Text style={styles.name}>{product.name}</Text>
        {!!product.category && <Text style={styles.categoryLine}>{product.category}</Text>}

        <View style={styles.productPriceRow}>
          <Text style={styles.price}>₹{Number(product.price).toLocaleString("en-IN")}</Text>
          {Number(product.originalPrice) > Number(product.price) && (
            <><Text style={styles.originalPrice}>₹{Number(product.originalPrice).toLocaleString("en-IN")}</Text><View style={styles.offPill}><Text style={styles.offPillText}>{discount}% OFF</Text></View></>
          )}
        </View>
        <Text style={styles.taxLine}>Inclusive of all taxes</Text>

        <View style={styles.sizeHeader}>
          <Text numberOfLines={1} style={styles.sectionTitle}>Select Size</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.sizeGuideButton} onPress={() => setSizeGuideVisible(true)}>
            <Text style={styles.sizeGuideLink}>Size guide</Text>
          </TouchableOpacity>
        </View>
        {stockState === "checking" && <Text accessibilityLiveRegion="polite" style={styles.stockNotice}>Checking stock. Reconnect to see live availability.</Text>}
        {stockState !== "checking" && !hasAvailableSize && <Text accessibilityLiveRegion="polite" style={styles.stockNotice}>No sizes available right now.</Text>}

        <View style={styles.sizeContainer}>
          {sizesForCategory(product.category).map((size) => {
            const stock = availableStock(size);
            const isSelected = selectedSize === size;
            const isOutOfStock = stock <= 0;

            return (
              <TouchableOpacity
                key={size}
                accessibilityRole="button"
                accessibilityLabel={`Size ${size}, ${stockState === "checking" ? "stock unconfirmed" : isOutOfStock ? "sold out" : `${stock} in stock`}`}
                accessibilityState={{ disabled:stockState==="checking",selected:isSelected }}
                disabled={stockState==="checking"}
                style={[
                  styles.sizeButton,
                  isSelected && styles.selectedSize,
                  isOutOfStock && styles.disabledSize,
                ]}
                onPress={() => isOutOfStock?watchSize(product.id,size,product.name):setSelectedSize(size)}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.sizeText,
                    isSelected && styles.selectedSizeText,
                    isOutOfStock && styles.disabledSizeText,
                  ]}
                >
                  {size}
                </Text>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.stockText,
                    !isSelected && !isOutOfStock && stockState !== "checking" && stock <= 3 && styles.lowStockText,
                    isSelected && styles.selectedSizeText,
                    isOutOfStock && styles.disabledSizeText,
                  ]}
                >
                  {stockState === "checking" ? "Checking" : isOutOfStock ? "Sold out" : `${stock} left`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.followHint}>Tap a sold-out size to follow it in Updates.</Text>{selectedSize && selectedStock > 0 && (
          <Text style={styles.selectedText}>Size {selectedSize} · {selectedStock} available</Text>
        )}

        {product.description ? (
          <Text style={styles.description}>{product.description}</Text>
        ) : null}
        <View style={styles.trustCard}>
          <View style={styles.trustRow}>
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.trustIcon}><Ionicons name="car-outline" size={18} color="#FFFFFF" /></LinearGradient>
            <View style={styles.trustCopy}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.trustTitle}>{deliveryByLabel()}</Text><Text style={styles.trustText}>Maximum 5 days from your order date</Text></View>
          </View>
          <View style={styles.trustRow}>
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.trustIcon}><Ionicons name="shield-checkmark-outline" size={18} color="#FFFFFF" /></LinearGradient>
            <View style={styles.trustCopy}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.trustTitle}>Secure Payment</Text><Text style={styles.trustText}>UPI, Cards & COD at checkout</Text></View>
          </View>
          <View style={styles.trustRow}>
            <LinearGradient colors={["#FF8A00", "#FF2E7E"]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.trustIcon}><Ionicons name="refresh-outline" size={18} color="#FFFFFF" /></LinearGradient>
            <View style={styles.trustCopy}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.trustTitle}>Easy Returns</Text><Text style={styles.trustText}>Return / exchange from your orders</Text></View>
          </View>
        </View>
        </View>

      <Discover product={product}/>
      </ScrollView>

      <Modal visible={sizeGuideVisible} transparent animationType="slide" onRequestClose={() => setSizeGuideVisible(false)}>
        <View style={styles.guideOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} accessibilityLabel="Close size guide" onPress={() => setSizeGuideVisible(false)} />
          <View style={styles.guideSheet} accessibilityViewIsModal>
            <View style={styles.guideHeader}>
              <Text accessibilityRole="header" style={styles.guideTitle}>Size guide</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close size guide" onPress={() => setSizeGuideVisible(false)}>
                <Text style={styles.guideClose}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView bounces={false}>
              {isShoeCategory(product.category) ? (
                <>
                  <Text style={styles.guideBody}>Measure your foot from heel to longest toe in the evening, then match the length below. Between sizes? Pick the larger size.</Text>
                  <View style={styles.guideTable}>
                    <View style={styles.guideRow}>
                      <Text style={styles.guideLabel}>UK</Text>
                      <Text style={styles.guideLabel}>US</Text>
                      <Text style={styles.guideLabel}>EU</Text>
                      <Text style={styles.guideLabel}>Foot (cm)</Text>
                    </View>
                    {SHOE_SIZE_CHART.map((row) => (
                      <View key={row.uk} style={styles.guideRow}>
                        <Text style={styles.guideLabel}>{row.uk}</Text>
                        <Text style={styles.guideBody}>{row.us}</Text>
                        <Text style={styles.guideBody}>{row.eu}</Text>
                        <Text style={styles.guideBody}>{row.cm}</Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : (<>
              <Text style={styles.guideBody}>Lay a T-shirt that fits you flat. Measure across the chest from armpit to armpit, then double that width. Compare it with the garment chest below.</Text>
              {chestMeasurements.length ? (
                <View style={styles.guideTable}>
                  <View style={styles.guideRow}>
                    <Text style={styles.guideLabel}>Size</Text>
                    <Text style={styles.guideLabel}>Garment chest (in)</Text>
                  </View>
                  {chestMeasurements.map(({ size, inches }) => (
                    <View key={size} style={styles.guideRow}>
                      <Text style={styles.guideLabel}>{size}</Text>
                      <Text style={styles.guideBody}>{inches}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.guideTable}>
                  <View style={styles.guideRow}>
                    <Text style={styles.guideLabel}>Size</Text>
                    <Text style={styles.guideLabel}>Standard garment chest (in)</Text>
                  </View>
                  {STANDARD_CHEST_INCHES.map(({ size, garment }) => (
                    <View key={size} style={styles.guideRow}>
                      <Text style={styles.guideLabel}>{size}</Text>
                      <Text style={styles.guideBody}>{garment}</Text>
                    </View>
                  ))}
                </View>
              )}</>)}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* FULL SCREEN IMAGE PREVIEW */}
      <Modal
        visible={zoomVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomVisible(false)}
      >
        <View style={styles.zoomContainer}>
          <StatusBar hidden />

          <TouchableOpacity
            style={styles.closeZoom}
            accessibilityRole="button"
            accessibilityLabel="Close photo"
            onPress={() => setZoomVisible(false)}
          >
            <Text style={styles.closeZoomText}>✕</Text>
          </TouchableOpacity>

          {images[activeImage] ? (
            <PhotoZoom key={images[activeImage]} uri={images[activeImage]} />
          ) : null}

          <Text style={styles.zoomCounterFull}>
            {activeImage + 1} / {images.length}
          </Text>

          {images.length > 1 && (
            <View style={styles.zoomNavigation}>
              <TouchableOpacity
                style={styles.zoomNavButton}
                accessibilityRole="button"
                accessibilityLabel="Previous photo"
                disabled={activeImage === 0}
                onPress={() => selectImage(activeImage - 1)}
              >
                <Text style={styles.zoomNavText}>‹</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.zoomNavButton}
                accessibilityRole="button"
                accessibilityLabel="Next photo"
                disabled={activeImage === images.length - 1}
                onPress={() => selectImage(activeImage + 1)}
              >
                <Text style={styles.zoomNavText}>›</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>

      {/* STICKY ADD TO CART BAR */}
<View style={styles.stickyBar}>
  <Pressable style={[styles.addButton, !hasAvailableSize && styles.unavailableButton]} accessibilityRole="button" disabled={!hasAvailableSize} onPress={handleAddToCart}>
    <Ionicons name="bag-outline" size={18} color="#0B1226" />
    <Text numberOfLines={1} style={styles.addButtonText}>{added ? "✓ ADDED" : "Add to Cart"}</Text>
  </Pressable>

  <Animated.View
    style={[styles.stickyButtonWrapper, animatedButtonStyle]}
  >
    <Pressable
      style={[styles.stickyButton, !hasAvailableSize && styles.unavailableButton]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !hasAvailableSize }}
      disabled={!hasAvailableSize}
      onPress={handleBuyNow}
      onPressIn={() => {
        scale.value = withSpring(0.94);
      }}
      onPressOut={() => {
        scale.value = withSpring(1);
      }}
    >
      <LinearGradient
        colors={added ? ["#16A34A", "#15803D"] : ["#FF8A00", "#FF2E7E"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.stickyButtonInner}
      >
        <Text style={styles.stickyButtonText}>
          {stockState === "checking" ? "CHECKING STOCK" : !hasAvailableSize ? "SOLD OUT" : selectedSize ? "⚡ Buy Now" : "SELECT A SIZE"}
        </Text>
      </LinearGradient>
    </Pressable>
  </Animated.View>
</View>

      <BottomNavigation />
    </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  main: {
    flex: 1,
    backgroundColor: "transparent",
  },

  container: {
    padding: 20,
    paddingBottom: 250, paddingHorizontal: 18, paddingTop: 14, },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
    padding: 20,
  },
  stateCard: { alignItems: "center", gap: 10, backgroundColor: "#FFFFFF", borderRadius: 20, paddingHorizontal: 24, paddingVertical: 32, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14 },
  stateTitle: { color: "#0B1226", fontSize: 17, fontWeight: "900", textAlign: "center" },
  stateText: { color: "#5B6478", fontSize: 14, lineHeight: 20, textAlign: "center" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  topActions: { flexDirection: "row", gap: 10 },
  topIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFCFA", alignItems: "center", justifyContent: "center", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.08, shadowRadius: 10 },
  topLogo: { fontSize: 30, fontWeight: "900", letterSpacing: -1, color: "#0B1226", lineHeight: 34, },
  topLogoA: { color: "#FF2E7E" },
  galleryActions: { position: "absolute", top: 58, right: 14, gap: 10, zIndex: 5 },
  galleryIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FFFCFA", alignItems: "center", justifyContent: "center", elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.1, shadowRadius: 10 },
  categoryLine: { color: "#5B6478", fontSize: 14, fontWeight: "600", marginTop: 5 },
  taxLine: { color: "#5B6478", fontSize: 12, marginTop: 5 },
  offPill: { backgroundColor: "#FFE3EE", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  offPillText: { color: "#FF2E7E", fontSize: 12, fontWeight: "900" },
  trustCard: { backgroundColor: "rgba(255,255,255,0.75)", borderWidth: 1, borderColor: "#FFFFFF", borderRadius: 18, padding: 14, gap: 14, marginTop: 18 },
  trustRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  trustIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  trustCopy: { flex: 1 },
  trustTitle: { color: "#0B1226", fontSize: 14, fontWeight: "800", lineHeight: 18 },
  trustText: { color: "#5B6478", fontSize: 12, lineHeight: 16, marginTop: 2 },
  addButton: { flex: 1, minHeight: 52, borderRadius: 999, borderWidth: 1.5, borderColor: "#0B1226", backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginRight: 10 },
  addButtonText: { color: "#0B1226", fontSize: 13, fontWeight: "900" },
  detailsCard: { backgroundColor: "#FFFCFA", borderRadius: 24, padding: 18, marginTop: 16, elevation: 2, shadowColor: "#0B1226", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 14 },
  followHint: { color: "#5B6478", fontSize: 12, lineHeight: 16, marginTop: 10 },

  placeholder: { height: 14, borderRadius: 6, backgroundColor: "#E4E7EC" },
  gallery: {
    width: "100%",
  },

  gallerySlide: {
    width: IMAGE_WIDTH,
    position: "relative",
  },

  image: {
    width: IMAGE_WIDTH,
    height: 420,
    borderRadius: 26,
    backgroundColor: "#FFF1E6",
  },

  imageLabel: {
    position: "absolute",
    top: 14,
    left: 14,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },

  imageLabelText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 1,
  },

  zoomHint: {
    position: "absolute",
    bottom: 15,
    right: 15,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  zoomHintText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "bold",
    letterSpacing: 1,
  },

  imageCounter: {
    position: "absolute",
    top: 14,
    right: 14,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
  },

  imageCounterText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "bold",
  },

  thumbnailContainer: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
  },

  thumbnailWrapper: {
    width: 65,
    height: 75,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    position: "relative",
  },

  activeThumbnail: {
    borderWidth: 2,
    borderColor: "#FF2E7E",
  },

  thumbnail: {
    width: "100%",
    height: "100%",
  },

  thumbnailLabel: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 3,
  },

  thumbnailLabelText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 8,
    fontWeight: "bold",
  },

  swipeHint: {
    textAlign: "center",
    color: "#9CA3AF",
    fontSize: 11,
    marginTop: 0,
  },

  noImage: {
    width: "100%",
    height: 420,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },

  noImageText: {
    color: "#6B7280",
    fontSize: 14,
  },

  name: {
    fontSize: 27,
    fontWeight: "900",
    letterSpacing: -0.4,
    color: "#0B1226", lineHeight: 32, },

  price: {
    fontSize: 28,
    fontWeight: "900",
    color: "#0B1226",
  },
  productPriceRow: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 10 },
  originalPrice: { fontSize: 15, color: "#737373", textDecorationLine: "line-through" },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0B1226", lineHeight: 22, },

  sizeHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 22, marginBottom: 12, minHeight: 28 },
  sizeGuideButton: { minHeight: 44, justifyContent: "center", paddingLeft: 12, marginVertical: -8 },
  sizeGuideLink: { fontSize: 14, fontWeight: "800", color: "#C81E5B", textDecorationLine: "underline", lineHeight: 18 },
  stockNotice: { fontSize: 13, color: "#6B7280", marginBottom: 10 },
  unavailableButton: { opacity: 0.5 },
  guideOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.48)" },
  guideSheet: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 32, maxHeight: "80%" },
  guideHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  guideTitle: { fontSize: 22, fontWeight: "800", color: "#0B1226" },
  guideClose: { color: "#C81E5B", fontWeight: "800", paddingVertical: 12, paddingLeft: 16 },
  guideBody: { color: "#374151", fontSize: 14, lineHeight: 21, marginBottom: 8 },
  guideTable: { marginTop: 10, borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 12, overflow: "hidden" },
  guideRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 12, paddingTop: 9, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  guideLabel: { color: "#0B1226", fontWeight: "700", paddingBottom: 8 },

  sizeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },

  sizeButton: {
    width: "22%",
    minWidth: 56,
    maxWidth: 68,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: "#E7D9E4",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
  },

  selectedSize: {
    backgroundColor: "#FF2E7E",
    borderColor: "#FF8A00",
    elevation: 3,
    shadowColor: "#FF2E7E",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },

  disabledSize: {
    backgroundColor: "#F6F2F5",
    borderColor: "#EDE4EA",
  },

  sizeText: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#0B1226",
    lineHeight: 16,
    textAlign: "center",
  },

  selectedSizeText: {
    color: "#fff",
  },

  disabledSizeText: {
    color: "#9CA3AF",
  },

  lowStockText: { color: "#92400e", fontWeight: "700" },
  stockText: {
    fontSize: 10,
    marginTop: 2,
    color: "#6B7280",
    lineHeight: 13,
    textAlign: "center",
  },

  selectedText: {
    marginTop: 15,
    fontWeight: "600",
    color: "#0B1226",
  },

  description: {
    fontSize: 14,
    color: "#5B6478",
    marginTop: 18,
    lineHeight: 22,
  },

  buttonWrapper: {
    marginTop: 30,
  },

  button: {
    backgroundColor: "#0B1226",
    padding: 18,
    borderRadius: 12,
    alignItems: "center",
  },

  successButton: {
    backgroundColor: "#16A34A",
  },

  buttonText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 16,
  },

  zoomContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },

  zoomImage: {
    width: "100%",
    height: "78%",
  },

  closeZoom: {
    position: "absolute",
    top: 45,
    right: 20,
    zIndex: 2,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },

  closeZoomText: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "bold",
  },

  zoomCounterFull: {
    color: "#fff",
    fontSize: 14,
    marginTop: 15,
  },

  zoomNavigation: {
    position: "absolute",
    bottom: 45,
    left: 25,
    right: 25,
    flexDirection: "row",
    justifyContent: "space-between",
  },

  zoomNavButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.16)",
    justifyContent: "center",
    alignItems: "center",
  },

  zoomNavText: {
    color: "#fff",
    fontSize: 30,
    lineHeight: 34,
  },

  stickyBar: {
  position: "absolute",
  bottom: 96,
  left: 15,
  right: 15,
  backgroundColor: "#FFFFFF",
  borderRadius: 18,
  padding: 12,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  borderWidth: 1,
  borderColor: "#EEEEEE",
  elevation: 8,
  shadowColor: "#000",
  shadowOpacity: 0.10,
  shadowRadius: 12,
  shadowOffset: {
    width: 0,
    height: 4,
  },
},

stickyPriceContainer: {
  flex: 1,
  paddingLeft: 5,
},

stickyPriceLabel: {
  fontSize: 10,
  color: "#888888",
  fontWeight: "600",
  letterSpacing: 1,
},

stickyPrice: {
  fontSize: 21,
  fontWeight: "900",
  color: "#0B1226",
  marginTop: 3,
},

stickyButtonWrapper: {
  flex: 1.3,
},

stickyButton: {
  borderRadius: 999,
  overflow: "hidden",
},

stickyButtonInner: {
  minHeight: 52,
  paddingHorizontal: 12,
  borderRadius: 999,
  alignItems: "center",
  justifyContent: "center",
},

stickyButtonText: {
  color: "#FFFFFF",
  fontSize: 12,
  fontWeight: "900",
  letterSpacing: 0.5,
},

});

import React, { useContext, useEffect, useRef, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useLocalSearchParams } from "expo-router";

import BottomNavigation from "../../src/components/BottomNavigation";
import { CartContext } from "../../src/context/CartContext";
import { getProductById } from "../../src/services/productService";

import { Product, PRODUCT_SIZES, ProductSize } from "../../src/types/Product";

const SCREEN_WIDTH = Dimensions.get("window").width;
const IMAGE_WIDTH = SCREEN_WIDTH - 40;

type ProductWithImages = Product & {
  images?: string[];
};

export default function ProductDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addToCart } = useContext(CartContext);

  const [product, setProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);

  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [added, setAdded] = useState(false);
  const [zoomVisible, setZoomVisible] = useState(false);

  const galleryRef = useRef<ScrollView>(null);
  const resetAddedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scale = useSharedValue(1);

  const animatedButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        if (!id) return;

        const data = await getProductById(id);
        setProduct(data);
      } catch (error) {
        console.log("Product fetch error:", error);
        Alert.alert("Error", "Unable to load product");
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  useEffect(() => {
    return () => {
      if (resetAddedTimer.current) {
        clearTimeout(resetAddedTimer.current);
      }
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#111827" />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.center}>
        <Text>Product Not Found</Text>
      </View>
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

  const availableStock = (size: ProductSize) =>
    Number(product.stockBySize?.[size] ?? 0);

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

  const handleAddToCart = () => {
    if (!selectedSize) {
      Alert.alert("Select Size", "Please select your size first");
      return;
    }

    const stock = availableStock(selectedSize);

    if (stock <= 0) {
      Alert.alert("Out of Stock", "This size is currently unavailable");
      return;
    }

    try {
      addToCart({
        id: product.id,
        name: product.name,
        price: Number(product.price),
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
    } catch (error) {
      console.log("Add to cart error:", error);
      Alert.alert("Error", "Unable to add product to cart");
    }
  };

  return (
    <View style={styles.main}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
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
                    style={styles.gallerySlide}
                    onPress={() => {
                      setActiveImage(index);
                      setZoomVisible(true);
                    }}
                  >
                    <Image
                      source={{ uri: image }}
                      style={styles.image}
                      resizeMode="cover"
                    />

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
        <Text style={styles.name}>{product.name}</Text>

        <Text style={styles.price}>₹{product.price}</Text>

        <Text style={styles.sectionTitle}>Select Size</Text>

        <View style={styles.sizeContainer}>
          {PRODUCT_SIZES.map((size) => {
            const stock = availableStock(size);
            const isSelected = selectedSize === size;
            const isOutOfStock = stock <= 0;

            return (
              <TouchableOpacity
                key={size}
                disabled={isOutOfStock}
                style={[
                  styles.sizeButton,
                  isSelected && styles.selectedSize,
                  isOutOfStock && styles.disabledSize,
                ]}
                onPress={() => setSelectedSize(size)}
              >
                <Text
                  style={[
                    styles.sizeText,
                    isSelected && styles.selectedSizeText,
                    isOutOfStock && styles.disabledSizeText,
                  ]}
                >
                  {size}
                </Text>

                <Text
                  style={[
                    styles.stockText,
                    isSelected && styles.selectedSizeText,
                    isOutOfStock && styles.disabledSizeText,
                  ]}
                >
                  {isOutOfStock ? "Sold Out" : `${stock} left`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {selectedSize && (
          <Text style={styles.selectedText}>Selected Size: {selectedSize}</Text>
        )}

        {product.description ? (
          <Text style={styles.description}>{product.description}</Text>
        ) : null}

        {/* ANIMATED ADD TO CART BUTTON */}
        {/* <Animated.View style={[styles.buttonWrapper, animatedButtonStyle]}>
          <Pressable
            style={[styles.button, added && styles.successButton]}
            onPress={handleAddToCart}
            onPressIn={() => {
              scale.value = withSpring(0.94);
            }}
            onPressOut={() => {
              scale.value = withSpring(1);
            }}
          >
            <Text style={styles.buttonText}>
              {added ? "✓  ADDED TO CART" : "＋  ADD TO CART"}
            </Text>
          </Pressable>
        </Animated.View>  */}
      </ScrollView>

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
            onPress={() => setZoomVisible(false)}
          >
            <Text style={styles.closeZoomText}>✕</Text>
          </TouchableOpacity>

          {images[activeImage] ? (
            <Image
              source={{ uri: images[activeImage] }}
              style={styles.zoomImage}
              resizeMode="contain"
            />
          ) : null}

          <Text style={styles.zoomCounterFull}>
            {activeImage + 1} / {images.length}
          </Text>

          {images.length > 1 && (
            <View style={styles.zoomNavigation}>
              <TouchableOpacity
                style={styles.zoomNavButton}
                disabled={activeImage === 0}
                onPress={() => selectImage(activeImage - 1)}
              >
                <Text style={styles.zoomNavText}>‹</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.zoomNavButton}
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
  <View style={styles.stickyPriceContainer}>
    <Text style={styles.stickyPriceLabel}>TOTAL PRICE</Text>
    <Text style={styles.stickyPrice}>
      ₹{product.price}
    </Text>
  </View>

  <Animated.View
    style={[styles.stickyButtonWrapper, animatedButtonStyle]}
  >
    <Pressable
      style={[
        styles.stickyButton,
        added && styles.successButton,
      ]}
      onPress={handleAddToCart}
      onPressIn={() => {
        scale.value = withSpring(0.94);
      }}
      onPressOut={() => {
        scale.value = withSpring(1);
      }}
    >
      <Text style={styles.stickyButtonText}>
        {added ? "✓ ADDED" : "ADD TO CART  →"}
      </Text>
    </Pressable>
  </Animated.View>
</View>

<BottomNavigation />

      <BottomNavigation />
    </View>
  );
}

const styles = StyleSheet.create({
  main: {
    flex: 1,
    backgroundColor: "#fff",
  },

  container: {
    padding: 20,
    paddingBottom: 190,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },

  gallery: {
    width: "100%",
  },

  gallerySlide: {
    width: IMAGE_WIDTH,
    position: "relative",
  },

  image: {
    width: IMAGE_WIDTH,
    height: 400,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
  },

  imageLabel: {
    position: "absolute",
    top: 15,
    left: 15,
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
    top: 15,
    right: 15,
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
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    position: "relative",
  },

  activeThumbnail: {
    borderWidth: 2,
    borderColor: "#111827",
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
    height: 400,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },

  noImageText: {
    color: "#6B7280",
    fontSize: 14,
  },

  name: {
    fontSize: 24,
    fontWeight: "bold",
    marginTop: 20,
    color: "#111827",
  },

  price: {
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 10,
    color: "#111827",
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 25,
    marginBottom: 12,
    color: "#111827",
  },

  sizeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  sizeButton: {
    width: "30%",
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    alignItems: "center",
  },

  selectedSize: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },

  disabledSize: {
    backgroundColor: "#F3F4F6",
    borderColor: "#E5E7EB",
  },

  sizeText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
  },

  selectedSizeText: {
    color: "#fff",
  },

  disabledSizeText: {
    color: "#9CA3AF",
  },

  stockText: {
    fontSize: 11,
    marginTop: 4,
    color: "#6B7280",
  },

  selectedText: {
    marginTop: 15,
    fontWeight: "600",
    color: "#111827",
  },

  description: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 20,
    lineHeight: 22,
  },

  buttonWrapper: {
    marginTop: 30,
  },

  button: {
    backgroundColor: "#111827",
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
    padding: 12,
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
    width: 45,
    height: 45,
    borderRadius: 25,
    backgroundColor: "#252525",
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
  bottom: 82,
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
  color: "#111827",
  marginTop: 3,
},

stickyButtonWrapper: {
  flex: 1.3,
},

stickyButton: {
  backgroundColor: "#111827",
  paddingVertical: 16,
  paddingHorizontal: 12,
  borderRadius: 12,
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

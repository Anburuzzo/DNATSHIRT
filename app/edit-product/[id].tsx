import { TextInput, KeyboardFrame, FormScroll } from "../../src/components/KeyboardForm";
import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";

import {
  getProductById,
  updateProduct,
} from "../../src/services/productService";

import { ALL_PRODUCT_SIZES, isShoeCategory, sizesForCategory, ProductSize } from "../../src/types/Product";
import { normalizeCategory } from "../../src/utils/categories";
import { logger } from "../../src/utils/logger";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import GradientBackground from "../../src/components/GradientBackground";

const MAX_IMAGES = 5;
import { showPremiumAlert } from "../../src/components/PremiumDialog";

const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/ues5tn61/image/upload";

const UPLOAD_PRESET = "dnatshirt_upload";

export default function EditProduct() {
  const { id } = useLocalSearchParams();

  const productId = Array.isArray(id) ? id[0] : id;

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [colour,setColour]=useState("");
  const [name, setName] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  // Multiple product images
  const [images, setImages] = useState<string[]>([]);

  const [chest,setChest]=useState<Record<string,string>>({});
 const [stockBySize, setStockBySize] = useState<Record<string, string>>(
    Object.fromEntries(ALL_PRODUCT_SIZES.map((s) => [s, "0"])),
  );

  const [legacyStock, setLegacyStock] = useState(0);

  useEffect(() => {
    loadProduct();
  }, [productId]);

  const loadProduct = async () => {
    try {
      if (!productId) {
        showPremiumAlert("Error", "Product ID missing");
        return;
      }

      setLoading(true);

      const product = await getProductById(productId);

      if (!product) {
        showPremiumAlert("Error", "Product not found");
        router.back();
        return;
      }

      const parts=(product.name||"").split(" · ");
      setColour(parts.length>1 ? parts.pop()! : "");
      setName(parts.join(" · "));
      setOriginalPrice(String(product.originalPrice ?? product.price ?? ""));
      setPrice(String(product.price ?? ""));
      setCategory(product.category || "");
      setChest(Object.fromEntries(Object.entries(product.chestBySizeInches||{}).map(([k,v])=>[k,String(v)])));setDescription(product.description || "");

      // Load multiple images; old products use image field
      const existingImages =
        product.images?.filter(
          (url) => typeof url === "string" && url.length > 0,
        ) || [];

      setImages(
        existingImages.length > 0
          ? existingImages
          : product.image
            ? [product.image]
            : [],
      );

      const existingSizes = product.stockBySize;

      if (existingSizes) {
        setStockBySize(
          Object.fromEntries(
            ALL_PRODUCT_SIZES.map((s) => [s, String(existingSizes[s] ?? 0)]),
          ),
        );
      } else {
        setLegacyStock(Number(product.stock || 0));
      }
    } catch (error) {
      logger.error("Load Product Error:", error);
      showPremiumAlert("Error", "Unable to load product");
    } finally {
      setLoading(false);
    }
  };

  const updateSizeStock = (size: ProductSize, value: string) => {
    if (!/^\d*$/.test(value)) return;

    setStockBySize((previous) => ({
      ...previous,
      [size]: value,
    }));
  };

  // Upload one image to Cloudinary
  const uploadToCloudinary = async (uri: string) => {
    const data = new FormData();

    data.append("file", {
      uri,
      type: "image/jpeg",
      name: `product-${Date.now()}.jpg`,
    } as any);

    data.append("upload_preset", UPLOAD_PRESET);

    const response = await fetch(CLOUDINARY_URL, {
      method: "POST",
      body: data,
    });

    const uploaded = await response.json();

    if (!response.ok || !uploaded.secure_url) {
      throw new Error(uploaded.error?.message || "Image upload failed");
    }

    return uploaded.secure_url as string;
  };

  // Add more images
  const pickImages = async () => {
    try {
      const remainingSlots = MAX_IMAGES - images.length;

      if (remainingSlots <= 0) {
        showPremiumAlert("Image Limit", `Maximum ${MAX_IMAGES} images allowed.`);
        return;
      }

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        showPremiumAlert(
          "Permission Required",
          "Please allow photo library access.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        orderedSelection: true,
        quality: 0.8,
      });

      if (result.canceled || !result.assets.length) return;

      setUploading(true);

      const uploadedUrls: string[] = [];

      for (const asset of result.assets) {
        const url = await uploadToCloudinary(asset.uri);
        uploadedUrls.push(url);
      }

      setImages((previous) => [...previous, ...uploadedUrls]);

      showPremiumAlert("Success", `${uploadedUrls.length} image(s) uploaded.`);
    } catch (error) {
      logger.error("Image Upload Error:", error);
      showPremiumAlert("Upload Failed", "Please try again.");
    } finally {
      setUploading(false);
    }
  };

  // Remove an image
  const removeImage = (index: number) => {
    if (images.length === 1) {
      showPremiumAlert(
        "Main Image Required",
        "At least one product image is required.",
      );
      return;
    }

    setImages((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index),
    );
  };

  const totalStock = sizesForCategory(category).reduce(
    (total, size) => total + Number(stockBySize[size] || 0),
    0,
  );

  const handleUpdate = async () => {
    if (
      !name.trim() || colour.includes("·") ||
      !originalPrice.trim() ||
      !price.trim() ||
      !category.trim() ||
      images.length === 0
    ) {
      showPremiumAlert("Error", "Please fill all required fields and add an image.");
      return;
    }

    const originalPriceValue = Number(originalPrice);
    const priceValue = Number(price);

    if (!Number.isFinite(originalPriceValue) || originalPriceValue <= 0 || !Number.isFinite(priceValue) || priceValue <= 0) {
      showPremiumAlert("Invalid Price", "Enter valid actual and offer prices.");
      return;
    }

    if (priceValue > originalPriceValue) {
      showPremiumAlert("Invalid Offer", "Offer price must be less than or equal to the actual price.");
      return;
    }

    const formattedStock = Object.fromEntries(sizesForCategory(category).map((s) => [s, Number(stockBySize[s] || 0)]));

    const newTotalStock = Object.values(formattedStock).reduce(
      (total, quantity) => total + quantity,
      0,
    );

    try {
      setUpdating(true);

      const liveStatus = await updateProduct(productId!, {
        name: colour.trim() ? name.trim()+" · "+colour.trim() : name.trim(),
        originalPrice: originalPriceValue,
        price: priceValue,
        category: normalizeCategory(category) || category.trim(),
        description: description.trim(),

        // First image remains the main image
        image: images[0],

        // Save all images
        images: images,

        chestBySizeInches:Object.fromEntries(Object.entries(chest).filter(([,v])=>Number(v)>0).map(([k,v])=>[k,Number(v)])),stockBySize: formattedStock,
        stock: newTotalStock,

        status: newTotalStock > 0 ? "Active" : "Out of Stock",
      });

      showPremiumAlert("Success", liveStatus === "Pending" ? "Submitted for staff review." : "Product updated and live in the store.", [
        {
          text: "OK",
          onPress: () => router.replace("/admin/manage-products"),
        },
      ]);
    } catch (error) {
      logger.error("Update Product Error:", error);
      showPremiumAlert("Error", "Failed to update product.");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF3D8A" />
          <Text style={styles.loadingText}>Loading product…</Text>
        </View>
      </GradientBackground>
    );
  }

  return (
    <GradientBackground>
    <SafeAreaView style={styles.container}>
      <KeyboardFrame>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backBtn}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color="#0B1226" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.title}>Edit product</Text>
          <Text numberOfLines={1} style={styles.subtitle}>Submitting hides this listing until staff approve it again.</Text>
        </View>
      </View>
      <FormScroll
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* MULTIPLE IMAGE PREVIEW */}
        <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text numberOfLines={1} style={styles.sectionTitle}>Product images</Text>
          <Text style={styles.sectionMeta}>{images.length}/{MAX_IMAGES}</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.imageList}
        >
          {images.map((image, index) => (
            <View key={`${image}-${index}`} style={styles.imageCard}>
              <Image source={{ uri: image }} style={styles.image} />

              <Text style={styles.imageLabel}>
                {index === 0
                  ? "Main / front"
                  : index === 1
                    ? "BACK"
                    : `View ${index + 1}`}
              </Text>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={"Remove image " + (index + 1)}
                style={styles.removeButton}
                onPress={() => removeImage(index)}
                disabled={uploading || updating}
              >
                <Text style={styles.removeText}>×</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add product images"
          style={styles.uploadButton}
          onPress={pickImages}
          disabled={uploading || updating || images.length >= MAX_IMAGES}
        >
          <Ionicons name="images-outline" size={20} color="#B23A6B" />
          <Text style={styles.uploadText}>
            {uploading ? "Uploading images…" : "Add product images"}
          </Text>
        </TouchableOpacity>
        </View>

        <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text numberOfLines={1} style={styles.sectionTitle}>Product details</Text>
        </View>
        <Text style={styles.fieldLabel}>Product name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Product Name"
          accessibilityLabel="Product name"
          placeholderTextColor="#8A8F9C"
          style={styles.input}
        />

<Text style={styles.fieldLabel}>Colour (optional)</Text>
<TextInput style={styles.input} accessibilityLabel="Colour" maxLength={24} placeholder="Black" value={colour} onChangeText={v=>setColour(v.replace(/·/g,""))}/>
<Text style={styles.hint}>Use the same product name and category for each colour. Submit separate photos and stock per colour.</Text>
        <View style={styles.priceRow}>
          <View style={styles.priceField}>
            <Text style={styles.fieldLabel}>Actual price</Text>
            <TextInput
              accessibilityLabel="Actual price"
              value={originalPrice}
              onChangeText={setOriginalPrice}
              placeholder="₹ 0"
              placeholderTextColor="#8A8F9C"
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
          <View style={styles.priceField}>
            <Text style={styles.fieldLabel}>Offer price</Text>
            <TextInput
              accessibilityLabel="Offer price"
              value={price}
              onChangeText={setPrice}
              placeholder="₹ 0"
              placeholderTextColor="#8A8F9C"
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.fieldLabel}>Category</Text>
        <TextInput
          value={category}
          onChangeText={setCategory}
          placeholder="Category (type a new one, e.g. Shoes)"
          accessibilityLabel="Category"
          placeholderTextColor="#8A8F9C"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Description</Text>
        <TextInput
          placeholder="Product Description"
          accessibilityLabel="Description"
          placeholderTextColor="#8A8F9C"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          style={[styles.input, styles.description]}
        />

        </View>

        <View style={[styles.card, styles.stockContainer]}>
          <View style={styles.sectionHeader}>
            <Text numberOfLines={1} style={styles.sectionTitle}>Size-wise stock</Text>
            <Text style={styles.sectionMeta}>{totalStock} units</Text>
          </View>

          {legacyStock > 0 && (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>
                This is an older product with {legacyStock} units of unassigned
                stock. Enter the actual quantity for each size below before
                updating.
              </Text>
            </View>
          )}

          {sizesForCategory(category).map((size) => (
            <View key={size} style={styles.stockRow}>
              <Text style={styles.sizeLabel}>{size}</Text>

              <TextInput
                accessibilityLabel={"Stock for " + size}
                placeholderTextColor="#8A8F9C"
                value={stockBySize[size]}
                onChangeText={(value) => updateSizeStock(size, value)}
                placeholder="Quantity"
                keyboardType="number-pad"
                style={styles.stockInput}/>{!isShoeCategory(category) && <TextInput accessibilityLabel={"Chest in inches for "+size} placeholder="Chest in" placeholderTextColor="#737780" keyboardType="decimal-pad" style={styles.chestInput} value={chest[size]||""} onChangeText={v=>{if(/^\d{0,3}(\.\d{0,2})?$/.test(v))setChest({...chest,[size]:v})}}/>}
            </View>
          ))}

          <View style={styles.stockSummary}>
            <Text style={styles.stockSummaryLabel}>Total inventory</Text>
            <Text style={styles.totalStock}>{totalStock} units</Text>
          </View>
        </View>
      </FormScroll>

      <View style={styles.footer}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Submit product for review"
          style={(updating || uploading) && styles.disabledButton}
          disabled={updating || uploading}
          onPress={handleUpdate}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={["#FF8A3D", "#FF3D8A"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.updateButton}
          >
            <Text style={styles.updateText}>{updating ? "Saving changes…" : "Submit for review"}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </KeyboardFrame>
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  hint: { color: "#606571", marginBottom: 12, lineHeight: 19 },
  chestInput: {
    width: 92,
    borderWidth: 1,
    borderColor: "#E8DCE6",
    backgroundColor: "#FFFBFD",
    borderRadius: 12,
    padding: 7,
    minHeight: 50,
    textAlign: "center",
    color: "#0B1226",
  },

  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 20,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 12,
    color: "#5B5566",
    fontWeight: "600",
  },

  eyebrow: { color: "#737373", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, lineHeight: 14, },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0B1226", lineHeight: 27, },
  subtitle: { color: "#5B5566", fontSize: 13, marginTop: 2, lineHeight: 18},
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 13 },
  sectionTitle: { color: "#0B1226", fontSize: 17, fontWeight: "800" },
  sectionMeta: { color: "#8A2A52", backgroundColor: "#FFE4F0", fontSize: 12, fontWeight: "800", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },

  imageList: {
    marginBottom: 5,
  },

  imageCard: {
    width: 148,
    marginRight: 12,
  },

  image: {
    width: 148,
    height: 184,
    borderRadius: 16,
    backgroundColor: "#F3E9EF",
  },

  imageLabel: {
    textAlign: "center",
    marginTop: 7,
    fontSize: 12,
    fontWeight: "700",
    color: "#606571",
  },

  removeButton: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,61,138,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },

  removeText: {
    color: "#fff",
    fontSize: 22,
    lineHeight: 25,
    fontWeight: "bold",
  },

  input: {
    backgroundColor: "#FFFBFD",
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E8DCE6",
    fontSize: 15,
    color: "#0B1226",
    fontWeight: "600",
  },
  fieldLabel: { color: "#0B1226", fontSize: 14, fontWeight: "700", marginBottom: 8 },
  priceRow: { flexDirection: "row", gap: 12 },
  priceField: { flex: 1 },

  description: {
    height: 112,
    textAlignVertical: "top",
  },

  stockContainer: {
    marginBottom: 18,
  },

  stockTitle: {
    fontSize: 19,
    fontWeight: "700",
    marginBottom: 15,
    color: "#111111",
  },

  notice: {
    backgroundColor: "#FFF1D6",
    padding: 12,
    borderRadius: 14,
    marginBottom: 15,
  },

  noticeText: {
    color: "#92400E",
    lineHeight: 20,
  },

  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },

  sizeLabel: {
    width: 48,
    fontSize: 13,
    fontWeight: "800",
    color: "#0B1226",
  },

  stockInput: {
    flex: 1,
    backgroundColor: "#FFFBFD",
    borderWidth: 1,
    borderColor: "#E8DCE6",
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 50,
    fontSize: 15,
    color: "#0B1226",
  },

  totalStock: {
    fontSize: 12,
    fontWeight: "800",
    color: "#0B1226",
  },

  uploadButton: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#FFF1F7",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#FFB9D6",
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    marginTop: 12,
  },

  uploadText: {
    color: "#B23A6B",
    textAlign: "center",
    fontWeight: "800",
    fontSize: 14,
  },

  footer: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 22, backgroundColor: "rgba(255,255,255,0.88)" },
  updateButton: {
    minHeight: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  disabledButton: {
    opacity: 0.6,
  },

  updateText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "800",
    fontSize: 16,
  },
  stockSummary: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderColor: "#F3E2EC", paddingTop: 15, marginTop: 5 },
  stockSummaryLabel: { color: "#0B1226", fontSize: 14, fontWeight: "800" },
});


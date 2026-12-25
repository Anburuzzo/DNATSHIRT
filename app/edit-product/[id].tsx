import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";

import {
  getProductById,
  updateProduct,
} from "../../src/services/productService";

import { PRODUCT_SIZES, ProductSize } from "../../src/types/Product";
import { logger } from "../../src/utils/logger";

const MAX_IMAGES = 5;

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
 const [stockBySize, setStockBySize] = useState<Record<ProductSize, string>>({
    XS: "0",
    S: "0",
    M: "0",
    L: "0",
    XL: "0",
    XXL: "0",
    XXXL: "0",
  });

  const [legacyStock, setLegacyStock] = useState(0);

  useEffect(() => {
    loadProduct();
  }, [productId]);

  const loadProduct = async () => {
    try {
      if (!productId) {
        Alert.alert("Error", "Product ID missing");
        return;
      }

      setLoading(true);

      const product = await getProductById(productId);

      if (!product) {
        Alert.alert("Error", "Product not found");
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
        setStockBySize({
          XS: String(existingSizes.XS ?? 0),
          S: String(existingSizes.S ?? 0),
          M: String(existingSizes.M ?? 0),
          L: String(existingSizes.L ?? 0),
          XL: String(existingSizes.XL ?? 0),
          XXL: String(existingSizes.XXL ?? 0),
          XXXL: String(existingSizes.XXXL ?? 0),
        });
      } else {
        setLegacyStock(Number(product.stock || 0));
      }
    } catch (error) {
      logger.error("Load Product Error:", error);
      Alert.alert("Error", "Unable to load product");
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
        Alert.alert("Image Limit", `Maximum ${MAX_IMAGES} images allowed.`);
        return;
      }

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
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

      Alert.alert("Success", `${uploadedUrls.length} image(s) uploaded.`);
    } catch (error) {
      logger.error("Image Upload Error:", error);
      Alert.alert("Upload Failed", "Please try again.");
    } finally {
      setUploading(false);
    }
  };

  // Remove an image
  const removeImage = (index: number) => {
    if (images.length === 1) {
      Alert.alert(
        "Main Image Required",
        "At least one product image is required.",
      );
      return;
    }

    setImages((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index),
    );
  };

  const totalStock = PRODUCT_SIZES.reduce(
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
      Alert.alert("Error", "Please fill all required fields and add an image.");
      return;
    }

    const originalPriceValue = Number(originalPrice);
    const priceValue = Number(price);

    if (!Number.isFinite(originalPriceValue) || originalPriceValue <= 0 || !Number.isFinite(priceValue) || priceValue <= 0) {
      Alert.alert("Invalid Price", "Enter valid actual and offer prices.");
      return;
    }

    if (priceValue > originalPriceValue) {
      Alert.alert("Invalid Offer", "Offer price must be less than or equal to the actual price.");
      return;
    }

    const formattedStock = {
      XS: Number(stockBySize.XS || 0),
      S: Number(stockBySize.S || 0),
      M: Number(stockBySize.M || 0),
      L: Number(stockBySize.L || 0),
      XL: Number(stockBySize.XL || 0),
      XXL: Number(stockBySize.XXL || 0),
      XXXL: Number(stockBySize.XXXL || 0),
    };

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
        category: category.trim(),
        description: description.trim(),

        // First image remains the main image
        image: images[0],

        // Save all images
        images: images,

        chestBySizeInches:Object.fromEntries(Object.entries(chest).filter(([,v])=>Number(v)>0).map(([k,v])=>[k,Number(v)])),stockBySize: formattedStock,
        stock: newTotalStock,

        status: newTotalStock > 0 ? "Active" : "Out of Stock",
      });

      Alert.alert("Success", liveStatus === "Pending" ? "Submitted for staff review." : "Product updated and live in the store.", [
        {
          text: "OK",
          onPress: () => router.replace("/admin/manage-products"),
        },
      ]);
    } catch (error) {
      logger.error("Update Product Error:", error);
      Alert.alert("Error", "Failed to update product.");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading product...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.eyebrow}>DNATSHIRT · STORE</Text>
        <Text style={styles.title}>Edit product</Text>
        <Text style={styles.subtitle}>Submitting hides this listing until staff approve it again.</Text>

        {/* MULTIPLE IMAGE PREVIEW */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Product images</Text>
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
                  ? "MAIN / FRONT"
                  : index === 1
                    ? "BACK"
                    : `VIEW ${index + 1}`}
              </Text>

              <TouchableOpacity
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
          style={styles.uploadButton}
          onPress={pickImages}
          disabled={uploading || updating || images.length >= MAX_IMAGES}
        >
          <Text style={styles.uploadText}>
            {uploading ? "UPLOADING IMAGES…" : "+  ADD PRODUCT IMAGES"}
          </Text>
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Product details</Text>
        </View>
        <Text style={styles.fieldLabel}>PRODUCT NAME</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Product Name"
          style={styles.input}
        />

<Text style={styles.fieldLabel}>Colour (optional)</Text>
<TextInput style={styles.input} accessibilityLabel="Colour" maxLength={24} placeholder="Black" value={colour} onChangeText={v=>setColour(v.replace(/·/g,""))}/>
<Text style={{color:"#626262",marginBottom:12}}>Use the same product name and category for each colour. Submit separate photos and stock per colour.</Text>
        <View style={styles.priceRow}>
          <View style={styles.priceField}>
            <Text style={styles.fieldLabel}>ACTUAL PRICE</Text>
            <TextInput
              value={originalPrice}
              onChangeText={setOriginalPrice}
              placeholder="₹ 0"
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
          <View style={styles.priceField}>
            <Text style={styles.fieldLabel}>OFFER PRICE</Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              placeholder="₹ 0"
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.fieldLabel}>CATEGORY</Text>
        <TextInput
          value={category}
          onChangeText={setCategory}
          placeholder="Category"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>DESCRIPTION</Text>
        <TextInput
          placeholder="Product Description"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          style={[styles.input, styles.description]}
        />

        <View style={styles.stockContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Size-wise stock</Text>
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

          {PRODUCT_SIZES.map((size) => (
            <View key={size} style={styles.stockRow}>
              <Text style={styles.sizeLabel}>{size}</Text>

              <TextInput
                value={stockBySize[size]}
                onChangeText={(value) => updateSizeStock(size, value)}
                placeholder="Quantity"
                keyboardType="number-pad"
                style={styles.stockInput}/><TextInput accessibilityLabel={"Chest in inches for "+size} placeholder="Chest in" placeholderTextColor="#737780" keyboardType="decimal-pad" style={{borderWidth:1,borderColor:"#ddd",borderRadius:8,padding:7,minHeight:44,textAlign:"center",color:"#111"}} value={chest[size]||""} onChangeText={v=>{if(/^\d{0,3}(\.\d{0,2})?$/.test(v))setChest({...chest,[size]:v})}}/>
            </View>
          ))}

          <View style={styles.stockSummary}>
            <Text style={styles.stockSummaryLabel}>TOTAL INVENTORY</Text>
            <Text style={styles.totalStock}>{totalStock} UNITS</Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.updateButton, (updating || uploading) && styles.disabledButton]}
          disabled={updating || uploading}
          onPress={handleUpdate}
          activeOpacity={0.85}
        >
          <Text style={styles.updateText}>{updating ? "SAVING CHANGES…" : "SUBMIT FOR REVIEW"}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 130,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 12,
    color: "#737373",
  },

  eyebrow: { color: "#737373", fontSize: 10, fontWeight: "800", letterSpacing: 1.8 },
  title: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -1.2,
    marginTop: 7,
    color: "#111111",
  },
  subtitle: { color: "#737373", fontSize: 14, marginTop: 5, marginBottom: 25 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8, marginBottom: 13 },
  sectionTitle: { color: "#111111", fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  sectionMeta: { color: "#737373", fontSize: 12, fontWeight: "700" },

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
    borderRadius: 5,
    backgroundColor: "#F5F5F5",
  },

  imageLabel: {
    textAlign: "center",
    marginTop: 7,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#737373",
  },

  removeButton: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 25,
    height: 25,
    borderRadius: 20,
    backgroundColor: "#EF4444",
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
    backgroundColor: "#FFFFFF",
    borderRadius: 4,
    paddingHorizontal: 14,
    height: 54,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: "#D6D6D6",
    fontSize: 15,
    color: "#111111",
    fontWeight: "600",
  },
  fieldLabel: { color: "#555555", fontSize: 10, fontWeight: "800", letterSpacing: 1.1, marginBottom: 8 },
  priceRow: { flexDirection: "row", gap: 12 },
  priceField: { flex: 1 },

  description: {
    height: 112,
    textAlignVertical: "top",
  },

  stockContainer: {
    marginTop: 6,
    marginBottom: 18,
  },

  stockTitle: {
    fontSize: 19,
    fontWeight: "700",
    marginBottom: 15,
    color: "#111111",
  },

  notice: {
    backgroundColor: "#FEF3C7",
    padding: 12,
    borderRadius: 4,
    marginBottom: 15,
  },

  noticeText: {
    color: "#92400E",
    lineHeight: 20,
  },

  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },

  sizeLabel: {
    width: 54,
    fontSize: 13,
    fontWeight: "800",
    color: "#111111",
  },

  stockInput: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D6D6D6",
    borderRadius: 4,
    paddingHorizontal: 14,
    height: 50,
    fontSize: 15,
    color: "#111111",
  },

  totalStock: {
    fontSize: 12,
    fontWeight: "800",
    color: "#111111",
  },

  uploadButton: {
    backgroundColor: "#111111",
    height: 50,
    justifyContent: "center",
    borderRadius: 4,
    marginBottom: 28,
  },

  uploadText: {
    color: "#FFFFFF",
    textAlign: "center",
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 1,
  },

  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 22, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#EEEEEE" },
  updateButton: {
    backgroundColor: "#111111",
    height: 56,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },

  disabledButton: {
    opacity: 0.6,
  },

  updateText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 1.1,
  },
  stockSummary: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderColor: "#E5E5E5", paddingTop: 15, marginTop: 5 },
  stockSummaryLabel: { color: "#737373", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
});


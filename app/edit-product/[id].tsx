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

const MAX_IMAGES = 5;

const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/ues5tn61/image/upload";

const UPLOAD_PRESET = "dnatshirt_upload";

export default function EditProduct() {
  const { id } = useLocalSearchParams();

  const productId = Array.isArray(id) ? id[0] : id;

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  // Multiple product images
  const [images, setImages] = useState<string[]>([]);

  const [stockBySize, setStockBySize] = useState<Record<ProductSize, string>>({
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

      setName(product.name || "");
      setPrice(String(product.price ?? ""));
      setCategory(product.category || "");
      setDescription(product.description || "");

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
      console.log("Load Product Error:", error);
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
      console.log("Image Upload Error:", error);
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
      !name.trim() ||
      !price.trim() ||
      !category.trim() ||
      images.length === 0
    ) {
      Alert.alert("Error", "Please fill all required fields and add an image.");
      return;
    }

    const priceValue = Number(price);

    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      Alert.alert("Invalid Price", "Enter a valid product price.");
      return;
    }

    const formattedStock = {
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

      await updateProduct(productId!, {
        name: name.trim(),
        price: priceValue,
        category: category.trim(),
        description: description.trim(),

        // First image remains the main image
        image: images[0],

        // Save all images
        images: images,

        stockBySize: formattedStock,
        stock: newTotalStock,

        status: newTotalStock > 0 ? "Active" : "Out of Stock",
      });

      Alert.alert("Success", "Product Updated Successfully 🎉", [
        {
          text: "OK",
          onPress: () => router.replace("/admin/manage-products"),
        },
      ]);
    } catch (error) {
      console.log("Update Product Error:", error);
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
        <Text style={styles.title}>Edit Product 👕</Text>

        {/* MULTIPLE IMAGE PREVIEW */}
        <Text style={styles.stockTitle}>
          Product Images ({images.length}/{MAX_IMAGES})
        </Text>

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
            {uploading ? "Uploading..." : "📷 Add Front / Back / Side Images"}
          </Text>
        </TouchableOpacity>

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Product Name"
          style={styles.input}
        />

        <TextInput
          value={price}
          onChangeText={setPrice}
          placeholder="Price"
          keyboardType="numeric"
          style={styles.input}
        />

        <TextInput
          value={category}
          onChangeText={setCategory}
          placeholder="Category"
          style={styles.input}
        />

        <TextInput
          placeholder="Product Description"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          style={[styles.input, styles.description]}
        />

        <View style={styles.stockContainer}>
          <Text style={styles.stockTitle}>📦 Size-wise Stock</Text>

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
                style={styles.stockInput}
              />
            </View>
          ))}

          <Text style={styles.totalStock}>Total Stock: {totalStock}</Text>
        </View>
      </ScrollView>

      <TouchableOpacity
        style={[
          styles.updateButton,
          (updating || uploading) && styles.disabledButton,
        ]}
        disabled={updating || uploading}
        onPress={handleUpdate}
      >
        <Text style={styles.updateText}>
          {updating ? "⏳ Updating..." : "💾 Update Product"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
    padding: 20,
  },

  content: {
    paddingBottom: 110,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 12,
    color: "#6B7280",
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#111827",
  },

  imageList: {
    marginBottom: 15,
  },

  imageCard: {
    width: 145,
    marginRight: 12,
  },

  image: {
    width: 145,
    height: 180,
    borderRadius: 14,
    backgroundColor: "#E5E7EB",
  },

  imageLabel: {
    textAlign: "center",
    marginTop: 7,
    fontSize: 11,
    fontWeight: "bold",
    color: "#111827",
  },

  removeButton: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 28,
    height: 28,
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
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    fontSize: 16,
  },

  description: {
    height: 100,
    textAlignVertical: "top",
  },

  stockContainer: {
    marginBottom: 20,
  },

  stockTitle: {
    fontSize: 19,
    fontWeight: "700",
    marginBottom: 15,
    color: "#111827",
  },

  notice: {
    backgroundColor: "#FEF3C7",
    padding: 12,
    borderRadius: 10,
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
    width: 65,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },

  stockInput: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
  },

  totalStock: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
    marginTop: 10,
  },

  uploadButton: {
    backgroundColor: "#111827",
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
  },

  uploadText: {
    color: "#FFFFFF",
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 15,
  },

  updateButton: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 20,
    backgroundColor: "#111827",
    padding: 18,
    borderRadius: 18,
    alignItems: "center",
    elevation: 10,
  },

  disabledButton: {
    opacity: 0.6,
  },

  updateText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 17,
  },
});

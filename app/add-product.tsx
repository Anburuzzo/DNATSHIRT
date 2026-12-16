import React, { useState } from "react";

import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import * as ImagePicker from "expo-image-picker";

import { router } from "expo-router";
import { addProduct } from "../src/services/productService";
import { PRODUCT_SIZES, ProductSize } from "../src/types/Product";
import { PRODUCT_CATEGORIES } from "../src/constants/productCategories";
import Ionicons from "@expo/vector-icons/Ionicons";

const MAX_IMAGES = 5;

const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/ues5tn61/image/upload";

const UPLOAD_PRESET = "dnatshirt_upload";

export default function AddProduct() {
  const [name, setName] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [description, setDescription] = useState("");

  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [stockBySize, setStockBySize] = useState<Record<ProductSize, string>>({
    XS: "0",
    S: "0",
    M: "0",
    L: "0",
    XL: "0",
    XXL: "0",
    XXXL: "0",
  });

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

    const uploadedImage = await response.json();

    if (!response.ok || !uploadedImage.secure_url) {
      throw new Error(uploadedImage.error?.message || "Image upload failed");
    }

    return uploadedImage.secure_url as string;
  };

  // Select and upload multiple images
  const pickImages = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow photo library access to select product images.",
        );
        return;
      }

      const remainingSlots = MAX_IMAGES - images.length;

      if (remainingSlots <= 0) {
        Alert.alert(
          "Image Limit",
          `You can upload maximum ${MAX_IMAGES} images.`,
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

      // Upload selected images one by one
      for (const asset of result.assets) {
        const url = await uploadToCloudinary(asset.uri);
        uploadedUrls.push(url);
      }

      setImages((previous) => [...previous, ...uploadedUrls]);

      Alert.alert(
        "Upload Success",
        `${uploadedUrls.length} image(s) uploaded successfully.`,
      );
    } catch (error) {
      console.log("Image Upload Error:", error);

      Alert.alert(
        "Upload Failed",
        "Unable to upload images. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  };

  // Remove selected image
  const removeImage = (index: number) => {
    setImages((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index),
    );
  };

  const handleSave = async () => {
    if (
      !name.trim() ||
      !originalPrice.trim() ||
      !price.trim() ||
      !category.trim() ||
      images.length === 0
    ) {
      Alert.alert(
        "Error",
        "Fill all required fields and upload at least one image.",
      );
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

    const totalStock = Object.values(formattedStock).reduce(
      (total, quantity) => total + quantity,
      0,
    );

    try {
      setSaving(true);

      await addProduct({
        name: name.trim(),
        originalPrice: originalPriceValue,
        price: priceValue,
        category: category.trim(),

        // First image is the main product image
        image: images[0],

        // All product images
        images: images,

        description: description.trim(),

        stockBySize: formattedStock,
        stock: totalStock,

        status: totalStock > 0 ? "Active" : "Out of Stock",

        createdAt: new Date().toISOString(),
      });

      Alert.alert("Success", "Product Added Successfully 🎉", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.log("Add Product Error:", error);

      Alert.alert("Error", "Unable to save product. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Add Product 👕</Text>

      <TextInput
        placeholder="Product Name"
        value={name}
        onChangeText={setName}
        style={styles.input}
      />

      <TextInput
        placeholder="Actual Price"
        value={originalPrice}
        onChangeText={setOriginalPrice}
        keyboardType="numeric"
        style={styles.input}
      />

      <TextInput
        placeholder="Offer Price"
        value={price}
        onChangeText={setPrice}
        keyboardType="numeric"
        style={styles.input}
      />

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={category ? `Category: ${category}` : "Choose product category"}
        style={styles.categoryInput}
        onPress={() => setCategoryPickerOpen(true)}
      >
        <Text style={[styles.categoryValue, !category && styles.categoryPlaceholder]}>
          {category || "Select Category"}
        </Text>
        <Ionicons name="chevron-down" size={19} color="#737373" />
      </TouchableOpacity>

      <Modal
        visible={categoryPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCategoryPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            accessibilityLabel="Close category menu"
            activeOpacity={1}
            style={StyleSheet.absoluteFillObject}
            onPress={() => setCategoryPickerOpen(false)}
          />
          <View style={styles.categorySheet}>
            <Text style={styles.categorySheetEyebrow}>PRODUCT DETAILS</Text>
            <Text style={styles.categorySheetTitle}>Choose a category</Text>
            {PRODUCT_CATEGORIES.map((option) => (
              <TouchableOpacity
                key={option}
                style={styles.categoryOption}
                onPress={() => {
                  setCategory(option);
                  setCategoryPickerOpen(false);
                }}
              >
                <Text style={styles.categoryOptionText}>{option}</Text>
                {category === option && <Ionicons name="checkmark" size={20} color="#111111" />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      <Text style={styles.sectionTitle}>Size-wise Stock</Text>

      {PRODUCT_SIZES.map((size) => (
        <View key={size} style={styles.stockRow}>
          <Text style={styles.sizeLabel}>{size}</Text>

          <TextInput
            placeholder="Enter quantity"
            value={stockBySize[size]}
            onChangeText={(value) => updateSizeStock(size, value)}
            keyboardType="number-pad"
            style={styles.stockInput}
          />
        </View>
      ))}

      <Text style={styles.totalStock}>
        Total Stock:{" "}
        {Object.values(stockBySize).reduce(
          (total, value) => total + Number(value || 0),
          0,
        )}
      </Text>

      <TextInput
        placeholder="Description"
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={3}
        style={[styles.input, styles.description]}
      />

      {/* MULTIPLE IMAGE UPLOAD */}
      <Text style={styles.sectionTitle}>Product Images</Text>

      <Text style={styles.helperText}>
        Upload Front, Back and Side images (Maximum 5)
      </Text>

      <TouchableOpacity
        style={styles.uploadButton}
        onPress={pickImages}
        disabled={uploading || images.length >= MAX_IMAGES}
      >
        <Text style={styles.uploadText}>
          {uploading ? "Uploading Images..." : "📷 Select Multiple Images"}
        </Text>
      </TouchableOpacity>

      {/* IMAGE PREVIEWS */}
      {images.length > 0 && (
        <>
          <Text style={styles.previewTitle}>
            Uploaded Images ({images.length}/{MAX_IMAGES})
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {images.map((image, index) => (
              <View key={`${image}-${index}`} style={styles.imageCard}>
                <Image source={{ uri: image }} style={styles.preview} />

                <Text style={styles.imageName}>
                  {index === 0
                    ? "FRONT / MAIN"
                    : index === 1
                      ? "BACK"
                      : `VIEW ${index + 1}`}
                </Text>

                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => removeImage(index)}
                  disabled={uploading || saving}
                >
                  <Text style={styles.removeText}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </>
      )}

      <TouchableOpacity
        style={[styles.button, (saving || uploading) && { opacity: 0.6 }]}
        onPress={handleSave}
        disabled={saving || uploading}
      >
        <Text style={styles.buttonText}>
          {saving ? "Saving..." : "Save Product"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },

  content: {
    padding: 20,
    paddingBottom: 40,
  },

  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 14,
    color: "#111827",
  },

  input: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },

  categoryInput: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
  },
  categoryValue: { color: "#111827", fontSize: 15 },
  categoryPlaceholder: { color: "#737373" },
  modalBackdrop: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.45)" },
  categorySheet: { width: "100%", maxWidth: 420, backgroundColor: "#FFFFFF", borderRadius: 14, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 8, elevation: 12 },
  categorySheetEyebrow: { color: "#737373", fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  categorySheetTitle: { color: "#111111", fontSize: 22, fontWeight: "900", marginTop: 5, marginBottom: 12 },
  categoryOption: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#EEEEEE" },
  categoryOptionText: { color: "#111111", fontSize: 15, fontWeight: "600" },

  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    padding: 11,
  },

  totalStock: {
    fontSize: 16,
    fontWeight: "bold",
    marginVertical: 12,
    color: "#111827",
  },

  description: {
    height: 90,
    textAlignVertical: "top",
  },

  helperText: {
    color: "#6B7280",
    fontSize: 13,
    marginBottom: 12,
  },

  uploadButton: {
    backgroundColor: "#111827",
    padding: 15,
    borderRadius: 12,
    marginBottom: 18,
  },

  uploadText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
  },

  previewTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 12,
  },

  imageCard: {
    width: 130,
    marginRight: 12,
    marginBottom: 20,
  },

  preview: {
    width: 130,
    height: 150,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
  },

  imageName: {
    fontSize: 11,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 7,
    color: "#111827",
  },

  removeButton: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 27,
    height: 27,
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

  button: {
    backgroundColor: "#111827",
    padding: 18,
    borderRadius: 18,
    alignItems: "center",
    marginTop: 10,
  },

  buttonText: {
    color: "#fff",
    fontWeight: "bold",
  },
});

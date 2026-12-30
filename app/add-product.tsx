import { TextInput, FormScroll } from "../src/components/KeyboardForm";
import React, { useState } from "react";

import {
  Image,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";

import { router } from "expo-router";
import { addProduct, getAvailableProducts } from "../src/services/productService";
import { mergeCategories, normalizeCategory } from "../src/utils/categories";
import { ALL_PRODUCT_SIZES, isShoeCategory, sizesForCategory, ProductSize } from "../src/types/Product";
import { PRODUCT_CATEGORIES } from "../src/constants/productCategories";
import Ionicons from "@expo/vector-icons/Ionicons";
import { logger } from "../src/utils/logger";
import { LinearGradient } from "expo-linear-gradient";
import GradientBackground from "../src/components/GradientBackground";

const MAX_IMAGES = 5;
import { showPremiumAlert } from "../src/components/PremiumDialog";

const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/ues5tn61/image/upload";

const UPLOAD_PRESET = "dnatshirt_upload";

import AsyncStorage from "@react-native-async-storage/async-storage"
import {auth} from "../src/config/firebase"
export default function AddProduct() {
  const draftKey="listing-draft:"+auth.currentUser?.uid
 const [colour,setColour]=useState("");
  const [name, setName] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const categoryOptions = mergeCategories(PRODUCT_CATEGORIES, customCategories);
  React.useEffect(() => {
    getAvailableProducts()
      .then((items) => setCustomCategories(items.map((item) => item.category || "")))
      .catch(() => {});
  }, []);
  const confirmNewCategory = () => {
    const name = normalizeCategory(newCategory, categoryOptions);
    if (!name) {
      showPremiumAlert("Category name", "Enter a category name (max 30 characters).");
      return;
    }
    setCustomCategories((prev) => mergeCategories(prev, [name]));
    setCategory(name);
    setNewCategory("");
    setAddingCategory(false);
  };
  const [description, setDescription] = useState("");

  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [chest,setChest]=useState<Record<string,string>>({});
 const [stockBySize, setStockBySize] = useState<Record<string, string>>(
    Object.fromEntries(ALL_PRODUCT_SIZES.map((s) => [s, ""])),
  );

  React.useEffect(()=>{
 AsyncStorage.getItem(draftKey).then(raw=>{
 if(!raw)return
 const d=JSON.parse(raw)
 showPremiumAlert("Saved draft",d.name||"Untitled product",[{text:"Discard",onPress:()=>void AsyncStorage.removeItem(draftKey)},{text:"Restore",onPress:()=>{setName(d.name);setColour(d.colour||"");setChest(d.chest||{});setImages(d.images);setOriginalPrice(d.originalPrice);setPrice(d.price);setCategory(d.category);setDescription(d.description);setStockBySize(d.stockBySize)}}])
 }).catch(()=>showPremiumAlert("Could not load draft"))
 },[draftKey])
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
        showPremiumAlert(
          "Permission Required",
          "Please allow photo library access to select product images.",
        );
        return;
      }

      const remainingSlots = MAX_IMAGES - images.length;

      if (remainingSlots <= 0) {
        showPremiumAlert(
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

      showPremiumAlert(
        "Upload Success",
        `${uploadedUrls.length} image(s) uploaded successfully.`,
      );
    } catch (error) {
      logger.error("Image Upload Error:", error);

      showPremiumAlert(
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
      !name.trim() || colour.includes("·") ||
      !originalPrice.trim() ||
      !price.trim() ||
      !category.trim() ||
      images.length === 0
    ) {
      showPremiumAlert(
        "Error",
        "Fill all required fields and upload at least one image.",
      );
      return;
    }

    const originalPriceValue = Number(originalPrice);
    const priceValue = Number(price);

    if (
      !Number.isFinite(originalPriceValue) ||
      originalPriceValue <= 0 ||
      !Number.isFinite(priceValue) ||
      priceValue <= 0
    ) {
      showPremiumAlert("Invalid Price", "Enter valid actual and offer prices.");
      return;
    }

    if (priceValue > originalPriceValue) {
      showPremiumAlert(
        "Invalid Offer",
        "Offer price must be less than or equal to the actual price.",
      );
      return;
    }

    const formattedStock = Object.fromEntries(sizesForCategory(category).map((s) => [s, Number(stockBySize[s] || 0)]));

    const totalStock = Object.values(formattedStock).reduce(
      (total, quantity) => total + quantity,
      0,
    );

    try {
      setSaving(true);

      const liveStatus = await addProduct({
        name: colour.trim() ? name.trim()+" · "+colour.trim() : name.trim(),
        originalPrice: originalPriceValue,
        price: priceValue,
        category: normalizeCategory(category, categoryOptions) || category.trim(),

        // First image is the main product image
        image: images[0],

        // All product images
        images: images,

        description: description.trim(),

        chestBySizeInches:Object.fromEntries(Object.entries(chest).filter(([,v])=>Number(v)>0).map(([k,v])=>[k,Number(v)])),stockBySize: formattedStock,
        stock: totalStock,

        status: totalStock > 0 ? "Active" : "Out of Stock",

        createdAt: new Date().toISOString(),
      });

      void AsyncStorage.removeItem(draftKey).catch(()=>{}); showPremiumAlert("Success", liveStatus === "Pending" ? "Submitted for staff review. Only approved products go live." : "Product is live in the store.", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      logger.error("Add Product Error:", error);

      showPremiumAlert("Error", "Unable to save product. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 350 || width < 350;
  const busy = saving || uploading;
  const total = sizesForCategory(category).reduce((sum, s) => sum + (Number(stockBySize[s]) || 0), 0);
  const actual = Number(originalPrice),
    offer = Number(price);
  const discount =
    Number.isFinite(actual) && offer > 0 && actual > offer
      ? Math.min(99, Math.floor(((actual - offer) * 100) / actual))
      : 0;
  const field = {
    editable: !saving,
    placeholderTextColor: "#737780",
    style: s.field,
  };
  return (
    <GradientBackground>
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={s.bar}>
          <TouchableOpacity
            accessibilityLabel="Back"
            accessibilityRole="button"
            disabled={busy}
            style={s.back}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={22} color="#0B1226" />
          </TouchableOpacity>
          <View style={{flex:1}}><Text numberOfLines={1} style={s.title}>Add product</Text><Text numberOfLines={1} style={s.subtitle}>Photos, price and stock by size</Text></View><TouchableOpacity accessibilityRole="button" accessibilityLabel="Save draft" style={s.draftBtn} disabled={busy} onPress={async()=>{try{await AsyncStorage.setItem(draftKey,JSON.stringify({colour,chest,name,images,originalPrice,price,category,description,stockBySize}));showPremiumAlert("Draft saved","Saved on this device.")}catch{showPremiumAlert("Could not save draft")}}}><Text numberOfLines={1} style={s.draftText}>Save draft</Text></TouchableOpacity>
        </View>
        <FormScroll
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.body}
        >
          <View style={s.card}>
            <View style={s.row}>
              <Text style={s.heading}>Product images</Text>
              <Text style={s.note}>
                {images.length} / {MAX_IMAGES}
              </Text>
            </View>
            {images.length > 0 && (
              <ScrollView
                horizontal
                contentContainerStyle={{ gap: 10 }}
                showsHorizontalScrollIndicator={false}
              >
                {images.map((uri, i) => (
                  <View key={uri + i}>
                    <Image source={{ uri }} style={s.photo} />
                    {i === 0 && <Text style={s.cover}>Cover</Text>}
                    <TouchableOpacity
                      disabled={busy}
                      accessibilityLabel={"Remove image " + (i + 1)}
                      accessibilityRole="button"
                      onPress={() => removeImage(i)}
                      style={s.remove}
                    >
                      <Ionicons
                        name="close-circle"
                        color="#FF3D8A"
                        size={26}
                        style={{ backgroundColor: "white", borderRadius: 12 }}
                      />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
            {images.length < MAX_IMAGES && (
              <TouchableOpacity
                accessibilityRole="button"
                disabled={busy}
                onPress={pickImages}
                style={s.upload}
              >
                <Ionicons name="images-outline" size={22} color="#B23A6B" />
                <Text style={s.label}>
                  {uploading ? "Uploading…" : "Add photos"}
                </Text>
              </TouchableOpacity>
            )}
            <Text style={s.note}>The first photo is the cover.</Text>
          </View>
          <View style={s.card}>
            <Text style={s.heading}>Product details</Text>
            <Text style={s.label}>Product name</Text>
            <TextInput
              {...field}
              accessibilityLabel="Product name"
              placeholder="Classic cotton tee"
              value={name}
              onChangeText={setName}
            />
<Text style={s.label}>Colour (optional)</Text>
<TextInput {...field} accessibilityLabel="Colour" maxLength={24} placeholder="Black" value={colour} onChangeText={v=>setColour(v.replace(/·/g,""))}/>
<Text style={[s.note,{marginBottom:4}]}>Use the same product name and category for each colour. Submit separate photos and stock per colour.</Text>
            <Text style={s.label}>Category</Text>
            <View style={s.wrap}>
              {categoryOptions.map((option) => (
                <TouchableOpacity
                  key={option}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityState={{ selected: category === option }}
                  onPress={() => setCategory(option)}
                  style={[s.chip, category === option && s.dark]}
                >
                  <Text style={[s.label, category === option && s.white]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Add new category"
                onPress={() => setAddingCategory((v) => !v)}
                style={[s.chip, addingCategory && s.dark]}
              >
                <Text style={[s.label, addingCategory && s.white]}>+ New category</Text>
              </TouchableOpacity>
            </View>
            {addingCategory && (
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                <TextInput
                  {...field}
                  accessibilityLabel="New category name"
                  placeholder="e.g. Shoes, Caps, Bags"
                  value={newCategory}
                  onChangeText={setNewCategory}
                  maxLength={30}
                  returnKeyType="done"
                  onSubmitEditing={confirmNewCategory}
                  style={[s.field, { flex: 1 }]}
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Use this category"
                  onPress={confirmNewCategory}
                  style={[s.chip, s.dark, { justifyContent: "center" }]}
                >
                  <Text style={[s.label, s.white]}>Add</Text>
                </TouchableOpacity>
              </View>
            )}
            <Text style={s.note}>A new category you add here will also appear on the home page. Shoe categories use UK shoe sizes.</Text>
          </View>
          <View style={s.card}>
            <View style={s.row}>
              <Text style={s.heading}>Pricing</Text>
              {discount > 0 && <Text style={s.badge}>{discount}% off</Text>}
            </View>
            <View style={{ flexDirection: narrow ? "column" : "row", gap: 12 }}>
              {(["Actual price", "Offer price"] as const).map((label, i) => (
                <View key={label} style={[{ gap: 8 }, !narrow && s.flex]}>
                  <Text style={s.label}>{label}</Text>
                  <TextInput
                    {...field}
                    accessibilityLabel={label}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    value={i ? price : originalPrice}
                    onChangeText={i ? setPrice : setOriginalPrice}
                  />
                </View>
              ))}
            </View>
            {offer > actual && actual > 0 && (
              <Text style={{ color: "#AD3024" }}>
                Offer price cannot exceed actual price.
              </Text>
            )}
          </View>
          <View style={s.card}>
            <View style={s.row}>
              <Text style={s.heading}>Stock by size</Text>
              <Text style={s.badge}>Total · {total}</Text>
            </View>
            <View style={s.wrap}>
              {sizesForCategory(category).map((size) => (
                <View
                  key={size}
                  style={{ width: narrow ? "30%" : "22%", gap: 6 }}
                >
                  <Text style={[s.label, { textAlign: "center" }]}>{size}</Text>
                  <TextInput
                    {...field}
                    selectTextOnFocus
                    keyboardType="number-pad"
                    accessibilityLabel={"Stock for " + size}
                    placeholder="0"
                    value={stockBySize[size]}
                    onChangeText={(v) => updateSizeStock(size, v)}
                    style={[
                      s.field,
                      { paddingHorizontal: 2, textAlign: "center" },
                    ]}
                  />{!isShoeCategory(category) && <TextInput accessibilityLabel={"Chest in inches for "+size} placeholder="Chest in" placeholderTextColor="#737780" keyboardType="decimal-pad" style={{borderWidth:1,borderColor:"#E8DCE6",backgroundColor:"#FFFBFD",borderRadius:12,padding:7,minHeight:48,textAlign:"center",color:"#0B1226"}} value={chest[size]||""} onChangeText={v=>{if(/^\d{0,3}(\.\d{0,2})?$/.test(v))setChest({...chest,[size]:v})}}/>}
                </View>
              ))}
            </View>
            {total === 0 && (
              <Text style={s.note}>
                After approval this product will be out of stock.
              </Text>
            )}
          </View>
          <View style={s.card}>
            <Text style={s.heading}>Description</Text>
            <TextInput
              {...field}
              accessibilityLabel="Description"
              placeholder="Fabric, fit and care (optional)"
              multiline
              value={description}
              onChangeText={setDescription}
              style={[s.field, { minHeight: 105, textAlignVertical: "top" }]}
            />
          </View>
        </FormScroll>
        <View style={s.footer}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Submit product for review"
            disabled={busy}
            onPress={handleSave}
            style={busy && { opacity: 0.55 }}
          >
            <LinearGradient
              colors={["#FF8A3D", "#FF3D8A"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={s.save}
            >
              <Text style={[s.heading, s.white]}>
                {saving
                  ? "Saving…"
                  : uploading
                    ? "Uploading photos…"
                    : "Submit for review"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  page: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  subtitle: { fontSize: 13, color: "#5B5566", marginTop: 2, lineHeight: 18, },
  draftBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  draftText: { fontSize: 13, fontWeight: "800", color: "#B23A6B" },
  title: { fontSize: 22, fontWeight: "800", color: "#0B1226", lineHeight: 27, },
  body: { padding: 16, paddingTop: 4, paddingBottom: 24, gap: 12, flexGrow: 1 },
  card: {
    backgroundColor: "white",
    padding: 16,
    borderRadius: 20,
    gap: 12,
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  heading: { fontSize: 17, fontWeight: "800", color: "#0B1226" },
  label: { fontSize: 14, fontWeight: "700", color: "#0B1226" },
  note: { fontSize: 13, color: "#606571" },
  field: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E8DCE6",
    backgroundColor: "#FFFBFD",
    minHeight: 52,
    padding: 12,
    fontSize: 16,
    color: "#0B1226",
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E8DCE6",
    backgroundColor: "#FFFBFD",
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: "center",
  },
  dark: { backgroundColor: "#FF3D8A", borderColor: "#FF3D8A" },
  white: { color: "white" },
  badge: {
    backgroundColor: "#E2F6ED",
    color: "#146348",
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  photo: { width: 112, height: 138, borderRadius: 16, backgroundColor: "#F3E9EF" },
  cover: {
    position: "absolute",
    bottom: 6,
    left: 6,
    color: "white",
    backgroundColor: "#FF3D8A",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
    fontWeight: "700",
    fontSize: 12,
  },
  remove: { position: "absolute", right: -4, top: -4, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  upload: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#FFB9D6",
    backgroundColor: "#FFF1F7",
    borderRadius: 16,
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  footer: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16 },
  save: {
    borderRadius: 16,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
  },
});


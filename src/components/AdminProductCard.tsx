
import React from "react";

import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from "react-native";

type Props = {
  item: any;
  onEdit: () => void;
  onDelete: () => void;
};

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

export default function AdminProductCard({
  item,
  onEdit,
  onDelete,
}: Props) {
  const stockBySize = item.stockBySize || {};

  const totalStock = SIZES.reduce(
    (total, size) => total + Number(stockBySize[size] || 0),
    0
  );

  const isOutOfStock = totalStock === 0;
  const isLowStock = totalStock > 0 && totalStock <= 10;

  return (
    <View style={styles.card}>
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: item.image }}
          style={styles.image}
        />

        <View style={styles.priceTag}>
          <View style={styles.priceTagContent}>
            <Text style={styles.priceText}>₹{Number(item.price).toLocaleString("en-IN")}</Text>
            {Number(item.originalPrice) > Number(item.price) && (
              <Text style={styles.originalPriceText}>₹{Number(item.originalPrice).toLocaleString("en-IN")}</Text>
            )}
          </View>
        </View>
      </View>

      <Text style={styles.name}>
        {item.name}
      </Text>

      <View style={styles.badge}>
        <Text style={styles.badgeText}>
          {item.category}
        </Text>
      </View>

      <Text
        numberOfLines={2}
        style={styles.description}
      >
        {item.description || "No description available"}
      </Text>

      {/* TOTAL STOCK */}
      <View style={styles.stockHeader}>
        <Text style={styles.stockTitle}>
          Total Stock
        </Text>

        <Text style={styles.totalStock}>
          {totalStock} pcs
        </Text>
      </View>

      {/* STOCK STATUS */}
      <View style={styles.stockBadge}>
        <Text
          style={[
            styles.statusText,
            {
              color: isOutOfStock
                ? "#DC2626"
                : isLowStock
                ? "#CA8A04"
                : "#16A34A",
            },
          ]}
        >
          {isOutOfStock
            ? "🔴 Out of Stock"
            : isLowStock
            ? "🟡 Low Stock"
            : "🟢 In Stock"}
        </Text>
      </View>

      {/* SIZE-WISE STOCK */}
      <Text style={styles.sizeHeading}>
        Size-wise Stock
      </Text>

      <View style={styles.sizeGrid}>
        {SIZES.map((size) => {
          const quantity = Number(stockBySize[size] || 0);

          return (
            <View key={size} style={styles.sizeItem}>
              <Text style={styles.sizeLabel}>
                {size}
              </Text>

              <Text
                style={[
                  styles.sizeQuantity,
                  {
                    color:
                      quantity === 0
                        ? "#DC2626"
                        : quantity <= 3
                        ? "#CA8A04"
                        : "#16A34A",
                  },
                ]}
              >
                {quantity}
              </Text>
            </View>
          );
        })}
      </View>

      {/* ACTION BUTTONS */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onEdit}
        >
          <Text style={styles.icon}>✏️</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconButton}
          onPress={onDelete}
        >
          <Text style={styles.icon}>🗑️</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    width: "48%",
    borderRadius: 22,
    padding: 10,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 5,
  },

  imageContainer: {
    position: "relative",
  },

  image: {
    width: "100%",
    height: 150,
    borderRadius: 18,
  },

  priceTag: {
    position: "absolute",
    bottom: 10,
    right: 10,
    backgroundColor: "#111827",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },

  priceText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },
  priceTagContent: { alignItems: "flex-end" },
  originalPriceText: { color: "#D1D5DB", fontSize: 10, textDecorationLine: "line-through", marginTop: 1 },

  name: {
    color: "#111827",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 12,
  },

  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#EEF2FF",
    borderRadius: 12,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },

  badgeText: {
    color: "#4338CA",
    fontWeight: "700",
    fontSize: 12,
  },

  description: {
    marginTop: 10,
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 18,
  },

  stockHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },

  stockTitle: {
    fontSize: 13,
    color: "#374151",
    fontWeight: "600",
  },

  totalStock: {
    fontSize: 15,
    color: "#111827",
    fontWeight: "800",
  },

  stockBadge: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 8,
  },

  statusText: {
    fontWeight: "700",
    fontSize: 12,
  },

  sizeHeading: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 7,
  },

  sizeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },

  sizeItem: {
    width: "30%",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    paddingVertical: 7,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  sizeLabel: {
    color: "#6B7280",
    fontSize: 11,
    fontWeight: "600",
  },

  sizeQuantity: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2,
  },

  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 15,
  },

  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },

  icon: {
    fontSize: 18,
  },
});

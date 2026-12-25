import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { sizesForCategory, type Product } from "../types/Product";

const tones = {
  "In stock": ["#086343", "#E4F6EC"],
  "Low stock": ["#884500", "#FFF1D6"],
  "Out of stock": ["#AB2535", "#FFE8EA"],
} as const;

function units(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function inventory(item: Product) {
  const sizes = item.stockBySize;
  const hasSizes = sizesForCategory(item.category).some((size) => sizes?.[size] != null);
  const total = hasSizes
    ? sizesForCategory(item.category).reduce((n, size) => n + units(sizes?.[size]), 0)
    : units(item.stock);
  const status: keyof typeof tones =
    total === 0 ? "Out of stock" : total <= 10 ? "Low stock" : "In stock";
  return { total, status, hasSizes };
}

type Props = {
  item: Product;
  onEdit: () => void;
  onDelete: () => void;
  disabled?: boolean;
};
export default function AdminProductCard({
  item,
  onEdit,
  onDelete,
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState("");
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 355;
  const { total, status, hasSizes } = inventory(item);
  const [color, backgroundColor] = tones[status];
  const uri = item.image || item.images?.[0];
  const name = item.name || "Unnamed product";
  return (
    <View style={s.card}>
      <View style={s.row}>
        <View style={[s.photo, compact && { width: 76, height: 100 }]}>
          {uri && failed !== uri ? (
            <Image
              source={{ uri }}
              style={StyleSheet.absoluteFill}
              onError={() => setFailed(uri)}
              accessibilityLabel={name}
            />
          ) : (
            <Ionicons name="shirt-outline" color="#747883" size={30} />
          )}
        </View>
        <View style={s.info}>
          <Text style={s.name} numberOfLines={2}>
            {name}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {item.category}
          </Text>
          <View style={s.priceRow}>
            <Text style={s.price}>
              ₹{Number(item.price).toLocaleString("en-IN")}
            </Text>
            {Number(item.originalPrice) > Number(item.price) && (
              <Text style={s.old}>
                ₹{Number(item.originalPrice).toLocaleString("en-IN")}
              </Text>
            )}
          </View>
          <Text style={[s.pill, { color, backgroundColor }]}>
            {status} · {total}
          </Text>
        </View>
      </View>
      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={s.expand}
        >
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={17} color="#B23A6B" />
          <Text style={s.label}>{hasSizes ? "Stock by size" : "Details"}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Edit " + name}
          disabled={disabled}
          style={[s.icon, disabled && { opacity: 0.5 }]}
          onPress={onEdit}
        >
          <Ionicons name="create-outline" size={22} color="#4B3A8A" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Delete " + name}
          disabled={disabled}
          style={[s.icon, { backgroundColor: "#FFE8EA" }, disabled && { opacity: 0.5 }]}
          onPress={onDelete}
        >
          <Ionicons name="trash-outline" size={21} color="#B72336" />
        </Pressable>
      </View>
      {open && (
        <View style={s.details}>
          {hasSizes ? (
            <View style={s.grid}>
              {sizesForCategory(item.category).map((size) => {
                const qty = units(item.stockBySize?.[size]);
                return (
                  <View
                    key={size}
                    style={[s.cell, compact && { minWidth: "22%" }]}
                  >
                    <Text style={s.size}>{size}</Text>
                    <Text style={[s.qty, !qty && { color: "#B72336" }]}>
                      {qty}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={s.meta}>
              Total stock: {total}. No size breakdown available.
            </Text>
          )}
          {!!item.description && <Text style={s.meta}>{item.description}</Text>}
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 14,
    backgroundColor: "white",
    marginBottom: 12,
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
    paddingBottom: 12,
  },
  photo: {
    width: 98,
    height: 116,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#F3E9EF",
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1, gap: 4 },
  name: { fontSize: 17, fontWeight: "700", color: "#0B1226" },
  meta: { color: "#606571", fontSize: 13, lineHeight: 19 },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
  },
  price: { fontSize: 16, fontWeight: "800", color: "#0B1226" },
  old: { fontSize: 13, textDecorationLine: "line-through", color: "#686C76" },
  pill: {
    alignSelf: "flex-start",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    fontWeight: "700",
    fontSize: 12,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: "#F3E2EC",
  },
  expand: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  label: { fontSize: 13, fontWeight: "700", flexShrink: 1, color: "#B23A6B" },
  icon: {
    width: 46,
    height: 46,
    marginVertical: 4,
    marginLeft: 6,
    borderRadius: 14,
    backgroundColor: "#F1EEFF",
    alignItems: "center",
    justifyContent: "center",
  },
  details: { paddingBottom: 14, gap: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 3 },
  cell: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 32,
    alignItems: "center",
    backgroundColor: "#FFFBFD",
    paddingVertical: 8,
    borderRadius: 12,
    gap: 4,
  },
  size: { fontSize: 11, color: "#555A65", fontWeight: "600" },
  qty: { fontWeight: "700", color: "#0B1226", fontSize: 14 },
});

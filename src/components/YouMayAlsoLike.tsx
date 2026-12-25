import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import ProductCard from "./ProductCard";
import { getAvailableProducts } from "../services/productService";
import type { Product } from "../types/Product";

// "You may also like" grid for empty states (cart / wishlist).
// Shows up to 6 live products (Active + Approved + in stock, via
// getAvailableProducts). Hides itself gracefully if there are none
// or the fetch fails. Pass `products` to reuse an already-loaded list.
export default function YouMayAlsoLike({
  products: provided,
  excludeIds,
}: {
  products?: Product[];
  excludeIds?: string[];
}) {
  const [fetched, setFetched] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (provided) return;
    let alive = true;
    getAvailableProducts()
      .then((data) => { if (alive) setFetched(data); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [provided]);

  if (failed) return null;
  const source = provided ?? fetched;
  if (source === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="small" color="#FF2E7E" />
      </View>
    );
  }
  const excluded = new Set(excludeIds ?? []);
  const items = source.filter((p) => !excluded.has(p.id)).slice(0, 6);
  if (!items.length) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>You may also like</Text>
      <View style={styles.grid}>
        {items.map((item) => (
          <ProductCard key={item.id} item={item} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 26 },
  heading: { fontSize: 21, fontWeight: "900", letterSpacing: -0.5, color: "#0B1226", marginBottom: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  loading: { paddingVertical: 24, alignItems: "center" },
});

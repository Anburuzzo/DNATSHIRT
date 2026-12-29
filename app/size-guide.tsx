import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import GradientBackground from "../src/components/GradientBackground";
import { SHOE_SIZE_CHART, STANDARD_CHEST_INCHES } from "../src/utils/sizeGuide";

export default function SizeGuide() {
  return (
    <GradientBackground>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" style={styles.back} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color="#0B1226" />
          </TouchableOpacity>
          <Text accessibilityRole="header" style={styles.title}>Size guide</Text>
        </View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text numberOfLines={1} style={styles.sectionTitle}>T-shirt sizes</Text>
            <Text style={styles.intro}>Standard T-shirt garment chest measurements. A product page shows its own measurements when the seller has added them.</Text>
            <View style={styles.table}>
              <View style={[styles.row, styles.headRow]}>
                <Text style={styles.headCell}>Size</Text>
                <Text style={styles.headCell}>Garment chest (in)</Text>
                <Text style={styles.headCell}>Fits chest (in)</Text>
              </View>
              {STANDARD_CHEST_INCHES.map(({ size, garment, fits }) => (
                <View key={size} style={styles.row}>
                  <Text style={styles.sizeCell}>{size}</Text>
                  <Text style={styles.cell}>{garment}</Text>
                  <Text style={styles.cell}>{fits}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.body}>How to measure: lay a T-shirt that fits you flat, measure across the chest from armpit to armpit, then double that width. Compare it with the garment chest above. Between sizes? Pick the larger size for a relaxed fit.</Text>
          </View>
          <View style={[styles.card, { marginTop: 16 }]}>
            <Text numberOfLines={1} style={styles.sectionTitle}>Shoe sizes</Text>
            <Text style={styles.intro}>UK sizes with US, EU and foot length. Measure your foot from heel to longest toe in the evening.</Text>
            <View style={styles.table}>
              <View style={[styles.row, styles.headRow]}>
                <Text style={styles.headCell}>UK</Text>
                <Text style={styles.headCell}>US</Text>
                <Text style={styles.headCell}>EU</Text>
                <Text style={styles.headCell}>Foot (cm)</Text>
              </View>
              {SHOE_SIZE_CHART.map((row) => (
                <View key={row.uk} style={styles.row}>
                  <Text style={styles.sizeCell}>{row.uk}</Text>
                  <Text style={styles.cell}>{row.us}</Text>
                  <Text style={styles.cell}>{row.eu}</Text>
                  <Text style={styles.cell}>{row.cm}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.body}>Between sizes? Pick the larger size. Shoe listings show UK sizes (UK 6–UK 11) on the product page.</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 14},
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" },
  title: { color: "#0B1226", fontSize: 24, fontWeight: "900", letterSpacing: -0.4, lineHeight: 30, },
  content: { paddingHorizontal: 18, paddingBottom: 32 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20, shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 18, elevation: 3 },
  sectionTitle: { color: "#0B1226", fontSize: 18, fontWeight: "900", marginBottom: 8, lineHeight: 22, },
  intro: { color: "#26304A", fontSize: 15, lineHeight: 22, fontWeight: "600" },
  table: { marginTop: 16, borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: "#F3D9E6" },
  row: { flexDirection: "row", paddingVertical: 11, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: "#F7E8F0", backgroundColor: "#FFFFFF" },
  headRow: { backgroundColor: "#FFF1E6", borderTopWidth: 0 },
  headCell: { flex: 1, color: "#9A4A00", fontSize: 12, fontWeight: "800", lineHeight: 17, },
  sizeCell: { flex: 1, color: "#0B1226", fontSize: 14, fontWeight: "800", lineHeight: 17, },
  cell: { flex: 1, color: "#3A4358", fontSize: 14, fontWeight: "600", lineHeight: 17, },
  body: { color: "#3A4358", fontSize: 14, lineHeight: 21, marginTop: 16 },
});

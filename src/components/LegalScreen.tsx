import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import GradientBackground from "./GradientBackground";

export interface LegalSection { heading: string; body: string }

export default function LegalScreen({ title, updated, intro, sections }: {
  title: string; updated: string; intro: string; sections: LegalSection[];
}) {
  return (
    <GradientBackground>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" style={styles.back} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color="#0B1226" />
          </TouchableOpacity>
          <View>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Text style={styles.updated}>Last updated: {updated}</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text style={styles.intro}>{intro}</Text>
            {sections.map((s) => (
              <View key={s.heading} style={styles.section}>
                <Text style={styles.heading}>{s.heading}</Text>
                <Text style={styles.body}>{s.body}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.footer}>DNA T S H I R T</Text>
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
  updated: { color: "#5B6478", fontSize: 12, fontWeight: "600", marginTop: 2, lineHeight: 16, },
  content: { paddingHorizontal: 18, paddingBottom: 32 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20, shadowColor: "#7A4A6B", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 18, elevation: 3 },
  intro: { color: "#26304A", fontSize: 15, lineHeight: 22, fontWeight: "600" },
  section: { marginTop: 18 },
  heading: { color: "#0B1226", fontSize: 16, fontWeight: "800", marginBottom: 6 },
  body: { color: "#3A4358", fontSize: 14, lineHeight: 21 },
  footer: { textAlign: "center", color: "#5B6478", fontSize: 12, fontWeight: "800", letterSpacing: 3, marginTop: 20 },
});

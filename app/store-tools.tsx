import { TextInput, KeyboardFrame, FormScroll } from "../src/components/KeyboardForm";

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { market, photo } from "../src/services/market";
import { auth, db } from "../src/config/firebase";
import { addDoc, collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import GradientBackground from "../src/components/GradientBackground";
import { showPremiumAlert } from "../src/components/PremiumDialog";
const titles: Record<string, string> = {
  support: "Store support",
  rate: "Review purchase",
  verification: "Seller verification",
  owner: "Team & moderation",
  store: "Store profile",
  history: "Review activity",
};
export default function Tools() {
  const {
    mode = "support",
    order,
    orderNumber,
    product,
    customer,
  } = useLocalSearchParams<{
    mode: string;
    order: string;
    orderNumber?: string;
    product: string;
    customer: string;
  }>();
  const orderTag = mode === "support" && !customer && typeof order === "string" && order
    ? "Order " + order.slice(0, 128) + " · " : "";
  const [business, setBusiness] = useState("");
  const [region, setRegion] = useState("");
  const [notes, writeNotes] = useState<Record<string, string>>({});
  const [storeName, setStoreName] = useState("");
  const [data, set] = useState<any>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [seller, choose] = useState(""),
    [rateText, enter] = useState(""),
    [quote, preview] = useState<any>();
  const [text, write] = useState(""),
    [email, type] = useState(""),
    [stars, rate] = useState(0),
    [image, attach] = useState(""),
    [banner, cover] = useState("");
  async function load() {
    if (mode === "rate") return;
    if (mode === "verification") {
      const check = await market("sellerCheck");
      set(check);
      setBusiness(check.business || "");
      setRegion(check.region || "");
      return;
    }
    const d =
      mode === "owner"
        ? await market("overview")
        : mode === "history"
          ? await market("history")
          : mode === "store"
            ? await market("store", { seller: auth.currentUser?.uid })
            : await (async () => {
              const me = auth.currentUser?.uid;
              if (!me) return [];
              const target = typeof customer === "string" && customer ? customer : me;
              const snap = await getDocs(query(collection(db, "marketTickets", target, "messages"), orderBy("at", "desc"), limit(60)));
              return snap.docs.reverse().map((m) => ({ text: m.get("text"), mine: m.get("sender") === me }));
            })();
    set(d);
    if (mode === "store") {
      const uid = auth.currentUser?.uid;
      if (uid) {
        const profile = await getDoc(doc(db, "sellerProfiles", uid));
        const name = profile.data()?.storeName ??
          (await getDoc(doc(db, "sellerConversations", uid)).catch(() => null))?.data()?.shopName;
        setStoreName(typeof name === "string" ? name.slice(0, 60) : "");
      }
      write(d?.description || "");
      attach(d?.logo || "");
      cover(d?.banner || "");
    }
  }
  async function run(f: () => Promise<void>) {
    if (busy) return;
    fail("");
    wait(true);
    try {
      await f();
    } catch (e) {
      const code = (e as any)?.code || "";
      fail(code.includes("not-found") ? "Support is being set up. Please try again shortly." : e instanceof Error && !/^(functions|firestore)\//.test(code) ? e.message : "Please try again.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run(load);
  }, [mode, customer]);
  const button = (label: string, f: () => Promise<void>, key = label) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      style={{ opacity: busy ? 0.5 : 1 }}
      onPress={() => run(f)}
    >
      <LinearGradient
        colors={["#FF8A3D", "#FF3D8A"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          paddingHorizontal: 16,
          paddingVertical: 13,
          minHeight: 52,
          justifyContent: "center",
          borderRadius: 16,
        }}
      >
        <Text style={{ color: "white", textAlign: "center", fontWeight: "800", fontSize: 15 }}>
          {label}
        </Text>
      </LinearGradient>
    </Pressable>
  );
  const upload = (label: string, url: string, save: (v: string) => void) => (
    <>
      {!!url && (
        <Image
          source={{ uri: url }}
          style={{ height: 148, borderRadius: 16, backgroundColor: "#F3E9EF" }}
        />
      )}
      {button(label, async () => {
        const u = await photo();
        if (u) save(u);
      })}
      {!!url && button("Remove " + label, async () => save(""))}
    </>
  );
  const input = {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    minHeight: 52,
    fontSize: 15,
    color: "#0B1226",
    shadowColor: "#7A4A6B",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  } as const;
  const card = { ...input, borderRadius: 20, gap: 10 } as const;
  const label = { fontWeight: "700", color: "#0B1226", fontSize: 14 } as const;
  const muted = { color: "#606571", lineHeight: 20 } as const;
  const section = { fontWeight: "800", color: "#0B1226", fontSize: 16, marginTop: 10 } as const;
  const staffAction = (
    action: string,
    enabled: boolean,
    address = email,
    expectedUid?: string,
  ) => {
    if (!address.trim()) return showPremiumAlert("Enter the account email");
    showPremiumAlert(
      action === "reviewer"
        ? enabled
          ? "Grant reviewer access?"
          : "Revoke reviewer access?"
        : enabled
          ? "Suspend seller tools and revoke reviewer access?"
          : "Restore seller tools only?",
      address,
      [
        { text: "Cancel" },
        {
          text: "Confirm",
          onPress: () =>
            run(async () => {
              await market(action, {
                email: address.trim(),
                enabled,
                ...(expectedUid ? { expectedUid } : {}),
              });
              type("");
              await load();
              showPremiumAlert("Access updated");
            }),
        },
      ],
    );
  };
  const totals: Record<string, number> = {};
  if (mode === "history")
    for (const row of data || [])
      if (["Approved", "Rejected", "Changes requested"].includes(row.action))
        totals[row.actor] = (totals[row.actor] || 0) + 1;
  return (
    <GradientBackground>
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardFrame>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="arrow-back" size={22} color="#0B1226" />
        </Pressable>
        <Text style={{ flex: 1, fontSize: 22, lineHeight: 27, fontWeight: "800", color: "#0B1226" }}>
          {titles[mode] || "Store tools"}
        </Text>
        {busy && <ActivityIndicator color="#FF3D8A" />}
      </View>
      <FormScroll
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 32, gap: 12 }}
      >
        {!!error && (
          <Text style={{ color: "#B32135", backgroundColor: "#FFE8EA", borderRadius: 14, padding: 14, fontWeight: "700", overflow: "hidden" }}>
            {error}
          </Text>
        )}
        {mode !== "rate" && button("Refresh", load)}
        {mode === "verification" && data && (
          <>
            <View style={card}>
              <Text style={label}>Business review</Text>
              <Text
                style={{
                  alignSelf: "flex-start",
                  fontWeight: "800",
                  fontSize: 12,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                  overflow: "hidden",
                  color: data.status === "Reviewed" ? "#126342" : data.status === "Needs changes" ? "#B32135" : "#904212",
                  backgroundColor: data.status === "Reviewed" ? "#E5F6EE" : data.status === "Needs changes" ? "#FFE8EA" : "#FFF1D6",
                }}
              >
                {data.status}
              </Text>
              {!!data.note && <Text style={muted}>Owner feedback · {data.note}</Text>}
              <Text style={muted}>
                Submit public business details for manual owner review. Do not
                enter ID numbers, bank details or personal documents.
              </Text>
            </View>
            {["Not submitted", "Needs changes"].includes(data.status) && (
              <>
                <Text style={label}>Registered business name</Text>
                <TextInput
                  style={input}
                  placeholder="Registered business name"
                  placeholderTextColor="#8A8F9C"
                  accessibilityLabel="Registered business name"
                  maxLength={90}
                  value={business}
                  onChangeText={setBusiness}
                />
                <Text style={label}>Business country or region</Text>
                <TextInput
                  style={input}
                  placeholder="Business country or region"
                  placeholderTextColor="#8A8F9C"
                  accessibilityLabel="Business country or region"
                  maxLength={60}
                  value={region}
                  onChangeText={setRegion}
                />
                {button("Submit for owner review", async () => {
                  if (!business.trim() || !region.trim())
                    throw Error("Complete both fields.");
                  showPremiumAlert(
                    "Confirm public business details",
                    business + " · " + region,
                    [
                      { text: "Cancel" },
                      {
                        text: "Submit",
                        onPress: () =>
                          run(async () => {
                            await market("submitSeller", {
                              business,
                              region,
                              confirm: true,
                            });
                            await load();
                          }),
                      },
                    ],
                  );
                })}
              </>
            )}
          </>
        )}
        {mode === "owner" && data && (
          <>
            {button("Staff Management", async () => { router.push("/admin/staff"); })}
            {data.counts && (
              <View style={card}>
                <Text style={{ fontWeight: "800", color: "#0B1226", fontSize: 16 }}>Marketplace overview</Text>
                {[
                  "Products awaiting review",
                  "Open support tickets",
                  "Enabled reviewers",
                  "Seller checks pending",
                ].map((label, i) => (
                  <Text key={label} style={{ marginTop: 4, color: "#3A3F52" }}>
                    {label} · <Text style={{ fontWeight: "800", color: "#B23A6B" }}>{data.counts[i]}</Text>
                  </Text>
                ))}
              </View>
            )}
            {!!data.checks && data.checks.length === 0 && (
              <View style={card}><Text style={muted}>No seller checks waiting.</Text></View>
            )}
            {data.checks?.map((x: any) => (
              <View key={x.version} style={card}>
                <Text style={{ fontWeight: "800", color: "#0B1226" }}>
                  {x.business} · {x.region}
                </Text>
                <Text style={{ alignSelf: "flex-start", fontWeight: "800", fontSize: 12, color: "#904212", backgroundColor: "#FFF1D6", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: "hidden" }}>
                  Pending review
                </Text>
                {button("Confirm manual review", async () =>
                  showPremiumAlert(
                    "Business details checked?",
                    "Confirm only after independently checking the seller and business. This does not grant permissions.",
                    [
                      { text: "Cancel" },
                      {
                        text: "Confirm",
                        onPress: () =>
                          run(async () => {
                            await market("decideSeller", {
                              target: x.id,
                              version: x.version,
                              approve: true,
                              checked: true,
                            });
                            await load();
                          }),
                      },
                    ],
                  ),
                )}
                <TextInput
                  style={input}
                  placeholder="Correction needed"
                  placeholderTextColor="#8A8F9C"
                  accessibilityLabel="Correction needed"
                  value={notes[x.version] || ""}
                  maxLength={240}
                  onChangeText={(v) =>
                    writeNotes((n) => ({ ...n, [x.version]: v }))
                  }
                />
                {button("Request changes", async () => {
                  if (!notes[x.version]?.trim())
                    throw Error("Enter the correction first.");
                  await market("decideSeller", {
                    target: x.id,
                    version: x.version,
                    approve: false,
                    note: notes[x.version],
                  });
                  await load();
                })}
              </View>
            ))}
            <Text style={section}>Manage access by verified account email</Text>
            <Text style={label}>Account email</Text>
            <TextInput
              style={input}
              accessibilityLabel="Account email"
              placeholder="Email"
              placeholderTextColor="#676C70"
              autoCapitalize="none"
              value={email}
              onChangeText={type}
            />
            {button("Grant product reviews", async () =>
              staffAction("reviewer", true),
            )}
            {button("Revoke product reviews", async () =>
              staffAction("reviewer", false),
            )}
            {button("Suspend seller tools", async () =>
              staffAction("block", true),
            )}
            {button("Restore seller tools", async () =>
              staffAction("block", false),
            )}
            <Text style={section}>Commission & payout preview · no transfers</Text>
            <Text style={label}>Seller ID</Text>
            <TextInput
              style={input}
              accessibilityLabel="Seller ID"
              placeholder="Seller ID"
              placeholderTextColor="#676C70"
              autoCapitalize="none"
              value={seller}
              onChangeText={(v) => {
                choose(v);
                preview(null);
              }}
            />
            <Text style={label}>Commission %</Text>
            <TextInput
              style={input}
              accessibilityLabel="Commission percent"
              placeholder="Commission %"
              placeholderTextColor="#676C70"
              keyboardType="decimal-pad"
              value={rateText}
              onChangeText={(v) => {
                enter(v);
                preview(null);
              }}
            />
            {button("Preview delivered sales", async () => {
              if (!rateText.trim()) throw Error("Enter a rate first.");
              preview(
                await market("projection", { rate: Number(rateText), seller }),
              );
            })}
            {quote && (
              <View style={card}>
                <Text style={{ color: "#0B1226", lineHeight: 21 }}>
                  Orders ₹{quote.gross} · Fee ₹{quote.fee} · Estimated payout ₹
                  {quote.net} before taxes and refunds
                </Text>
              </View>
            )}
            <Text style={section}>Reviewer access</Text>
            {data.roles.length === 0 && (
              <View style={card}><Text style={muted}>No reviewers yet.</Text></View>
            )}
            {data.roles.map((x: any) => (
              <View key={x.id} style={card}>
                <Text style={{ fontWeight: "700", color: "#0B1226" }}>
                  {x.email || "Reviewer"}
                </Text>
                <Text style={{ alignSelf: "flex-start", fontWeight: "800", fontSize: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: "hidden", color: x.enabled ? "#126342" : "#606571", backgroundColor: x.enabled ? "#E5F6EE" : "#F1F2F5" }}>
                  {x.enabled ? "Enabled" : "Disabled"}
                </Text>
                {!!x.email &&
                  button(
                    x.enabled ? "Revoke review access" : "Grant review access",
                    async () =>
                      staffAction("reviewer", !x.enabled, x.email, x.id),
                  )}
              </View>
            ))}
            <Text style={section}>Support inbox</Text>
            {data.tickets.length === 0 && (
              <View style={card}><Text style={muted}>No support tickets.</Text></View>
            )}
            {data.tickets.map((x: any, i: number) =>
              button(
                x.status + " · Support ticket " + (i + 1),
                async () =>
                  router.push({
                    pathname: "/store-tools",
                    params: { mode: "support", customer: x.id },
                  }),
                x.id,
              ),
            )}
            <Text style={section}>Customer reviews</Text>
            {data.reviews.length === 0 && (
              <View style={card}><Text style={muted}>No reviews waiting for moderation.</Text></View>
            )}
            {data.reviews.map((x: any) => (
              <View key={x.id} style={card}>
                <Text style={{ fontWeight: "800", color: "#0B1226" }}>
                  {x.product} · {x.rating}/5
                </Text>
                <Text style={muted}>{x.text}</Text>
                {!!x.photo && (
                  <Image
                    style={{ height: 230, borderRadius: 16, backgroundColor: "#F3E9EF" }}
                    resizeMode="contain"
                    source={{ uri: x.photo }}
                  />
                )}
                {[true, false].map((publish) =>
                  button(publish ? "Publish" : "Reject", async () => {
                    await market("moderate", {
                      id: x.id,
                      version: x.version,
                      publish,
                    });
                    await load();
                  }),
                )}
              </View>
            ))}
          </>
        )}
        {mode === "history" && (
          <>
            <Text style={muted}>Decisions in the latest 200 events</Text>
            {Object.entries(totals).map(([name, n], i) => (
              <View key={name} style={card}>
                <Text style={{ color: "#0B1226" }}>
                  Reviewer {i + 1} · <Text style={{ fontWeight: "800", color: "#B23A6B" }}>{n} decisions</Text>
                </Text>
              </View>
            ))}
            {!!data && data.length === 0 && (
              <View style={card}><Text style={muted}>No review activity yet.</Text></View>
            )}
            {data?.map((x: any, i: number) => (
              <View style={card} key={i}>
                <Text style={{ fontWeight: "800", color: "#0B1226" }}>
                  {x.action}
                  {x.enabled === true ? " · Enabled" : x.enabled === false ? " · Disabled" : ""}
                </Text>
                {!!x.at && (
                  <Text style={muted}>
                    {new Date(x.at).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </Text>
                )}
              </View>
            ))}
          </>
        )}
        {mode === "support" && !!data && data.length === 0 && (
          <View style={card}>
            <Text style={muted}>No messages yet. Send the first message below.</Text>
          </View>
        )}
        {mode === "support" &&
          data?.map((m: any, i: number) => (
            <Text
              key={i}
              selectable
              style={{
                ...input,
                backgroundColor: m.mine ? "#FFE4F0" : "white",
                lineHeight: 21,
              }}
            >
              <Text style={{ fontWeight: "800", color: m.mine ? "#8A2A52" : "#0B1226" }}>
                {m.mine ? "You" : "Reply"}
              </Text>
              {" · "}
              {m.text}
            </Text>
          ))}
        {mode === "rate" && (
          <>
            <Text style={label}>Your rating</Text>
            <View style={{ flexDirection: "row" }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={n + " stars"}
                  accessibilityState={{ selected: n === stars }}
                  onPress={() => rate(n)}
                  style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}
                >
                  <Text
                    style={{
                      fontSize: 36,
                      color: n <= stars ? "#FF8A3D" : "#C9B8C6",
                    }}
                  >
                    {n <= stars ? "★" : "☆"}
                  </Text>
                </Pressable>
              ))}
            </View>
            {upload("Review photo", image, attach)}
          </>
        )}
        {mode === "store" && (
          <>
            <Text style={label}>Store name</Text>
            <TextInput style={input} value={storeName} onChangeText={setStoreName}
              maxLength={60} placeholder="Public store name" accessibilityLabel="Store name" />
            <Text style={muted}>Saving publishes your name, logo, banner and description in Shop by Store when you have products available.</Text>
            <Text style={label}>Store logo</Text>
            {upload("Store logo", image, attach)}
            <Text style={label}>Store banner</Text>
            {upload("Store banner", banner, cover)}
          </>
        )}
        {["support", "rate", "store"].includes(mode) && (
          <>
            {!!orderTag && (
              <Text style={{ fontWeight: "800", color: "#8A2A52" }}>
                Report issue · Order #{typeof orderNumber === "string" && orderNumber ? orderNumber : order}
              </Text>
            )}
            <Text style={label}>
              {mode === "store" ? "About your store" : mode === "rate" ? "Your review" : "Message"}
            </Text>
            <TextInput
              multiline
              style={{ ...input, minHeight: 110, textAlignVertical: "top" }}
              value={text}
              onChangeText={write}
              maxLength={mode === "support" ? 1500 - orderTag.length : 500}
              placeholderTextColor="#676C70"
              placeholder={
                mode === "store"
                  ? "About your store"
                  : mode === "rate"
                    ? "How was the fit and quality?"
                    : orderTag ? "Describe the issue with your order" : "Message · include your order ID if needed"
              }
            />
            {button(
              mode === "support"
                ? "Send message"
                : mode === "rate"
                  ? "Submit for moderation"
                  : "Save profile",
              async () => {
                if (!text.trim() || (mode === "rate" && !stars))
                  throw Error("Complete all required fields.");
                if (mode === "support") {
                  const me = auth.currentUser?.uid;
                  if (!me) throw Error("Please sign in first.");
                  const target = typeof customer === "string" && customer ? customer : me;
                  const ticket = doc(db, "marketTickets", target);
                  await setDoc(ticket, { status: target === me ? "Open" : "Answered", updated: serverTimestamp() }, { merge: true });
                  await addDoc(collection(ticket, "messages"), { sender: me, text: target === me ? orderTag + text.trim() : text.trim(), at: serverTimestamp() });
                  write("");
                  await load();
                  return;
                }
                if (mode === "rate")
                  await market("rate", {
                    order,
                    product,
                    text,
                    photo: image,
                    rating: stars,
                  });
                else {
                  const uid = auth.currentUser?.uid;
                  if (!uid || !storeName.trim()) throw Error("Enter your store name.");
                  await market("saveStore", {
                    description: text,
                    logo: image,
                    banner,
                  });
                  try {
                    await setDoc(doc(db, "sellerProfiles", uid), {
                      storeName: storeName.trim(), logo: image, banner, description: text.trim(), published: true,
                    }, { merge: true });
                  } catch {
                    throw Error("Store details saved, but publishing failed. Please save again.");
                  }
                }
                showPremiumAlert(
                  mode === "rate" ? "Submitted for moderation" : "Store saved",
                );
                router.back();
              },
            )}
          </>
        )}
      </FormScroll>
    </KeyboardFrame>
    </SafeAreaView>
    </GradientBackground>
  );
}

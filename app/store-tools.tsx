import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { market, photo } from "../src/services/market";
import { auth } from "../src/config/firebase";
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
    product,
    customer,
  } = useLocalSearchParams<{
    mode: string;
    order: string;
    product: string;
    customer: string;
  }>();
  const orderTag = mode === "support" && !customer && typeof order === "string" && order
    ? "Order " + order.slice(0, 128) + " · " : "";
  const [business, setBusiness] = useState("");
  const [region, setRegion] = useState("");
  const [notes, writeNotes] = useState<Record<string, string>>({});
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
            : await market("messages", customer ? { customer } : {});
    set(d);
    if (mode === "store") {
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
      fail(e instanceof Error ? e.message : "Please try again.");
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
      disabled={busy}
      style={{
        padding: 13,
        backgroundColor: "#15382F",
        borderRadius: 12,
        opacity: busy ? 0.5 : 1,
      }}
      onPress={() => run(f)}
    >
      <Text style={{ color: "white", textAlign: "center", fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
  const upload = (label: string, url: string, save: (v: string) => void) => (
    <>
      {!!url && (
        <Image
          source={{ uri: url }}
          style={{ height: 148, borderRadius: 12 }}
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
    borderRadius: 12,
    padding: 14,
    color: "#121212",
  };
  const staffAction = (
    action: string,
    enabled: boolean,
    address = email,
    expectedUid?: string,
  ) => {
    if (!address.trim()) return Alert.alert("Enter the account email");
    Alert.alert(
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
              Alert.alert("Access updated");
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
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F2F5F4" }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 18, gap: 12 }}
      >
        <Pressable onPress={() => router.back()}>
          <Text style={{ fontSize: 22, fontWeight: "800" }}>
            ‹ {titles[mode]}
          </Text>
        </Pressable>
        {busy && <ActivityIndicator />}
        {!!error && <Text style={{ color: "#922632" }}>{error}</Text>}
        {mode !== "rate" && button("Refresh", load)}
        {mode === "verification" && data && (
          <>
            <Text style={{ fontWeight: "700" }}>
              Business review · {data.status}
            </Text>
            {!!data.note && <Text>Owner feedback · {data.note}</Text>}
            <Text>
              Submit public business details for manual owner review. Do not
              enter ID numbers, bank details or personal documents.
            </Text>
            {["Not submitted", "Needs changes"].includes(data.status) && (
              <>
                <TextInput
                  style={input}
                  placeholder="Registered business name"
                  accessibilityLabel="Registered business name"
                  maxLength={90}
                  value={business}
                  onChangeText={setBusiness}
                />
                <TextInput
                  style={input}
                  placeholder="Business country or region"
                  accessibilityLabel="Business country or region"
                  maxLength={60}
                  value={region}
                  onChangeText={setRegion}
                />
                {button("Submit for owner review", async () => {
                  if (!business.trim() || !region.trim())
                    throw Error("Complete both fields.");
                  Alert.alert(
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
            {data.counts && (
              <View style={input}>
                <Text style={{ fontWeight: "800" }}>Marketplace overview</Text>
                {[
                  "Products awaiting review",
                  "Open support tickets",
                  "Enabled reviewers",
                  "Seller checks pending",
                ].map((label, i) => (
                  <Text key={label} style={{ marginTop: 8 }}>
                    {label} · {data.counts[i]}
                  </Text>
                ))}
              </View>
            )}
            {data.checks?.map((x: any) => (
              <View key={x.version} style={{ gap: 9 }}>
                <Text style={{ fontWeight: "700" }}>
                  {x.business} · {x.region}
                </Text>
                <Text selectable>Seller UID · {x.id}</Text>
                {button("Confirm manual review", async () =>
                  Alert.alert(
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
            <Text>Manage access by verified account email</Text>
            <TextInput
              style={input}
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
            <Text>Commission & payout preview · no transfers</Text>
            <TextInput
              style={input}
              placeholder="Seller UID"
              placeholderTextColor="#676C70"
              autoCapitalize="none"
              value={seller}
              onChangeText={(v) => {
                choose(v);
                preview(null);
              }}
            />
            <TextInput
              style={input}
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
              <Text>
                Orders ₹{quote.gross} · Fee ₹{quote.fee} · Estimated payout ₹
                {quote.net} before taxes and refunds
              </Text>
            )}
            <Text>REVIEWER ACCESS</Text>
            {data.roles.map((x: any) => (
              <View key={x.id} style={input}>
                <Text>
                  {x.email || x.id} · {x.enabled ? "Enabled" : "Disabled"}
                </Text>
                {!!x.email &&
                  button(
                    x.enabled ? "Revoke review access" : "Grant review access",
                    async () =>
                      staffAction("reviewer", !x.enabled, x.email, x.id),
                  )}
              </View>
            ))}
            <Text>SUPPORT INBOX</Text>
            {data.tickets.map((x: any) =>
              button(
                x.status + " · " + x.id,
                async () =>
                  router.push({
                    pathname: "/store-tools",
                    params: { mode: "support", customer: x.id },
                  }),
                x.id,
              ),
            )}
            <Text>CUSTOMER REVIEWS</Text>
            {data.reviews.map((x: any) => (
              <View key={x.id} style={{ ...input, gap: 10 }}>
                <Text>
                  {x.product} · {x.rating}/5
                </Text>
                <Text>{x.text}</Text>
                {!!x.photo && (
                  <Image
                    style={{ height: 230 }}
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
            <Text>Decisions in the latest 200 events</Text>
            {Object.entries(totals).map(([name, n]) => (
              <Text key={name}>
                {name} · {n}
              </Text>
            ))}
            {data?.map((x: any, i: number) => (
              <Text style={input} key={i}>
                {x.action} {String(x.enabled ?? "")} · {x.target}
                {"\n"}
                {x.actor} · {x.at}
              </Text>
            ))}
          </>
        )}
        {mode === "support" &&
          data?.map((m: any, i: number) => (
            <Text
              key={i}
              selectable
              style={{
                ...input,
                backgroundColor: m.mine ? "#D8F3E4" : "white",
              }}
            >
              {m.mine ? "You" : "Reply"} · {m.text}
            </Text>
          ))}
        {mode === "rate" && (
          <>
            <View style={{ flexDirection: "row" }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  accessibilityLabel={n + " stars"}
                  onPress={() => rate(n)}
                >
                  <Text
                    style={{
                      fontSize: 34,
                      padding: 5,
                      color: n <= stars ? "#925800" : "#777",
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
            {upload("Store logo", image, attach)}
            {upload("Store banner", banner, cover)}
          </>
        )}
        {["support", "rate", "store"].includes(mode) && (
          <>
            {!!orderTag && <Text style={{fontWeight:"700"}}>Report issue · Order {order}</Text>}
            <TextInput
              multiline
              style={{ ...input, minHeight: 100 }}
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
                  await market(
                    "support",
                    customer ? { customer, text } : { text: orderTag + text.trim() },
                  );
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
                else
                  await market("saveStore", {
                    description: text,
                    logo: image,
                    banner,
                  });
                Alert.alert(
                  mode === "rate" ? "Submitted for moderation" : "Store saved",
                );
                router.back();
              },
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

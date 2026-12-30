"use client";
import React, {useEffect, useState} from "react";
import {collection, onSnapshot, query, where, runTransaction, serverTimestamp,
  type Firestore, type QueryDocumentSnapshot} from "firebase/firestore";
import type {Auth} from "firebase/auth";
import {sizesForCategory, type Product} from "../../src/types/Product";

export const checks = [
  "All photos match the product",
  "Product name and category",
  "Price and discount",
  "Sizes and quantities",
  "Description and fit",
  "Seller identity",
  "No duplicate listing",
];
export function validProduct(p: Product) {
  return !!(
    p.name?.trim() &&
    p.category?.trim() &&
    p.ownerId &&
    p.image &&
    p.images?.length &&
    p.images[0] === p.image &&
    p.images.every((url) => url.startsWith("https://")) &&
    p.price > 0 &&
    Number.isFinite(p.price) &&
    Number(p.originalPrice) >= p.price &&
    sizesForCategory(p.category).every(
      (k) =>
        Number.isSafeInteger(p.stockBySize?.[k]) &&
        Number(p.stockBySize?.[k]) >= 0,
    ) &&
    sizesForCategory(p.category).reduce((n, k) => n + Number(p.stockBySize?.[k] ?? 0), 0) ===
      p.stock
  );
}

type Props = {db: Firestore; auth: Auth};
type Action = "Approved" | "Rejected";
const tabs = ["Pending", "Approved", "Rejected", "Changes requested"] as const;

export function decision(p: Product, action: Action, reason: string, checked: string[]) {
  if (p.status !== "Pending" || !["Pending","Approved"].includes(p.reviewState || ""))
    throw Error("Reopen the current submission.");
  const approve = action === "Approved";
  if (approve && (!checks.every(c => checked.includes(c)) || !validProduct(p)))
    throw Error("Verify all photos, listing details and size stock before approving.");
  if (!approve && (!reason.trim() || reason.length > 500))
    throw Error("Enter a rejection reason for the seller (1–500 characters).");
  return {reviewState: action, checksComplete: approve, reviewNote: approve ? "" : reason.trim(),
    status: approve ? (p.stock > 0 ? "Active" : "Out of Stock") : "Rejected"};
}

function Listing({db, auth, row}: Props & {row: QueryDocumentSnapshot}) {
  const p = row.data() as Product;
  const [checked, set] = useState<string[]>([]);
  const [reason, note] = useState("");
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  async function save(action: Action) {
    const user = auth.currentUser;
    if (!user || busy) return;
    lock(true);
    warn("");
    try {
      const update = decision(p, action, reason, checked);
      await runTransaction(db, async tx => {
        const current = await tx.get(row.ref);
        if (user !== auth.currentUser || !current.exists() ||
            JSON.stringify(current.data()) !== JSON.stringify(p))
          throw Error("Product changed. Review the latest submission.");
        tx.update(row.ref, {...update, reviewedBy: user.uid, reviewedAt: serverTimestamp()});
      });
    } catch (e) {
      warn(e instanceof Error ? e.message : "Review failed. Please retry.");
    } finally { lock(false); }
  }
  const photos = Array.from(new Set([p.image, ...(Array.isArray(p.images) ? p.images : [])]));
  return <details>
    <summary>{p.name} · {p.sellerName || p.ownerId} · ₹{p.price}</summary>
    <p>Seller ID {p.ownerId} · {p.category} · Original ₹{p.originalPrice ?? p.price}</p>
    <p>{p.description}</p>
    {photos.map((url,i) => typeof url === "string" && url.startsWith("https://") &&
      <a key={url} href={url} target="_blank" rel="noopener noreferrer">
        <img src={url} alt={p.name + " photo " + (i+1)} width={120} loading="lazy" referrerPolicy="no-referrer"/>
      </a>)}
    <p>Stock {p.stock} · {sizesForCategory(p.category).map(k => k + ": " + (p.stockBySize?.[k] ?? "—")).join(" · ")}</p>
    {p.chestBySizeInches && <p>Chest (inches) {Object.entries(p.chestBySizeInches).map(([k,v]) => k+" "+v).join(" · ")}</p>}
    {p.status === "Pending" ? <fieldset disabled={busy}>
      <legend>Verify listing</legend>
      {checks.map(c => <div key={c}><label><input type="checkbox" checked={checked.includes(c)}
        onChange={e => set(e.target.checked ? [...checked,c] : checked.filter(x => x !== c))}/>{c}</label></div>)}
      <label>Rejection reason for seller
        <textarea maxLength={500} value={reason} onChange={e => note(e.target.value)}/>
      </label>
      <button type="button" disabled={!checks.every(c => checked.includes(c))} onClick={() => save("Approved")}>Approve</button>
      <button type="button" disabled={!reason.trim()} onClick={() => save("Rejected")}>Reject</button>
      {error && <p role="alert">{error}</p>}
    </fieldset> : <>
      <p>{p.reviewState} · Reviewer {p.reviewedBy || "Unavailable"} · {row.get("reviewedAt")?.toDate?.().toLocaleString()}</p>
      {p.reviewNote && <p>Reason: {p.reviewNote}</p>}
    </>}
  </details>;
}

// Mount inside the verified owner or enabled reviewer route, keyed by uid.
export function SellerProductReviews({db, auth}: Props) {
  const [tab, select] = useState<typeof tabs[number]>("Pending");
  const [rows, show] = useState<QueryDocumentSnapshot[]>([]);
  const [message, say] = useState("Loading…");
  useEffect(() => {
    show([]);
    say("Loading…");
    return onSnapshot(query(collection(db,"products"),
      where(tab === "Pending" ? "status" : "reviewState", "==", tab)), snap => {
        const list = snap.docs.filter(d => tab === "Pending" || d.get("status") !== "Pending");
        show(list);
        say(list.length ? "" : "No products in this view.");
      }, () => {show([]); say("Cannot load products. Check reviewer access and connection.");});
  }, [db, tab]);
  return <section>
    <h2>Seller product reviews</h2>
    {tabs.map(t => <button key={t} type="button" aria-pressed={tab === t}
      onClick={() => {if (tab !== t) {show([]); select(t);}}}>{t}</button>)}
    <p role="status">{message}</p>
    {rows.map(row => <Listing key={row.id + JSON.stringify(row.data())} row={row} db={db} auth={auth}/>)}
  </section>;
}

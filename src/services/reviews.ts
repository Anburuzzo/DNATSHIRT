import {
  doc,
  runTransaction,
  serverTimestamp,
  collection,
  onSnapshot,
  query,
  where,
  getDocFromServer,
} from "firebase/firestore";
import { useEffect, useState, useContext } from "react";
import { auth, db } from "../config/firebase";
import { AuthContext } from "../context/AuthContext";
import { isApprovedAdminEmail } from "../config/accountRoles";
import { sizesForCategory, type Product } from "../types/Product";

export const checks = [
  "All photos match the product",
  "Product name and category",
  "Price and discount",
  "Sizes and quantities",
  "Description and fit",
  "Seller identity",
  "No duplicate listing",
];
export type Decision = "Approved" | "Rejected" | "Changes requested";
export function useReviewerState(){
 const {user}=useContext(AuthContext)
 const [attempt,retry]=useState(0)
 const [state,set]=useState({uid:"",status:"checking"})
 useEffect(()=>{
 if(!user)return
 const update=(status:string)=>set({uid:user.uid,status})
 if(user.emailVerified&&isApprovedAdminEmail(user.email)){update("allowed");return}
 update("checking")
 const timer=setTimeout(()=>update("offline"),10000)
 const stop=onSnapshot(doc(db,"productReviewers",user.uid),{includeMetadataChanges:true},s=>{
 if(s.metadata.fromCache)return
 clearTimeout(timer)
 update(s.data()?.enabled===true?"allowed":"denied")
 },()=>{clearTimeout(timer);update("offline")})
 return ()=>{clearTimeout(timer);stop()}
 },[user,attempt])
 const status=user?.uid===state.uid?state.status:"checking"
 return {allowed:status==="allowed",status,retry:()=>retry(v=>v+1)}
}
export function watchPending(
  receive: (p: Product[]) => void,
  fail: () => void,
) {
  return onSnapshot(
    query(collection(db, "products"), where("status", "==", "Pending")),
    (s) => receive(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Product)),
    fail,
  );
}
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
export async function decide(
  p: Product,
  decision: Decision,
  reason: string,
  verified: boolean[],
) {
  const u = auth.currentUser;
  if (!u) throw Error("Another reviewer must review this listing.");
  // A verified approved admin may approve their own listing (the store
  // owner is often the only reviewer); other reviewers still cannot
  // review their own products.
  const admin = !!(u.emailVerified && isApprovedAdminEmail(u.email));
  if (u.uid === p.ownerId && !admin)
    throw Error("Another reviewer must review this listing.");
  const approve = decision === "Approved";
  if (approve && (!validProduct(p) || !checks.every((_, i) => verified[i])))
    throw Error("Complete all checks on a valid listing.");
  if (!approve && !reason.trim())
    throw Error("Tell the seller what needs to change.");
  const ref = doc(db, "products", p.id);
  await runTransaction(db, async (tx) => {
    if (!admin) {
      const membership = await tx.get(doc(db, "productReviewers", u.uid));
      if (membership.data()?.enabled !== true)
        throw Error("Reviewer access required.");
    }
    const current = (await tx.get(ref)).data();
    if (
      !current ||
      current.status !== "Pending" ||
      // Also allow re-approving a stuck listing: reviewState already
      // Approved but status never moved to Active, so it never went live.
      !(current.reviewState === "Pending" || (approve && current.reviewState === "Approved")) ||
      [
        "name",
        "category",
        "price",
        "originalPrice",
        "description",
        "image",
        "images",
        "sellerName",
        "chestBySizeInches",
      ].some(
        (key) =>
          JSON.stringify(current[key]) !==
          JSON.stringify(p[key as keyof Product]),
      ) ||
      current.ownerId !== p.ownerId ||
      current.submissionId !== p.submissionId ||
      current.stock !== p.stock ||
      JSON.stringify(sizesForCategory(p.category).map((k) => current.stockBySize?.[k])) !==
        JSON.stringify(sizesForCategory(p.category).map((k) => p.stockBySize?.[k]))
    )
      throw Error("Listing changed. Reopen it before reviewing.");
    tx.update(ref, {
      status: approve ? (p.stock > 0 ? "Active" : "Out of Stock") : decision,
      reviewState: decision,
      reviewNote: approve ? "" : reason.trim(),
      reviewedBy: u.uid,
      reviewedAt: serverTimestamp(),
      checksComplete: approve,
    });
  });
}
export async function checkCart(items: CartLine[]){
 const demand=groupDemand(items)
 await Promise.all([...demand].map(async ([id,lines])=>{
 const p=(await getDocFromServer(doc(db,"products",id))).data()
 validateListing(p,lines)
 }))
}
import {groupDemand,validateListing,type CartLine} from "./inventory"

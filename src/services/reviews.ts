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
import { PRODUCT_SIZES, type Product } from "../types/Product";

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
export function useReviewer() {
  const { user } = useContext(AuthContext);
  const [allowed, setAllowed] = useState("");
  useEffect(() => {
    setAllowed("");
    if (!user) return;
    if (user.emailVerified && isApprovedAdminEmail(user.email)) {
      setAllowed(user.uid);
      return;
    }
    return onSnapshot(
      doc(db, "productReviewers", user.uid),
      { includeMetadataChanges: true },
      (s) =>
        setAllowed(
          !s.metadata.fromCache && s.data()?.enabled === true ? user.uid : "",
        ),
      () => setAllowed(""),
    );
  }, [user]);
  return !!user && allowed === user.uid;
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
    PRODUCT_SIZES.every(
      (k) =>
        Number.isSafeInteger(p.stockBySize?.[k]) &&
        Number(p.stockBySize?.[k]) >= 0,
    ) &&
    PRODUCT_SIZES.reduce((n, k) => n + Number(p.stockBySize?.[k]), 0) ===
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
  if (!u || u.uid === p.ownerId)
    throw Error("Another reviewer must review this listing.");
  const approve = decision === "Approved";
  if (approve && (!validProduct(p) || !checks.every((_, i) => verified[i])))
    throw Error("Complete all checks on a valid listing.");
  if (!approve && !reason.trim())
    throw Error("Tell the seller what needs to change.");
  const ref = doc(db, "products", p.id);
  await runTransaction(db, async (tx) => {
    if (!(u.emailVerified && isApprovedAdminEmail(u.email))) {
      const membership = await tx.get(doc(db, "productReviewers", u.uid));
      if (membership.data()?.enabled !== true)
        throw Error("Reviewer access required.");
    }
    const current = (await tx.get(ref)).data();
    if (
      !current ||
      current.status !== "Pending" ||
      current.reviewState !== "Pending" ||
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
      JSON.stringify(PRODUCT_SIZES.map((k) => current.stockBySize?.[k])) !==
        JSON.stringify(PRODUCT_SIZES.map((k) => p.stockBySize?.[k]))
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
export async function checkCart(items: { id: string; price: number }[]) {
  await Promise.all(
    items.map(async (item) => {
      const p = (await getDocFromServer(doc(db, "products", item.id))).data();
      if (
        !p ||
        p.status !== "Active" ||
        (p.reviewState && p.reviewState !== "Approved") ||
        Number(item.price) !== Number(p.price)
      )
        throw Error("A listing changed or is unavailable. Refresh your cart.");
    }),
  );
}

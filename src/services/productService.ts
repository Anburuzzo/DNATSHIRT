import {
  collection,
  getDocs,
  deleteDoc,
  doc,
  documentId,
  addDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "../config/firebase";
import { Product } from "../types/Product";
import { approvedLiveStatus, productLiveState } from "./productLiveState";
import { canManageProduct, isStoreOwnerUser, scopeManageableProducts } from "./productScope";

function isVerifiedAdmin() {
  return isStoreOwnerUser(auth.currentUser);
}

async function submission(product:Partial<Product>,existing?:Product){
 const editorId=productOwnerId()
 // Editing keeps the original seller as owner (owner editing a seller
 // product must not take it over); new products belong to the editor.
 const ownerId=existing?.ownerId||editorId
 const seller=existing?null:await getDoc(doc(db,"sellerConversations",ownerId)).catch(()=>null)
 // Verified approved admins (the store owner) go live immediately; other
 // sellers wait for staff review as before.
 const admin=isVerifiedAdmin()
 if(existing&&existing.ownerId!==editorId){
   // Owner editing a seller product: keep its review state (a Pending
   // listing still needs review); only stock-driven live status moves.
   const wasLive=existing.status==="Active"||existing.status==="Out of Stock"
   // Approved listings go (back) live on owner edit, even if status was
   // stuck at Pending; unapproved listings keep waiting for review.
   const status=wasLive||existing.reviewState==="Approved"?approvedLiveStatus(product.stock):existing.status
   return {...product,ownerId,sellerName:existing.sellerName||"",sellerEmail:existing.sellerEmail||"",status,reviewState:existing.reviewState,checksComplete:existing.checksComplete,submissionId:doc(collection(db,"products")).id,reviewNote:existing.reviewNote||"",reviewedBy:existing.reviewedBy??null,reviewedAt:existing.reviewedAt??null}
 }
 const live=productLiveState(admin,product.stock)
 return {...product,ownerId,sellerName:seller?.data()?.shopName||"",sellerEmail:auth.currentUser?.email||"",...live,submissionId:doc(collection(db,"products")).id,reviewNote:"",reviewedBy:admin?ownerId:null,reviewedAt:admin?serverTimestamp():null}
}
function productOwnerId() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in again before managing products.");
  return uid;
}

export async function getProducts(): Promise<Product[]> {
  const products = collection(db, "products");
  const snapshot = await getDocs(query(products, where("ownerId", "==", productOwnerId())));
  return snapshot.docs.map(toProduct);
}

// Manage view for admin/seller screens: the store owner sees every
// seller's products (including Pending); a seller sees ONLY their own.
// (Previously this returned all products to any seller with an admin
// claim, so e.g. Luxe Studio saw the owner's DNA products.)
export async function getManageableProducts(): Promise<Product[]> {
  const uid = productOwnerId();
  if (!isVerifiedAdmin()) return getProducts();
  const snapshot = await getDocs(collection(db, "products"));
  return scopeManageableProducts(snapshot.docs.map(toProduct), uid, true);
}

const hasAvailableStock = (product: Product) => {
  if (product.reviewState && product.reviewState!=="Approved") return false;
  if (product.stockBySize && Object.keys(product.stockBySize).length > 0) return Object.values(product.stockBySize).some((value) => Number(value) > 0);
  return Number(product.stock) > 0;
};

const toProduct = (item: { id: string; data: () => Record<string, unknown> }) => ({ ...item.data(), id: item.id }) as Product;

function availableProductsQuery(ownerId?: string) {
  const products = collection(db, "products");
  const active = where("status", "==", "Active");
  return ownerId ? query(products, active, where("ownerId", "==", ownerId)) : query(products, active);
}

export async function getAvailableProducts(ownerId?: string): Promise<Product[]> {
  const snapshot = await getDocs(availableProductsQuery(ownerId));
  return snapshot.docs.map(toProduct).filter(hasAvailableStock);
}

export const watchAvailableProducts = (onProducts: (products: Product[]) => void, onError?: (error: Error) => void, ownerId?: string) => onSnapshot(
  availableProductsQuery(ownerId),
  (snapshot) => onProducts(snapshot.docs.map(toProduct).filter(hasAvailableStock)),
  (error) => onError?.(error),
);

export const watchStoreProduct = (
  id: string,
  onProduct: (product: Product | null, fromCache: boolean) => void,
  onError: (error: Error) => void,
) => onSnapshot(
  query(collection(db, "products"), where("status", "==", "Active"), where(documentId(), "==", id)),
  { includeMetadataChanges: true },
  (snapshot) => onProduct(snapshot.empty || !hasAvailableStock(toProduct(snapshot.docs[0])) ? null : toProduct(snapshot.docs[0]), snapshot.metadata.fromCache),
  onError,
);

export const deleteProduct =
  async (productId: string) => {
    const existing = await getDoc(doc(db, "products", productId));
    if (!existing.exists()) return;
    if (!canManageProduct(existing.data().ownerId, auth.currentUser?.uid, isVerifiedAdmin())) {
      throw new Error("You can only delete your own products.");
    }
    await deleteDoc(
      doc(
        db,
        "products",
        productId
      )
    );
  };

  export const addProduct =
  async (product: any) => {

    const data = await submission(product);
    await addDoc(
      collection(db, "products"),
      data
    );
    return data.status;
  };

  export const getProductById =
  async (id: string): Promise<Product | null> => {

    const snapshot =
      await getDoc(
        doc(db, "products", id)
      );

    if (!snapshot.exists()) {
      return null;
    }

    if (!canManageProduct(snapshot.data().ownerId, productOwnerId(), isVerifiedAdmin())) return null;
    return {
  id: snapshot.id,
  ...(snapshot.data() as Omit<Product, "id">),
};
  };

export const updateProduct =
  async (
    id: string,
    product: any
  ) => {

    const existingSnap = await getDoc(doc(db, "products", id));
    if (!existingSnap.exists()) throw new Error("Product not found.");
    const existing = { ...existingSnap.data(), id } as Product;
    if (!canManageProduct(existing.ownerId, auth.currentUser?.uid, isVerifiedAdmin())) {
      throw new Error("You can only edit your own products.");
    }
    const data = await submission(product, existing);
    await updateDoc(
      doc(db, "products", id),
      data
    );
    return data.status;
  };

  export const reduceProductStock = async (
  productId: string,
  quantity: number
) => {
  const productRef = doc(db, "products", productId);

  const snapshot = await getDoc(productRef);

  if (!snapshot.exists()) {
    return;
  }

  const product = snapshot.data();

  const currentStock = Number(product.stock || 0);

  const newStock = Math.max(
    currentStock - quantity,
    0
  );

  await updateDoc(productRef, {
    stock: newStock,
  });
};


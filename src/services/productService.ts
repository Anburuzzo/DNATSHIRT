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
import { isApprovedAdminEmail } from "../config/accountRoles";
import { productLiveState } from "./productLiveState";

function isVerifiedAdmin() {
  const user = auth.currentUser;
  return !!(user?.emailVerified && isApprovedAdminEmail(user.email));
}

async function submission(product:Partial<Product>){
 const ownerId=productOwnerId()
 const seller=await getDoc(doc(db,"sellerConversations",ownerId)).catch(()=>null)
 // Verified approved admins (the store owner) go live immediately; other
 // sellers wait for staff review as before.
 const admin=isVerifiedAdmin()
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

// Owner/admin view: every seller's products, including Pending ones waiting
// for staff review. Firestore rules must allow admin/reviewer reads.
export async function getAllProducts(): Promise<Product[]> {
  const snapshot = await getDocs(collection(db, "products"));
  return snapshot.docs.map(toProduct);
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

    if (snapshot.data().ownerId !== productOwnerId()) return null;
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

    const data = await submission(product);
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


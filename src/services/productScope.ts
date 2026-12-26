// Who may see/manage which products in seller/admin screens.
// Store owner (verified approved admin email) manages every seller's
// products; a seller manages only their own. Pure helpers for tests;
// productService applies them to Firestore queries and writes.
import { isApprovedAdminEmail } from "../config/accountRoles";

export function isStoreOwnerUser(
  user?: { email?: string | null; emailVerified?: boolean } | null,
): boolean {
  return !!(user?.emailVerified && isApprovedAdminEmail(user.email));
}

export function canManageProduct(
  productOwnerId: string | undefined,
  uid: string | undefined,
  isStoreOwner: boolean,
): boolean {
  if (!uid) return false;
  return isStoreOwner || productOwnerId === uid;
}

export function scopeManageableProducts<T extends { ownerId?: string }>(
  products: T[],
  uid: string | undefined,
  isStoreOwner: boolean,
): T[] {
  if (isStoreOwner) return products;
  if (!uid) return [];
  return products.filter((p) => p.ownerId === uid);
}


// Storefront queries still require active stock. Only seller accounts
// narrow that public catalogue to their own listings.
export function storefrontSellerId(
  accountType: string,
  user?: { uid: string; email?: string | null; emailVerified?: boolean } | null,
): string | undefined {
  return accountType === "admin" && !isStoreOwnerUser(user) ? user?.uid : undefined;
}

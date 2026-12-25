
/** Clothing sizes (existing behaviour). */
export const PRODUCT_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "XXXL",
] as const;

/** Shoe sizes, used when the category is Shoes/footwear. */
export const SHOE_SIZES = [
  "UK 6",
  "UK 7",
  "UK 8",
  "UK 9",
  "UK 10",
  "UK 11",
] as const;

export const ALL_PRODUCT_SIZES = [...PRODUCT_SIZES, ...SHOE_SIZES] as const;

export type ClothingSize = (typeof PRODUCT_SIZES)[number];
export type ShoeSize = (typeof SHOE_SIZES)[number];
export type ProductSize = (typeof ALL_PRODUCT_SIZES)[number];

export type StockBySize = Partial<Record<ProductSize, number>>;

export const isShoeCategory = (category?: string | null) =>
  /shoe|footwear|sneaker/i.test(category || "");

/** Sizes to show for a category: shoe sizes for Shoes, clothing otherwise. */
export const sizesForCategory = (
  category?: string | null,
): readonly ProductSize[] =>
  isShoeCategory(category) ? SHOE_SIZES : PRODUCT_SIZES;

export interface Product {
  id: string;
  ownerId?: string;

  name: string;

  price: number;

  // Original/actual price before any offer. `price` remains the charged price.
  originalPrice?: number;

  category: string;

  // Main / thumbnail image (existing compatibility)
  image: string;

  // Multiple product images: Front, Back, Side etc.
  images?: string[];

  description?: string;

  // Existing stock field – old product compatibility
  stock: number;

  // New size-wise stock
  stockBySize?: StockBySize;
  chestBySizeInches?: Partial<Record<ClothingSize, number>>;

  status: "Active" | "Out of Stock" | "Pending" | "Rejected" | "Changes requested";
  reviewState?: "Pending" | "Approved" | "Rejected" | "Changes requested";
  reviewNote?: string;
  checksComplete?: boolean;
  reviewedBy?: string | null;
  reviewedAt?: unknown;
  submissionId?: string;
  sellerName?: string;
  sellerEmail?: string;

  createdAt?: string;
}


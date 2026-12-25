
export const PRODUCT_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "XXXL",
] as const;

export type ProductSize = (typeof PRODUCT_SIZES)[number];

export type StockBySize = Record<ProductSize, number>;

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
  chestBySizeInches?: Partial<Record<ProductSize, number>>;

  status: "Active" | "Out of Stock" | "Pending" | "Rejected" | "Changes requested";
  reviewState?: "Pending" | "Approved" | "Rejected" | "Changes requested";
  reviewNote?: string;
  submissionId?: string;
  sellerName?: string;
  sellerEmail?: string;

  createdAt?: string;
}


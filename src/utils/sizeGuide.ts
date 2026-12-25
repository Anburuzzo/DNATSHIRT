import type { ProductSize } from "../types/Product";

/** Standard garment chest measurements (inches) used when a product
 *  has no seller-provided chestBySizeInches values. */
export const STANDARD_CHEST_INCHES: Array<{ size: ProductSize; garment: number; fits: string }> = [
  { size: "XS", garment: 36, fits: "32–34" },
  { size: "S", garment: 38, fits: "34–36" },
  { size: "M", garment: 40, fits: "38–40" },
  { size: "L", garment: 42, fits: "40–42" },
  { size: "XL", garment: 44, fits: "42–44" },
  { size: "XXL", garment: 46, fits: "44–46" },
  { size: "XXXL", garment: 48, fits: "46–48" },
];

/** Standard shoe size conversion (men's). Foot length in cm. */
export const SHOE_SIZE_CHART: Array<{ uk: string; us: string; eu: string; cm: string }> = [
  { uk: "UK 6", us: "US 7", eu: "EU 40", cm: "25.0" },
  { uk: "UK 7", us: "US 8", eu: "EU 41", cm: "25.7" },
  { uk: "UK 8", us: "US 9", eu: "EU 42", cm: "26.0" },
  { uk: "UK 9", us: "US 10", eu: "EU 43", cm: "27.0" },
  { uk: "UK 10", us: "US 11", eu: "EU 44", cm: "27.9" },
  { uk: "UK 11", us: "US 12", eu: "EU 45", cm: "28.6" },
];

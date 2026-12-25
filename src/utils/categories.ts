/** Category helpers: categories are stored on each product, and category
 *  lists are derived from products + the built-in list, so a new category
 *  typed while adding a product appears everywhere once it is saved. */

export const MAX_CATEGORY_LENGTH = 30;

/** Trim/collapse spaces and reuse existing spelling for duplicates
 *  (case-insensitive), e.g. " shoes " -> "Shoes". Returns "" if invalid. */
export function normalizeCategory(
  input: string,
  existing: readonly string[] = [],
): string {
  const cleaned = (input || "").trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > MAX_CATEGORY_LENGTH) return "";
  const match = existing.find(
    (c) => c.trim().toLowerCase() === cleaned.toLowerCase(),
  );
  return match ? match.trim() : cleaned;
}

/** Built-in categories first, then any custom ones found on products. */
export function mergeCategories(
  builtIn: readonly string[],
  fromProducts: Array<string | undefined | null>,
): string[] {
  const out: string[] = [];
  for (const raw of [...builtIn, ...fromProducts]) {
    const name = normalizeCategory(raw || "", out);
    if (name && !out.some((c) => c.toLowerCase() === name.toLowerCase()))
      out.push(name);
  }
  return out;
}

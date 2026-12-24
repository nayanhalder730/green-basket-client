export interface AboutStatProduct {
  category?: string | null;
}

export interface AboutStats {
  products: number | null;
  categories: number | null;
  stores: number | null;
}

export interface DeriveAboutStatsInput {
  products?: readonly AboutStatProduct[] | null;
  totalProducts?: unknown;
  totalProductPages?: unknown;
  storeCount?: unknown;
}

/**
 * Converts an API count into a safe non-negative integer. Anything missing,
 * malformed, or negative becomes null so the page can omit it rather than show
 * a misleading figure.
 */
export function toNonNegativeInteger(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }

  return Math.floor(value);
}

/**
 * Derives the About page's live marketplace figures from public API payloads.
 * Category count is only returned when the fetched product page contains the
 * complete active catalogue; otherwise it is omitted so a partial count is
 * never presented as the total.
 */
export function deriveAboutStats({
  products,
  totalProducts,
  totalProductPages,
  storeCount,
}: DeriveAboutStatsInput): AboutStats {
  const productTotal = toNonNegativeInteger(totalProducts);
  const productPages = toNonNegativeInteger(totalProductPages);
  const stores = toNonNegativeInteger(storeCount);

  let categories: number | null = null;
  const hasCompleteCatalogue =
    productTotal !== null &&
    productPages !== null &&
    (productPages === 1 || (productTotal === 0 && productPages === 0));

  if (hasCompleteCatalogue) {
    const categoryNames = new Set<string>();

    for (const product of products ?? []) {
      const category =
        typeof product?.category === "string"
          ? product.category.trim().toLowerCase()
          : "";

      if (category) {
        categoryNames.add(category);
      }
    }

    categories = categoryNames.size;
  }

  return {
    products: productTotal,
    categories,
    stores,
  };
}

export function hasAnyAboutStat(stats: AboutStats): boolean {
  return (
    stats.products !== null ||
    stats.categories !== null ||
    stats.stores !== null
  );
}

export function formatAboutStat(value: number): string {
  const safeValue = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return new Intl.NumberFormat("en-US").format(safeValue);
}

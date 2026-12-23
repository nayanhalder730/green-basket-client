import type { Product } from "./product-types";

export interface HeroProductImage {
  product: Product;
  src: string;
}

export type DiscountedProduct = Product & { discountPrice: number };

export interface HomepageCategoryPreview {
  category: string;
  image: string | null;
}

export function selectFeaturedProducts(
  products: readonly Product[],
  limit = 4
): Product[] {
  return products.filter((product) => product.isFeatured).slice(0, limit);
}

export function isDiscountedProduct(
  product: Pick<Product, "price" | "discountPrice">
): boolean {
  return (
    Number.isFinite(product.price) &&
    product.price > 0 &&
    product.discountPrice !== null &&
    Number.isFinite(product.discountPrice) &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price
  );
}

export function getDiscountPercentage(
  product: Pick<Product, "price" | "discountPrice">
): number | null {
  if (!isDiscountedProduct(product) || product.discountPrice === null) {
    return null;
  }
  return Number(
    (((product.price - product.discountPrice) / product.price) * 100).toFixed(1)
  );
}

export function selectDiscountedProducts(
  products: readonly Product[],
  limit = 3
): DiscountedProduct[] {
  return products
    .filter(
      (product): product is DiscountedProduct =>
        isDiscountedProduct(product) && product.discountPrice !== null
    )
    .slice(0, limit);
}

export function getHomepageCategories(
  products: readonly Product[]
): string[] {
  return [
    ...new Set(
      products
        .map((product) => product.category.trim())
        .filter((category) => category.length > 0)
    ),
  ].sort((left, right) => left.localeCompare(right));
}

export function getHomepageCategoryPreviews(
  products: readonly Product[],
  limit = 6
): HomepageCategoryPreview[] {
  return getHomepageCategories(products)
    .slice(0, limit)
    .map((category) => {
      const representative = products.find(
        (product) => product.category.trim() === category
      );
      return {
        category,
        image:
          representative?.images.find(
            (image) => typeof image === "string" && image.trim().length > 0
          ) ?? null,
      };
    });
}

const FRESH_COLLECTION_TERMS =
  /\b(fresh|fruit|fruits|vegetable|vegetables|produce|dairy|egg|eggs|organic|healthy|health)\b/i;

export function selectFreshCollectionProducts(
  products: readonly Product[],
  limit = 4
): Product[] {
  return products
    .filter((product) =>
      FRESH_COLLECTION_TERMS.test(
        `${product.category} ${product.brand ?? ""} ${product.description ?? ""}`
      )
    )
    .slice(0, limit);
}

export function buildCategoryHref(category: string): string {
  const normalized = category.trim();
  return normalized
    ? `/shop?category=${encodeURIComponent(normalized)}`
    : "/shop";
}

export function selectHeroProductImages(
  products: readonly Product[],
  limit = 3
): HeroProductImage[] {
  const seenImages = new Set<string>();
  const selected: HeroProductImage[] = [];

  for (const product of products) {
    const src = product.images.find(
      (image) => typeof image === "string" && image.trim().length > 0
    );
    if (!src || seenImages.has(src)) continue;
    seenImages.add(src);
    selected.push({ product, src });
    if (selected.length === limit) break;
  }

  return selected;
}

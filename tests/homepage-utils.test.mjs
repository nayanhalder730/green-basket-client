import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCategoryHref,
  getDiscountPercentage,
  getHomepageCategories,
  getHomepageCategoryPreviews,
  isDiscountedProduct,
  selectDiscountedProducts,
  selectFeaturedProducts,
  selectFreshCollectionProducts,
  selectHeroProductImages,
} from "../lib/homepage-utils.ts";

function product(overrides = {}) {
  return {
    id: "507f1f77bcf86cd799439011",
    name: "Catalogue item",
    price: 10,
    discountPrice: null,
    category: "fresh fruit",
    images: [],
    isFeatured: false,
    ...overrides,
  };
}

test("featured selection only returns API products marked featured and respects its limit", () => {
  const products = [
    product({ id: "first", isFeatured: false }),
    product({ id: "second", isFeatured: true }),
    product({ id: "third", isFeatured: true }),
  ];

  assert.deepEqual(
    selectFeaturedProducts(products, 1).map((item) => item.id),
    ["second"]
  );
  assert.deepEqual(
    selectFeaturedProducts(products).map((item) => item.id),
    ["second", "third"]
  );
  assert.deepEqual(selectFeaturedProducts([]), []);
});

test("discount selection and percentage reject invalid or non-reduced prices", () => {
  const valid = product({ price: 12, discountPrice: 9 });
  assert.equal(isDiscountedProduct(valid), true);
  assert.equal(getDiscountPercentage(valid), 25);
  assert.deepEqual(selectDiscountedProducts([valid]).map((item) => item.id), [
    valid.id,
  ]);

  for (const invalid of [
    product({ price: 0, discountPrice: 0 }),
    product({ price: 10, discountPrice: null }),
    product({ price: 10, discountPrice: 10 }),
    product({ price: 10, discountPrice: 11 }),
    product({ price: 10, discountPrice: -1 }),
    product({ price: Number.NaN, discountPrice: 2 }),
    product({ price: 10, discountPrice: Number.POSITIVE_INFINITY }),
  ]) {
    assert.equal(isDiscountedProduct(invalid), false);
    assert.equal(getDiscountPercentage(invalid), null);
  }
  assert.deepEqual(selectDiscountedProducts([]), []);
});

test("homepage categories and links come only from catalog values", () => {
  assert.deepEqual(
    getHomepageCategories([
      product({ category: "vegetables" }),
      product({ category: "fresh fruit" }),
      product({ category: "vegetables" }),
      product({ category: "" }),
    ]),
    ["fresh fruit", "vegetables"]
  );
  assert.equal(
    buildCategoryHref("fresh fruit & herbs"),
    "/shop?category=fresh%20fruit%20%26%20herbs"
  );
  assert.deepEqual(getHomepageCategories([]), []);
  assert.equal(buildCategoryHref(" "), "/shop");
});

test("category previews use real category product imagery and preserve missing images", () => {
  const previews = getHomepageCategoryPreviews([
    product({ category: "fruit", images: ["https://images.test/apple.jpg"] }),
    product({ category: "vegetables", images: [] }),
    product({ category: "fruit", images: ["https://images.test/pear.jpg"] }),
  ]);

  assert.deepEqual(previews, [
    { category: "fruit", image: "https://images.test/apple.jpg" },
    { category: "vegetables", image: null },
  ]);
  assert.deepEqual(getHomepageCategoryPreviews([], 6), []);
});

test("fresh collection only selects products whose live text supports the grouping", () => {
  const products = [
    product({ id: "produce", category: "fresh vegetables" }),
    product({ id: "organic", brand: "Organic Valley" }),
    product({ id: "misc", category: "household" }),
  ];
  assert.deepEqual(
    selectFreshCollectionProducts(products).map(({ id }) => id),
    ["produce", "organic"]
  );
  assert.deepEqual(selectFreshCollectionProducts(products, 1).map(({ id }) => id), ["produce"]);
});

test("hero image selection avoids missing and duplicate product imagery", () => {
  const first = product({ id: "first", images: ["https://images.test/one.jpg"] });
  const duplicate = product({
    id: "duplicate",
    images: ["https://images.test/one.jpg"],
  });
  const second = product({ id: "second", images: ["https://images.test/two.jpg"] });

  assert.deepEqual(
    selectHeroProductImages([
      product({ id: "no-image" }),
      first,
      duplicate,
      second,
    ]).map(({ product: item, src }) => [item.id, src]),
    [
      ["first", "https://images.test/one.jpg"],
      ["second", "https://images.test/two.jpg"],
    ]
  );
  assert.deepEqual(selectHeroProductImages([]), []);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

test("homepage sections use live catalogue data and existing shop routes", () => {
  const homepage = read("components/storefront/HomePageExperience.tsx");
  assert.match(homepage, /selectDiscountedProducts\(products, 3\)/);
  assert.match(homepage, /Flash sale &amp; today’s deals/);
  assert.match(homepage, /View all deals/);
  assert.match(homepage, /getHomepageCategoryPreviews\(products, 6\)/);
  assert.match(homepage, /href=\{buildCategoryHref\(category\)\}/);
  assert.match(homepage, /selectFreshCollectionProducts\(products, 4\)/);
  assert.match(homepage, /Sales rankings are not available in the current catalogue data/);
  assert.doesNotMatch(homepage, /countdown|setInterval\(/i);
});

test("product quick add calls the existing cart API and updates shared cart state", () => {
  const quickAdd = read("components/storefront/QuickAddToCartButton.tsx");
  assert.match(quickAdd, /cartApi\.addItem\(\{/);
  assert.match(quickAdd, /setCart\(cart\)/);
  assert.match(quickAdd, /getCartMutationErrorMessage\(error\)/);
  assert.match(quickAdd, /user\.role !== "customer"/);
  assert.match(quickAdd, /product\.stock > 0/);
});

test("fresh category and promotion art reuse verified product imagery", () => {
  const homepage = read("components/storefront/HomePageExperience.tsx");
  assert.match(homepage, /<ProductImage src=\{image\} alt=""/);
  assert.match(homepage, /<ProductImage src=\{product\.src\} alt=\{product\.product\.name\}/);
  assert.match(homepage, /This does not verify an organic certification/);
});

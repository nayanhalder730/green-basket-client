import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const productPage = await readFile(
  new URL("../components/storefront/ProductDetailExperience.tsx", import.meta.url),
  "utf8"
);
const checkoutPage = await readFile(
  new URL("../components/storefront/CheckoutExperience.tsx", import.meta.url),
  "utf8"
);
const productCard = await readFile(
  new URL("../components/storefront/ProductCard.tsx", import.meta.url),
  "utf8"
);
const productRoute = await readFile(
  new URL("../app/(storefront)/products/[id]/page.tsx", import.meta.url),
  "utf8"
);

test("product details expose responsive gallery, real availability, discount, and accessible purchase controls", () => {
  assert.match(productPage, /lg:h-\[calc\(100svh-76px\)\]/);
  assert.match(productPage, /lg:grid-cols-\[minmax\(0,1\.04fr\)_minmax\(0,0\.96fr\)\]/);
  assert.match(productPage, /new Set\(product\.images/);
  assert.match(productPage, /images\.slice\(0, 4\)/);
  assert.match(productPage, /fit="contain"/);
  assert.match(productPage, /product\.discountPrice !== null/);
  assert.match(productPage, /Only \$\{product\.stock\}/);
  assert.match(productPage, /aria-label="Decrease quantity"/);
  assert.match(productPage, /aria-label="Increase quantity"/);
  assert.match(productPage, /product\.stock/);
  assert.match(productPage, /discountPercent = discounted \? Math\.round/);
  assert.match(productPage, /Save \{discountPercent\}%/);
  assert.match(productPage, /Add to cart/);
  assert.match(productPage, /setCart\(cart\)/);
  assert.match(productPage, /addLock\.current/);
  assert.match(productPage, /Buy now/);
  assert.match(productPage, /router\.replace\(buildProductLoginUrl\(productId\)/);
});

test("product images support undistorted contain mode while retaining fallback rendering", async () => {
  const image = await readFile(
    new URL("../components/storefront/ProductImage.tsx", import.meta.url),
    "utf8"
  );
  assert.match(image, /fit === "contain" \? "object-contain" : "object-cover"/);
  assert.match(image, /imageUnavailable/);
  assert.match(image, /onError=\{\(\) =>/);
});

test("product image, name, and Details link all navigate with the API product ID", () => {
  assert.match(productCard, /href=\{`\/products\/\$\{product\.id\}`\}/);
  assert.match(productCard, /<h2[\s\S]*?<Link href=\{`\/products\/\$\{product\.id\}`\}/);
  assert.match(productCard, /<Link href=\{`\/products\/\$\{product\.id\}`\}[\s\S]*?Details/);
  assert.match(productRoute, /const \{ id \} = await params/);
  assert.match(productRoute, /productId=\{id\}/);
});

test("Buy Now checkout submits one selected product and explicitly preserves the existing cart", () => {
  assert.match(checkoutPage, /createBuyNowCodOrder/);
  assert.match(checkoutPage, /createBuyNowCheckoutSession/);
  assert.match(checkoutPage, /Only this product will be ordered\. Your existing basket stays unchanged\./);
  assert.match(checkoutPage, /directOrderMatches/);
});

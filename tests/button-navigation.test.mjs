import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (relative) =>
  readFile(new URL(`../${relative}`, import.meta.url), "utf8");

test("shared button links use native Next links and retain shared button variants", async () => {
  const button = await read("components/ui/button.tsx");
  assert.match(button, /function ButtonLink/);
  assert.match(button, /<Link[\s\S]*buttonVariants\(\{ variant, size, className \}\)/);
  assert.match(button, /export \{ Button, ButtonLink, buttonVariants \}/);
  assert.match(button, /<ButtonPrimitive[\s\S]*\{\.\.\.props\}/);
});

test("hero carousel navigation is a semantic link, not a button rendered as a link", async () => {
  const hero = await read("components/storefront/HeroCarousel.tsx");
  assert.match(hero, /<ButtonLink[\s\S]*href=\{slide\.primaryHref\}/);
  assert.doesNotMatch(hero, /render=\{<Link/);
  assert.match(hero, /<button[\s\S]*aria-label="Previous slide"/);
  assert.match(hero, /<button[\s\S]*aria-label="Next slide"/);
});

test("other navigational button compositions use ButtonLink instead of Base UI render links", async () => {
  const paths = [
    "components/storefront/HomePageExperience.tsx",
    "components/storefront/CheckoutExperience.tsx",
    "components/customer/CustomerOrderDetailExperience.tsx",
    "components/payments/PaymentReturnPage.tsx",
    "components/storefront/ProductDetailExperience.tsx",
  ];
  const sources = await Promise.all(paths.map(read));
  for (const source of sources) {
    assert.doesNotMatch(source, /render=\{<Link/);
  }
});

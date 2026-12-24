import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  deriveAboutStats,
  formatAboutStat,
  hasAnyAboutStat,
  toNonNegativeInteger,
} from "../lib/about-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

test("about stats count verified products, categories, and stores from a complete catalogue", () => {
  const stats = deriveAboutStats({
    products: [
      { category: " Fruits " },
      { category: "fruits" },
      { category: "Dairy & Eggs" },
      { category: "" },
      { category: null },
    ],
    totalProducts: 49,
    totalProductPages: 1,
    storeCount: 2,
  });

  assert.deepEqual(stats, { products: 49, categories: 2, stores: 2 });
  assert.equal(hasAnyAboutStat(stats), true);
});

test("about stats omit category totals for paginated catalogues and never invent missing figures", () => {
  const paginated = deriveAboutStats({
    products: [{ category: "Fruits" }, { category: "Bakery" }],
    totalProducts: 125,
    totalProductPages: 3,
    storeCount: 4,
  });

  assert.deepEqual(paginated, { products: 125, categories: null, stores: 4 });

  const unavailable = deriveAboutStats({
    products: null,
    totalProducts: undefined,
    totalProductPages: "2",
    storeCount: Number.NaN,
  });

  assert.deepEqual(unavailable, {
    products: null,
    categories: null,
    stores: null,
  });
  assert.equal(hasAnyAboutStat(unavailable), false);

  const emptyCatalogue = deriveAboutStats({
    products: [],
    totalProducts: 0,
    totalProductPages: 0,
    storeCount: 0,
  });
  assert.deepEqual(emptyCatalogue, { products: 0, categories: 0, stores: 0 });
});

test("about stat helpers sanitize values and format numbers consistently", () => {
  assert.equal(toNonNegativeInteger(49.9), 49);
  assert.equal(toNonNegativeInteger(-1), null);
  assert.equal(toNonNegativeInteger("49"), null);
  assert.equal(formatAboutStat(1200), "1,200");
  assert.equal(formatAboutStat(-5), "0");
});

test("about route keeps metadata in a server wrapper and renders the page experience", () => {
  const page = read("app/(storefront)/about/page.tsx");
  const experience = read("components/storefront/AboutPageExperience.tsx");

  assert.match(page, /export const metadata: Metadata/);
  assert.match(page, /title: "About GreenBasket/);
  assert.match(page, /AboutPageExperience/);
  assert.match(page, /<AboutPageExperience \/>/);
  assert.match(experience, /export function AboutPageExperience/);
});

test("about experience includes every required section, honest copy, and existing destinations", () => {
  const experience = read("components/storefront/AboutPageExperience.tsx");
  const text = experience.replace(/\s+/g, " ");

  for (const heading of [
    "Freshness, Quality",
    "Care in Every",
    "Basket.",
    "Our Story",
    "Our Shopping Experience",
    "Our Impact, In View",
    "Mission & Vision",
    "Our Mission",
    "Our Vision",
    "Our Core Values",
    "Freshness",
    "Quality",
    "Convenience",
    "Customer Trust",
    "Simplicity",
    "Continuous Improvement",
    "Why Choose GreenBasket",
    "Our Promise",
    "Make Every Basket",
    "Explore Products",
  ]) {
    assert.ok(text.includes(heading), `Expected About page copy: ${heading}`);
  }

  assert.match(text, /href="\/shop"[\s\S]*?Explore the shop/);
  assert.match(text, /href="\/contact"[\s\S]*?Get in touch/);
  assert.match(text, /href="\/shop"[\s\S]*?Explore Products/);
  assert.match(
    text,
    /GreenBasket does not independently certify product freshness or organic status/
  );
  assert.match(
    text,
    /Discover a simpler way to shop for your everyday grocery essentials\./
  );

  // No invented company history, testimonials, delivery promises, or fixed metrics.
  assert.doesNotMatch(text, /founded in|since 20\d\d|customers served|\d[\d,]*\+?\s+customers/i);
  assert.doesNotMatch(text, /same-day|guaranteed freshness|certified organic/i);
  assert.doesNotMatch(text, /testimonial/i);
});

test("about live figures use only public catalogue APIs with visible, reduced-motion-aware count-up", () => {
  const experience = read("components/storefront/AboutPageExperience.tsx");

  assert.match(experience, /productApi\.list\(\{ page: 1, limit: 60 \}/);
  assert.match(experience, /storeApi\.list\(/);
  assert.match(experience, /deriveAboutStats\(/);
  assert.match(experience, /Promise\.allSettled\(/);
  assert.match(experience, /IntersectionObserver/);
  assert.match(experience, /useReducedMotion\(\)/);
  assert.match(experience, /whileInView=/);
  assert.match(experience, /MotionReveal/);
  assert.match(experience, /motion-reduce:transition-none/);
  assert.match(experience, /FALLBACK_PRINCIPLES/);
  assert.doesNotMatch(experience, /setInterval\(/);
  assert.doesNotMatch(experience, /Customer Reach|Happy Customers|customers served/i);
});

test("about photography is stored locally, referenced with alt text, and has no remote image dependency", () => {
  const experience = read("components/storefront/AboutPageExperience.tsx");
  const assets = [
    "public/about/hero-produce.jpg",
    "public/about/story-flatlay.jpg",
    "public/about/story-market.jpg",
    "public/about/promise-stilllife.jpg",
  ];

  for (const asset of assets) {
    const absolute = path.join(root, asset);
    assert.equal(existsSync(absolute), true, `Missing local About asset: ${asset}`);
    assert.ok(statSync(absolute).size > 50_000, `Unexpectedly small image: ${asset}`);
    assert.match(experience, new RegExp(`/about/${path.basename(asset)}`));
  }

  assert.doesNotMatch(experience, /https?:\/\/images\.unsplash\.com/);
  assert.doesNotMatch(experience, /https?:\/\/images\.pexels\.com/);
  assert.match(experience, /<ProductImage[\s\S]*?alt="Neat rows of fresh peppers/);
  assert.match(experience, /<ProductImage[\s\S]*?alt="Fresh vegetables and fruit/);
  assert.match(experience, /<ProductImage[\s\S]*?alt="A market produce display/);
  assert.match(experience, /<ProductImage[\s\S]*?alt="A dark, editorial still life/);
});

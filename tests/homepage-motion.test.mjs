import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

test("Motion for React is declared at the installed 15.0.3 version", () => {
  const manifest = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  assert.equal(manifest.dependencies.motion, "^15.0.3");
  assert.equal(lock.packages["node_modules/motion"].version, "15.0.3");
});

test("homepage sections reveal once in view and honor reduced-motion preferences", () => {
  const reveal = read("components/storefront/MotionReveal.tsx");
  const homepage = read("components/storefront/HomePageExperience.tsx");

  assert.match(reveal, /from "motion\/react"/);
  assert.match(reveal, /useReducedMotion\(\)/);
  assert.match(reveal, /initial=\{prefersReducedMotion \? false/);
  assert.match(reveal, /whileInView=\{prefersReducedMotion \? undefined/);
  assert.match(reveal, /viewport=\{\{ once: true/);
  assert.match(homepage, /<MotionReveal delay=\{0\.04\}>[\s\S]*?<SpecialOffers/);
  assert.match(homepage, /<MotionReveal>[\s\S]*?<CategoryDiscovery/);
  assert.match(homepage, /<MotionReveal delay=\{0\.04\}>[\s\S]*?<FeaturedCollection/);
  assert.match(homepage, /<MotionReveal>[\s\S]*?<BestSellingNotice/);
  assert.match(homepage, /<MotionReveal delay=\{0\.04\}>[\s\S]*?<FreshCollection/);
  assert.match(homepage, /<MotionReveal>[\s\S]*?<PromotionBanner/);
  assert.match(homepage, /<MotionReveal>[\s\S]*?<WhyGreenBasket/);
  assert.match(homepage, /<MotionReveal delay=\{0\.04\}>[\s\S]*?<MarketplaceStory/);
});

test("hero entrance and slide transitions retain accessible carousel controls", () => {
  const hero = read("components/storefront/HeroCarousel.tsx");

  assert.match(hero, /AnimatePresence, motion, useReducedMotion/);
  assert.match(hero, /<AnimatePresence mode="wait">/);
  assert.match(hero, /initial=\{prefersReducedMotion \? false : \{ opacity: 0, x: 16 \}\}/);
  assert.match(hero, /exit=\{prefersReducedMotion \? undefined/);
  assert.match(hero, /aria-roledescription="carousel"/);
  assert.match(hero, /aria-label="Previous slide"/);
  assert.match(hero, /aria-label="Next slide"/);
  assert.match(hero, /setActiveIndex\(\(current\) => \(current \+ 1\) % HERO_SLIDES\.length\)/);
});

test("featured product cards enter in view and all catalogue cards use reduced-motion-aware hover", () => {
  const homepage = read("components/storefront/HomePageExperience.tsx");
  const card = read("components/storefront/ProductCard.tsx");

  assert.match(homepage, /animateOnView/);
  assert.match(homepage, /entranceDelay=\{index \* 0\.07\}/);
  assert.match(card, /from "motion\/react"/);
  assert.match(card, /whileHover=\{prefersReducedMotion \? undefined : \{ y: -3 \}\}/);
  assert.match(card, /whileTap=\{prefersReducedMotion \? undefined : \{ scale: 0\.99 \}\}/);
  assert.match(card, /whileInView=\{animateOnView && !prefersReducedMotion/);
});

test("home call-to-action buttons have subtle reduced-motion-aware hover and tap feedback", () => {
  const feedback = read("components/storefront/MotionReveal.tsx");
  const hero = read("components/storefront/HeroCarousel.tsx");
  const homepage = read("components/storefront/HomePageExperience.tsx");

  assert.match(feedback, /whileHover=\{prefersReducedMotion \? undefined : \{ scale: 1\.025 \}\}/);
  assert.match(feedback, /whileTap=\{prefersReducedMotion \? undefined : \{ scale: 0\.98 \}\}/);
  assert.match(hero, /<MotionButtonFeedback>[\s\S]*?<Button/);
  assert.match(homepage, /<MotionButtonFeedback>[\s\S]*?Explore the GreenBasket shop/);
});

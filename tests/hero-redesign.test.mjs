import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

test("hero redesign preserves every original slide, CTA destination, and theme", () => {
  const hero = read("components/storefront/HeroCarousel.tsx");

  assert.match(hero, /Fresh choices for everyday tables\./);
  assert.match(hero, /Browse the shop/);
  assert.match(hero, /primaryHref: "\/shop"/);
  assert.match(hero, /secondaryHref: "\/register"/);

  assert.match(hero, /Your grocery list, with room to explore\./);
  assert.match(hero, /Explore products/);
  assert.match(hero, /secondaryHref: "\/login"/);

  assert.match(hero, /Good value, shown plainly\./);
  assert.match(hero, /See current offers/);
  assert.match(hero, /primaryHref: "#offers"/);
  assert.match(hero, /Shop all products/);

  assert.equal((hero.match(/theme: "/g) ?? []).length, 3);
  assert.match(hero, /theme: "cream"/);
  assert.match(hero, /theme: "forest"/);
  assert.match(hero, /theme: "sage"/);
});

test("hero keeps autoplay, manual controls, and resume-on-blur focus handling", () => {
  const hero = read("components/storefront/HeroCarousel.tsx");

  assert.match(hero, /const SLIDE_INTERVAL = 9_000;/);
  assert.match(hero, /setActiveIndex\(\(current\) => \(current \+ 1\) % HERO_SLIDES\.length\)/);
  assert.match(hero, /onFocusCapture=\{/);
  assert.match(hero, /onBlurCapture=\{/);
  assert.match(hero, /data-carousel-rotation-toggle/);
  assert.match(hero, /moveSlide\(-1\)/);
  assert.match(hero, /moveSlide\(1\)/);
  assert.match(hero, /event\.key === "ArrowLeft"/);
  assert.match(hero, /event\.key === "ArrowRight"/);
  assert.match(hero, /aria-label=\{`Show slide \$\{index \+ 1\}: \$\{item\.eyebrow\}`\}/);
  assert.match(hero, /aria-current=\{isActive \? "true" : undefined\}/);
});

test("hero animations and floating decoration respect reduced motion", () => {
  const hero = read("components/storefront/HeroCarousel.tsx");

  assert.match(hero, /useReducedMotion\(\)/);
  assert.match(hero, /if \(isPaused \|\| isHovered \|\| isFocusWithin \|\| prefersReducedMotion\) return;/);
  assert.match(hero, /prefersReducedMotion\s*\n?\s*\? false/);
  assert.match(hero, /disabled=\{prefersReducedMotion\}/);
  assert.match(hero, /prefersReducedMotion[\s\S]*?repeat: Infinity/);
  assert.match(hero, /motion-reduce:transition-none/);
});

test("hero controls keep accessible labels and comfortable touch targets", () => {
  const hero = read("components/storefront/HeroCarousel.tsx");

  assert.match(hero, /aria-label="Previous slide"/);
  assert.match(hero, /aria-label="Next slide"/);
  assert.match(hero, /aria-label=\{\s*prefersReducedMotion\s*\?\s*"Automatic slide rotation disabled by motion preference"/);
  assert.match(hero, /aria-roledescription="slide"/);
  assert.match(hero, /size-11/);
  assert.match(hero, /priority/);
  assert.match(hero, /new window\.Image\(\)/);
  assert.match(hero, /href=\{`\/products\/\$\{image\.product\.id\}`\}/);
  assert.match(hero, /focus-visible:outline-2/);
});

test("hero changes stay isolated to the banner component and its test", () => {
  const homepage = read("components/storefront/HomePageExperience.tsx");
  const hero = read("components/storefront/HeroCarousel.tsx");

  assert.match(homepage, /<HeroCarousel heroImages=\{heroImages\} \/>/);
  assert.match(hero, /aria-roledescription="carousel"/);
  assert.doesNotMatch(hero, /render=\{<Link/);
});

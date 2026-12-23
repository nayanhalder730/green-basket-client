"use client";

import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { MotionButtonFeedback } from "@/components/storefront/MotionReveal";
import { ProductImage } from "@/components/storefront/ProductImage";
import type { HeroProductImage } from "@/lib/homepage-utils";

const SLIDE_INTERVAL = 9_000;

const HERO_SLIDES = [
  {
    eyebrow: "The everyday market",
    title: "Fresh choices for everyday tables.",
    description:
      "Explore groceries listed by GreenBasket stores, with product details and current prices from the live catalogue.",
    primaryLabel: "Browse the shop",
    primaryHref: "/shop",
    secondaryLabel: "Create an account",
    secondaryHref: "/register",
    theme: "cream",
  },
  {
    eyebrow: "A simpler way to shop",
    title: "Your grocery list, with room to explore.",
    description:
      "Search the marketplace, compare listed prices and add the products you choose to your customer basket.",
    primaryLabel: "Explore products",
    primaryHref: "/shop",
    secondaryLabel: "Sign in",
    secondaryHref: "/login",
    theme: "forest",
  },
  {
    eyebrow: "Value in view",
    title: "Good value, shown plainly.",
    description:
      "See each product's current store price and any real discount before deciding what to bring home.",
    primaryLabel: "See current offers",
    primaryHref: "#offers",
    secondaryLabel: "Shop all products",
    secondaryHref: "/shop",
    theme: "sage",
  },
] as const;

export function HeroCarousel({
  heroImages,
}: {
  heroImages: readonly HeroProductImage[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (isPaused || isHovered || prefersReducedMotion) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL);
    return () => window.clearInterval(interval);
  }, [isHovered, isPaused, prefersReducedMotion]);

  function moveSlide(offset: number) {
    setActiveIndex(
      (current) =>
        (current + offset + HERO_SLIDES.length) % HERO_SLIDES.length
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveSlide(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveSlide(1);
    }
  }

  const slide = HERO_SLIDES[activeIndex];
  const image = heroImages[activeIndex] ?? null;
  const isForest = slide.theme === "forest";

  return (
    <section
      role="region"
      aria-label="GreenBasket highlights"
      aria-roledescription="carousel"
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={(event) => {
        if (
          event.target instanceof HTMLElement &&
          event.target.closest("[data-carousel-rotation-toggle]")
        ) {
          return;
        }
        setIsPaused(true);
      }}
      className="relative mx-auto max-w-[1440px] px-4 pt-4 sm:px-7 sm:pt-7 lg:px-10"
    >
      <div
        className={`relative overflow-hidden ${
          slide.theme === "forest"
            ? "bg-[#1d4934]"
            : slide.theme === "sage"
              ? "bg-[#e5e9dc]"
              : "bg-[#efede2]"
        }`}
      >
        <AnimatePresence mode="wait">
        <motion.div
          key={activeIndex}
          role="group"
          aria-roledescription="slide"
          aria-label={`Slide ${activeIndex + 1} of ${HERO_SLIDES.length}`}
          initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="grid min-h-[520px] grid-cols-1 md:min-h-[580px] lg:grid-cols-2"
        >
          <div
            className={`relative flex flex-col justify-center px-7 py-12 sm:px-12 sm:py-16 lg:px-14 xl:px-20 ${
              isForest
                ? "text-[#f5f3eb]"
                : slide.theme === "sage"
                  ? "text-[#183b2b]"
                  : "text-[#1b3c2a]"
            } ${isForest ? "order-1 lg:order-2" : "order-1"}`}
          >
            <p
              className={`mb-6 flex items-center gap-3 text-[0.67rem] font-semibold tracking-[0.2em] uppercase ${
                isForest ? "text-[#c8d6bd]" : "text-[#6c815f]"
              }`}
            >
              <span
                className={`h-px w-9 ${
                  isForest ? "bg-[#a5b99c]" : "bg-[#819475]"
                }`}
              />
              {slide.eyebrow}
            </p>
            <h1 className="max-w-xl font-serif text-[clamp(3rem,6vw,5.8rem)] leading-[0.96] tracking-[-0.055em]">
              {slide.title}
            </h1>
            <p
              className={`mt-6 max-w-lg text-sm leading-7 sm:text-base ${
                isForest ? "text-[#dbe3d5]" : "text-[#596a5d]"
              }`}
            >
              {slide.description}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <MotionButtonFeedback>
                <ButtonLink
                  href={slide.primaryHref}
                  size="lg"
                  className={`h-12 rounded-sm px-6 text-sm font-semibold ${
                    isForest
                      ? "bg-[#f3ead4] text-[#1d4934] hover:bg-white"
                      : "bg-[#1d4934] text-white hover:bg-[#153a29]"
                  }`}
                >
                  {slide.primaryLabel}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
              </MotionButtonFeedback>
              <Link
                href={slide.secondaryHref}
                className={`text-sm font-medium underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 ${
                  isForest
                    ? "text-[#f5f3eb] focus-visible:outline-[#d1dec7]"
                    : "text-[#34543c] focus-visible:outline-[#47724f]"
                }`}
              >
                {slide.secondaryLabel}
              </Link>
            </div>
          </div>

          <div
            className={`relative min-h-[300px] p-5 sm:min-h-[390px] sm:p-8 lg:min-h-full lg:p-10 ${
              isForest ? "order-2 lg:order-1" : "order-2"
            }`}
          >
            <div
              className={`absolute inset-5 border sm:inset-8 lg:inset-10 ${
                isForest ? "border-[#78927a]" : "border-[#c5cdbb]"
              }`}
              aria-hidden="true"
            />
            <ProductImage
              src={image?.src}
              alt={image?.product.name ?? ""}
              priority
              className={`relative z-10 size-full min-h-[270px] sm:min-h-[340px] ${
                slide.theme === "forest"
                  ? "bg-[#d7dfcf]"
                  : slide.theme === "sage"
                    ? "bg-[#d7dfcf]"
                    : "bg-[#e1e2d7]"
              }`}
            />
            {image ? (
              <p
                className={`absolute right-8 bottom-8 z-20 max-w-[70%] truncate px-3 py-2 text-xs font-medium ${
                  isForest
                    ? "bg-[#f5f3eb]/95 text-[#234632]"
                    : "bg-[#faf9f4]/95 text-[#234632]"
                }`}
              >
                {image.product.name}
              </p>
            ) : null}
          </div>
        </motion.div>
        </AnimatePresence>

        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-6 pb-5 sm:px-10 sm:pb-7 lg:px-14">
          <div
            role="group"
            className="flex items-center gap-2"
            aria-label="Choose a slide"
          >
            {HERO_SLIDES.map((item, index) => (
              <button
                key={item.eyebrow}
                type="button"
                aria-label={`Show slide ${index + 1}: ${item.eyebrow}`}
                aria-current={index === activeIndex ? "true" : undefined}
                onClick={() => setActiveIndex(index)}
                className={`h-2.5 rounded-full transition-all duration-300 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f] ${
                  index === activeIndex
                    ? `w-8 ${isForest ? "bg-[#f3ead4]" : "bg-[#1d4934]"}`
                    : `w-2.5 ${isForest ? "bg-[#7e9880]" : "bg-[#aebba7]"}`
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`mr-2 hidden text-xs tabular-nums sm:inline ${
                isForest ? "text-[#dbe3d5]" : "text-[#68766a]"
              }`}
              aria-hidden="true"
            >
              0{activeIndex + 1} / 0{HERO_SLIDES.length}
            </span>
            <button
              type="button"
              data-carousel-rotation-toggle
              aria-label={
                prefersReducedMotion
                  ? "Automatic slide rotation disabled by motion preference"
                  : isPaused
                    ? "Resume automatic slide rotation"
                    : "Pause automatic slide rotation"
              }
              title={
                prefersReducedMotion
                  ? "Automatic rotation is off because reduced motion is enabled"
                  : undefined
              }
              disabled={prefersReducedMotion}
              onClick={() => setIsPaused((paused) => !paused)}
              className={`flex size-10 items-center justify-center border transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f] disabled:cursor-not-allowed disabled:opacity-60 ${
                isForest
                  ? "border-[#849b82] text-[#f4f1e8] hover:bg-white/10"
                  : "border-[#b9c6b1] text-[#294a34] hover:bg-[#dbe3d5]"
              }`}
            >
              {isPaused || prefersReducedMotion ? (
                <Play aria-hidden="true" className="size-4" />
              ) : (
                <Pause aria-hidden="true" className="size-4" />
              )}
            </button>
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => moveSlide(-1)}
              className={`flex size-10 items-center justify-center border transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f] ${
                isForest
                  ? "border-[#849b82] text-[#f4f1e8] hover:bg-white/10"
                  : "border-[#b9c6b1] text-[#294a34] hover:bg-[#dbe3d5]"
              }`}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => moveSlide(1)}
              className={`flex size-10 items-center justify-center border transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f] ${
                isForest
                  ? "border-[#849b82] text-[#f4f1e8] hover:bg-white/10"
                  : "border-[#b9c6b1] text-[#294a34] hover:bg-[#dbe3d5]"
              }`}
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

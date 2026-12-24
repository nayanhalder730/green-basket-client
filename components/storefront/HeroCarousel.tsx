"use client";

import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Leaf,
  Pause,
  Play,
  Sprout,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { MotionButtonFeedback } from "@/components/storefront/MotionReveal";
import { ProductImage } from "@/components/storefront/ProductImage";
import { formatCategory } from "@/lib/catalog-utils";
import type { HeroProductImage } from "@/lib/homepage-utils";

const SLIDE_INTERVAL = 9_000;
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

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

type HeroTheme = (typeof HERO_SLIDES)[number]["theme"];

const HERO_THEME_TOKENS: Record<
  HeroTheme,
  {
    panel: string;
    panelGlow: string;
    text: string;
    muted: string;
    eyebrow: string;
    eyebrowLine: string;
    primaryCta: string;
    secondaryCta: string;
    focus: string;
    frameBorder: string;
    frameSlab: string;
    frameBackdrop: string;
    ring: string;
    sealSurface: string;
    sealText: string;
    sealCenter: string;
    chipSurface: string;
    chipText: string;
    chipMeta: string;
    divider: string;
    control: string;
    controlAccent: string;
    dotActive: string;
    dotIdle: string;
    dotIdleHover: string;
    counter: string;
    imageBackdrop: string;
    accentTile: string;
  }
> = {
  cream: {
    panel: "bg-[#f1ede0]",
    panelGlow: "bg-[#e2d7bd]",
    text: "text-[#1b3c2a]",
    muted: "text-[#536657]",
    eyebrow: "text-[#566b4d]",
    eyebrowLine: "bg-[#9aa98d]",
    primaryCta: "bg-[#1d4934] text-[#f7f4ea] hover:bg-[#153a29]",
    secondaryCta: "text-[#2c4d37] hover:text-[#163927]",
    focus: "focus-visible:outline-[#47724f]",
    frameBorder: "border-[#cec4ab]",
    frameSlab: "bg-[#e0d7c1]",
    frameBackdrop: "bg-[#e8e2d3]",
    ring: "border-[#c9bfa8]",
    sealSurface: "bg-[#f8f4e8]",
    sealText: "text-[#31573d]",
    sealCenter: "text-[#1d4934]",
    chipSurface: "bg-[#fbf8ef]",
    chipText: "text-[#1b3c2a]",
    chipMeta: "text-[#566b4d]",
    divider: "border-[#d4cbb6]",
    control: "border-[#bdb298] text-[#1f402d] hover:bg-[#e6dfcd]",
    controlAccent: "border-[#1d4934] bg-[#1d4934] text-[#f7f4ea] hover:bg-[#153a29]",
    dotActive: "bg-[#1d4934]",
    dotIdle: "bg-[#b3b29b]",
    dotIdleHover: "group-hover/dot:bg-[#7d8f78]",
    counter: "text-[#536657]",
    imageBackdrop: "bg-[#e3decf]",
    accentTile: "border-[#cec4ab] bg-[#f8f4e8] text-[#31573d]",
  },
  forest: {
    panel: "bg-[#163d2b]",
    panelGlow: "bg-[#2a6448]",
    text: "text-[#f5f3eb]",
    muted: "text-[#d3dfcc]",
    eyebrow: "text-[#c3d4bb]",
    eyebrowLine: "bg-[#8ba486]",
    primaryCta: "bg-[#f3ead4] text-[#163d2b] hover:bg-white",
    secondaryCta: "text-[#f5f3eb] hover:text-white",
    focus: "focus-visible:outline-[#d9e5d2]",
    frameBorder: "border-[#4d775c]",
    frameSlab: "bg-[#0f2f20]",
    frameBackdrop: "bg-[#24533c]",
    ring: "border-[#3f6b51]",
    sealSurface: "bg-[#f3ead4]",
    sealText: "text-[#1d4934]",
    sealCenter: "text-[#163d2b]",
    chipSurface: "bg-[#f7f2e4]",
    chipText: "text-[#163d2b]",
    chipMeta: "text-[#5f755f]",
    divider: "border-[#3c674e]",
    control: "border-[#6f927a] text-[#f2f0e6] hover:bg-white/10",
    controlAccent: "border-[#f3ead4] bg-[#f3ead4] text-[#163d2b] hover:bg-white",
    dotActive: "bg-[#f3ead4]",
    dotIdle: "bg-[#6f927a]",
    dotIdleHover: "group-hover/dot:bg-[#b7cbb1]",
    counter: "text-[#c3d4bb]",
    imageBackdrop: "bg-[#214f39]",
    accentTile: "border-[#4d775c] bg-[#e9e1cc] text-[#1d4934]",
  },
  sage: {
    panel: "bg-[#e4e9d9]",
    panelGlow: "bg-[#d0dbc1]",
    text: "text-[#183b2b]",
    muted: "text-[#52685a]",
    eyebrow: "text-[#4c6750]",
    eyebrowLine: "bg-[#93a58b]",
    primaryCta: "bg-[#1d4934] text-[#f7f4ea] hover:bg-[#153a29]",
    secondaryCta: "text-[#2c4d37] hover:text-[#163927]",
    focus: "focus-visible:outline-[#47724f]",
    frameBorder: "border-[#bcc9b0]",
    frameSlab: "bg-[#ced8c2]",
    frameBackdrop: "bg-[#dbe3d0]",
    ring: "border-[#bdcab1]",
    sealSurface: "bg-[#f8f6ec]",
    sealText: "text-[#31573d]",
    sealCenter: "text-[#1d4934]",
    chipSurface: "bg-[#faf9f2]",
    chipText: "text-[#183b2b]",
    chipMeta: "text-[#4c6750]",
    divider: "border-[#c5d0ba]",
    control: "border-[#aebea4] text-[#1f402d] hover:bg-[#d5dfca]",
    controlAccent: "border-[#1d4934] bg-[#1d4934] text-[#f7f4ea] hover:bg-[#153a29]",
    dotActive: "bg-[#1d4934]",
    dotIdle: "bg-[#a8b6a0]",
    dotIdleHover: "group-hover/dot:bg-[#6f866f]",
    counter: "text-[#52685a]",
    imageBackdrop: "bg-[#d5dfca]",
    accentTile: "border-[#bcc9b0] bg-[#f8f6ec] text-[#31573d]",
  },
};

export function HeroCarousel({
  heroImages,
}: {
  heroImages: readonly HeroProductImage[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (isPaused || isHovered || isFocusWithin || prefersReducedMotion) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL);
    return () => window.clearInterval(interval);
  }, [isFocusWithin, isHovered, isPaused, prefersReducedMotion]);

  useEffect(() => {
    for (const item of heroImages.slice(1)) {
      const preload = new window.Image();
      preload.decoding = "async";
      preload.src = item.src;
    }
  }, [heroImages]);

  function moveSlide(offset: number) {
    setActiveIndex(
      (current) =>
        (current + offset + HERO_SLIDES.length) % HERO_SLIDES.length
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveSlide(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveSlide(1);
    }
  }

  const slide = HERO_SLIDES[activeIndex];
  const tokens = HERO_THEME_TOKENS[slide.theme];
  const image = heroImages[activeIndex] ?? null;
  const isForest = slide.theme === "forest";
  const titleWords = slide.title.split(" ");
  const titleLead = titleWords.slice(0, -1).join(" ");
  const titleLast = titleWords[titleWords.length - 1];

  const reveal = (delay: number) => ({
    initial: prefersReducedMotion ? (false as const) : { opacity: 0, y: 18 },
    animate: prefersReducedMotion ? undefined : { opacity: 1, y: 0 },
    transition: prefersReducedMotion
      ? undefined
      : { duration: 0.55, delay, ease: EASE_OUT },
  });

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
        setIsFocusWithin(true);
      }}
      onBlurCapture={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        ) {
          return;
        }
        setIsFocusWithin(false);
      }}
      className="relative mx-auto max-w-[1440px] px-4 pt-4 sm:px-7 sm:pt-7 lg:px-10"
    >
      <div
        className={`relative overflow-hidden transition-colors duration-500 motion-reduce:transition-none ${tokens.panel} ${tokens.text}`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeIndex}
            role="group"
            aria-roledescription="slide"
            aria-label={`Slide ${activeIndex + 1} of ${HERO_SLIDES.length}`}
            initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={prefersReducedMotion ? undefined : {
              opacity: 0,
              x: -16,
              transition: { duration: 0.24, ease: [0.4, 0, 1, 1] },
            }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.42,
              ease: EASE_OUT,
            }}
            className="relative isolate grid grid-cols-1 lg:min-h-[37rem] lg:grid-cols-2"
          >
            <motion.div
              aria-hidden="true"
              className={`pointer-events-none absolute -top-32 -right-28 -z-10 size-[30rem] rounded-full opacity-[0.45] blur-3xl ${tokens.panelGlow}`}
              animate={
                prefersReducedMotion
                  ? undefined
                  : { x: [0, -24, 0], y: [0, 20, 0] }
              }
              transition={
                prefersReducedMotion
                  ? undefined
                  : {
                      duration: 18,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
              }
            />

            <div
              className={`flex flex-col justify-center px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16 xl:px-16 ${
                isForest ? "order-1 lg:order-2" : "order-1"
              }`}
            >
              <motion.p
                {...reveal(0.04)}
                className={`mb-5 flex items-center gap-3 text-[0.68rem] font-semibold tracking-[0.2em] uppercase sm:mb-6 ${tokens.eyebrow}`}
              >
                <motion.span
                  aria-hidden="true"
                  initial={
                    prefersReducedMotion ? false : { scaleX: 0 }
                  }
                  animate={prefersReducedMotion ? undefined : { scaleX: 1 }}
                  transition={{ duration: 0.5, delay: 0.12, ease: EASE_OUT }}
                  className={`h-px w-9 origin-left ${tokens.eyebrowLine}`}
                />
                {slide.eyebrow}
              </motion.p>

              <motion.h1
                {...reveal(0.1)}
                className="min-h-[2.94em] max-w-[32rem] text-balance font-serif text-[clamp(2.45rem,5.4vw,4.35rem)] leading-[0.98] tracking-[-0.045em]"
              >
                {titleLead}{" "}
                <span className="italic">{titleLast}</span>
              </motion.h1>

              <motion.p
                {...reveal(0.18)}
                className={`mt-5 max-w-[30rem] text-[0.95rem] leading-7 sm:text-base ${tokens.muted}`}
              >
                {slide.description}
              </motion.p>

              <motion.div
                {...reveal(0.26)}
                className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 sm:mt-9"
              >
                <MotionButtonFeedback>
                  <ButtonLink
                    href={slide.primaryHref}
                    size="lg"
                    className={`group/hero-cta h-12 gap-2.5 rounded-sm px-6 text-sm font-semibold shadow-[0_16px_32px_-20px_rgba(15,45,31,0.8)] transition-[background-color,color,box-shadow,transform] duration-300 motion-reduce:transition-none ${tokens.primaryCta} ${tokens.focus}`}
                  >
                    {slide.primaryLabel}
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 transition-transform duration-300 group-hover/hero-cta:translate-x-1 motion-reduce:transition-none"
                    />
                  </ButtonLink>
                </MotionButtonFeedback>
                <Link
                  href={slide.secondaryHref}
                  className={`group inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 transition-colors hover:underline motion-reduce:transition-none focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 ${tokens.secondaryCta} ${tokens.focus}`}
                >
                  {slide.secondaryLabel}
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                </Link>
              </motion.div>
            </div>

            <div
              className={`relative flex items-center justify-center px-8 pb-10 pt-4 sm:px-14 sm:pb-12 lg:px-12 lg:pb-14 lg:pt-14 xl:px-16 ${
                isForest ? "order-2 lg:order-1" : "order-2"
              }`}
            >
              <div className="relative w-full max-w-[27rem] lg:max-w-[30rem]">
                <motion.div
                  aria-hidden="true"
                  {...reveal(0.16)}
                  className={`absolute top-5 -right-4 hidden h-full w-full border sm:block sm:-right-5 ${tokens.frameBorder} ${tokens.frameSlab}`}
                />
                <div
                  aria-hidden="true"
                  className={`absolute -top-7 -left-7 size-28 rounded-full border sm:-top-9 sm:-left-9 sm:size-36 ${tokens.ring}`}
                />
                <div
                  aria-hidden="true"
                  className={`absolute right-10 -bottom-6 size-16 rounded-full border sm:size-20 ${tokens.ring}`}
                />

                <motion.div
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 22, scale: 0.97 }
                  }
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  transition={
                    prefersReducedMotion
                      ? undefined
                      : { duration: 0.65, delay: 0.08, ease: EASE_OUT }
                  }
                  className={`group relative z-10 aspect-[4/3.35] w-full overflow-hidden border p-2 shadow-[0_30px_60px_-38px_rgba(18,48,33,0.65)] sm:aspect-[4/3.15] lg:aspect-[4/4.15] ${tokens.frameBorder} ${tokens.frameBackdrop}`}
                >
                  <motion.div
                    className="size-full"
                    initial={
                      prefersReducedMotion ? false : { scale: 1.07 }
                    }
                    animate={prefersReducedMotion ? undefined : { scale: 1 }}
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : { duration: 1.1, delay: 0.1, ease: EASE_OUT }
                    }
                  >
                    <ProductImage
                      src={image?.src}
                      alt={image?.product.name ?? ""}
                      priority
                      className={`size-full ${tokens.imageBackdrop}`}
                    />
                  </motion.div>
                </motion.div>

                <motion.div
                  aria-hidden="true"
                  className={`absolute -top-3 -right-2 z-20 flex size-12 items-center justify-center rounded-full border shadow-[0_16px_30px_-20px_rgba(18,48,33,0.7)] sm:-top-5 sm:-right-4 sm:size-14 ${tokens.accentTile}`}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { y: [0, -7, 0], rotate: [0, 6, 0] }
                  }
                  transition={
                    prefersReducedMotion
                      ? undefined
                      : { duration: 6.5, repeat: Infinity, ease: "easeInOut" }
                  }
                >
                  <Leaf className="size-5 sm:size-6" />
                </motion.div>

                <div
                  aria-hidden="true"
                  className={`absolute -bottom-5 -left-4 z-20 flex size-20 items-center justify-center rounded-full border shadow-[0_18px_35px_-22px_rgba(18,48,33,0.7)] sm:-bottom-7 sm:-left-6 sm:size-24 ${tokens.frameBorder} ${tokens.sealSurface}`}
                >
                  <motion.svg
                    viewBox="0 0 100 100"
                    className={`absolute inset-0 size-full ${tokens.sealText}`}
                    animate={
                      prefersReducedMotion ? undefined : { rotate: 360 }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : { duration: 26, repeat: Infinity, ease: "linear" }
                    }
                  >
                    <defs>
                      <path
                        id="hero-seal-path"
                        d="M 50,50 m -34,0 a 34,34 0 1,1 68,0 a 34,34 0 1,1 -68,0"
                      />
                    </defs>
                    <text className="fill-current text-[8.8px] font-semibold tracking-[0.15em] uppercase">
                      <textPath href="#hero-seal-path" startOffset="2%">
                        GreenBasket · Everyday Market ·
                      </textPath>
                    </text>
                  </motion.svg>
                  <Sprout className={`size-6 sm:size-7 ${tokens.sealCenter}`} />
                </div>

                {image ? (
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, y: 12 }
                    }
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 1, y: 0 }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : { duration: 0.45, delay: 0.32, ease: EASE_OUT }
                    }
                    className="absolute -right-1 -bottom-3 z-30 max-w-[62%] sm:-right-4 sm:-bottom-5"
                  >
                    <Link
                      href={`/products/${image.product.id}`}
                      aria-label={`View ${image.product.name}`}
                      className={`group/chip flex items-center gap-3 border px-3.5 py-2.5 shadow-[0_18px_40px_-26px_rgba(18,48,33,0.75)] transition-transform duration-300 hover:-translate-y-0.5 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 ${tokens.frameBorder} ${tokens.chipSurface} ${tokens.focus}`}
                    >
                      <span className="min-w-0">
                        <span
                          className={`block truncate text-[0.58rem] font-semibold tracking-[0.16em] uppercase ${tokens.chipMeta}`}
                        >
                          {image.product.category
                            ? formatCategory(image.product.category)
                            : "GreenBasket"}
                        </span>
                        <span
                          className={`mt-0.5 block truncate font-serif text-sm leading-5 sm:text-[0.95rem] ${tokens.chipText}`}
                        >
                          {image.product.name}
                        </span>
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className={`size-4 shrink-0 transition-transform duration-300 group-hover/chip:-translate-y-0.5 group-hover/chip:translate-x-0.5 motion-reduce:transition-none ${tokens.chipText}`}
                      />
                    </Link>
                  </motion.div>
                ) : null}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        <div
          className={`relative z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t px-4 py-2.5 sm:px-8 sm:py-3 lg:px-12 ${tokens.divider}`}
        >
          <div
            role="group"
            className="-ml-2 flex items-center"
            aria-label="Choose a slide"
          >
            {HERO_SLIDES.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={item.eyebrow}
                  type="button"
                  aria-label={`Show slide ${index + 1}: ${item.eyebrow}`}
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => setActiveIndex(index)}
                  className={`group/dot inline-flex size-11 items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-9 ${tokens.focus}`}
                >
                  <span
                    className={`h-1.5 rounded-full transition-[width,background-color] duration-500 ease-out motion-reduce:transition-none ${
                      isActive
                        ? `w-9 ${tokens.dotActive}`
                        : `w-4 ${tokens.dotIdle} ${tokens.dotIdleHover}`
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span
              className={`mr-1 hidden text-[0.68rem] font-semibold tracking-[0.18em] tabular-nums sm:inline ${tokens.counter}`}
              aria-hidden="true"
            >
              {String(activeIndex + 1).padStart(2, "0")}
              <span className="opacity-50">
                {" "}
                / {String(HERO_SLIDES.length).padStart(2, "0")}
              </span>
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
              className={`flex size-11 items-center justify-center rounded-sm border transition-colors duration-200 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-10 ${
                isPaused && !prefersReducedMotion
                  ? tokens.controlAccent
                  : tokens.control
              } ${tokens.focus}`}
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
              className={`flex size-11 items-center justify-center rounded-sm border transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-10 ${tokens.control} ${tokens.focus}`}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => moveSlide(1)}
              className={`flex size-11 items-center justify-center rounded-sm border transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-10 ${tokens.control} ${tokens.focus}`}
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

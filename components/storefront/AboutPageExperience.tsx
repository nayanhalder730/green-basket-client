"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ClipboardList,
  Clock3,
  Compass,
  CreditCard,
  Feather,
  Gem,
  Leaf,
  ListChecks,
  MessageCircle,
  Package,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Store,
  Tags,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ProductImage } from "@/components/storefront/ProductImage";
import {
  MotionButtonFeedback,
  MotionReveal,
} from "@/components/storefront/MotionReveal";
import { ButtonLink } from "@/components/ui/button";
import {
  deriveAboutStats,
  formatAboutStat,
  hasAnyAboutStat,
} from "@/lib/about-utils";
import type { AboutStats } from "@/lib/about-utils";
import { productApi, storeApi } from "@/lib/api";

const ABOUT_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const JOURNEY_STEPS: readonly {
  number: string;
  title: string;
  description: string;
  Icon: LucideIcon;
}[] = [
  {
    number: "01",
    title: "Discover participating stores",
    description:
      "Browse active stores and their current listings together in one online marketplace.",
    Icon: Store,
  },
  {
    number: "02",
    title: "Explore the details",
    description:
      "Search, filter, and sort products, then review descriptions, units, listed prices, and any discounts.",
    Icon: Search,
  },
  {
    number: "03",
    title: "Build a considered basket",
    description:
      "Add your choices to a server-backed cart that keeps quantities and totals aligned with current listings.",
    Icon: ShoppingBasket,
  },
  {
    number: "04",
    title: "Check out your way",
    description:
      "Choose Cash on Delivery or pay through Stripe Checkout, with order totals calculated on the server.",
    Icon: CreditCard,
  },
  {
    number: "05",
    title: "Follow every order",
    description:
      "Review order details and status updates from your customer dashboard, and cancel eligible pending orders.",
    Icon: ClipboardList,
  },
];

const CORE_VALUES: readonly {
  number: string;
  title: string;
  description: string;
  Icon: LucideIcon;
}[] = [
  {
    number: "01",
    title: "Freshness",
    description:
      "Freshness starts with visibility. See what participating stores have listed today, review the details, and choose what fits your table.",
    Icon: Leaf,
  },
  {
    number: "02",
    title: "Quality",
    description:
      "Clear descriptions, units, prices, and store information help you judge every listing on the details that matter to your household.",
    Icon: Gem,
  },
  {
    number: "03",
    title: "Convenience",
    description:
      "From discovering products to filling a basket and checking out, the essentials of the shop live in one connected place.",
    Icon: Clock3,
  },
  {
    number: "04",
    title: "Customer Trust",
    description:
      "Transparent pricing, honest availability, and secure account experiences help you move from browsing to checkout with confidence.",
    Icon: ShieldCheck,
  },
  {
    number: "05",
    title: "Simplicity",
    description:
      "A calm, considered interface keeps navigation clear and product discovery straightforward, so attention stays on what you need.",
    Icon: Feather,
  },
  {
    number: "06",
    title: "Continuous Improvement",
    description:
      "We keep refining the marketplace for customers and participating stores, adding thoughtful details without losing sight of simplicity.",
    Icon: TrendingUp,
  },
];

const BENEFITS: readonly {
  title: string;
  description: string;
  Icon: LucideIcon;
}[] = [
  {
    title: "Convenient grocery shopping",
    description:
      "Browse participating stores and their product listings in one calm, connected marketplace.",
    Icon: ShoppingBasket,
  },
  {
    title: "Organized product discovery",
    description:
      "Use search, category filters, and sorting to move from the full catalogue to the items you want.",
    Icon: Search,
  },
  {
    title: "Details in plain sight",
    description:
      "Review descriptions, units, listed prices, stock availability, and any discount before deciding.",
    Icon: Tags,
  },
  {
    title: "A cart that stays in step",
    description:
      "Your server-backed basket recalculates quantities and totals from current product and store listings.",
    Icon: ListChecks,
  },
  {
    title: "Flexible, secure checkout",
    description:
      "Choose Cash on Delivery or pay online through Stripe Checkout, with totals calculated server-side.",
    Icon: CreditCard,
  },
  {
    title: "Orders you can follow",
    description:
      "Track order status and review details from your customer dashboard, and reach out if a question comes up.",
    Icon: MessageCircle,
  },
];

const FALLBACK_PRINCIPLES: readonly {
  title: string;
  description: string;
  Icon: LucideIcon;
}[] = [
  {
    title: "Clear listings",
    description:
      "Product details, units, and listed prices sit together so every choice starts with context.",
    Icon: BadgeCheck,
  },
  {
    title: "One thoughtful basket",
    description:
      "A server-backed cart keeps your selections, quantities, and totals in one place.",
    Icon: ShoppingBasket,
  },
  {
    title: "Choice at checkout",
    description:
      "Cash on Delivery and Stripe Checkout give customers more than one way to complete an order.",
    Icon: CreditCard,
  },
];

const EMPTY_ABOUT_STATS: AboutStats = {
  products: null,
  categories: null,
  stores: null,
};

type StatsStatus = "loading" | "ready" | "unavailable";

interface StatItem {
  key: string;
  label: string;
  detail: string;
  value: number;
  Icon: LucideIcon;
}

function SectionIntro({
  eyebrow,
  title,
  titleId,
  description,
  tone = "light",
  align = "left",
  className = "",
}: {
  eyebrow: string;
  title: ReactNode;
  titleId: string;
  description?: ReactNode;
  tone?: "light" | "dark";
  align?: "left" | "center";
  className?: string;
}) {
  const isDark = tone === "dark";
  const isCentered = align === "center";

  return (
    <div className={className}>
      <p
        className={`mb-4 flex items-center gap-3 text-[0.68rem] font-semibold tracking-[0.2em] uppercase ${
          isCentered ? "justify-center" : ""
        } ${isDark ? "text-[#c1d2b8]" : "text-[#637b5c]"}`}
      >
        <span
          aria-hidden="true"
          className={`h-px w-7 ${isDark ? "bg-[#91aa91]" : "bg-[#8ea284]"}`}
        />
        {eyebrow}
        {isCentered ? (
          <span
            aria-hidden="true"
            className={`h-px w-7 ${isDark ? "bg-[#91aa91]" : "bg-[#8ea284]"}`}
          />
        ) : null}
      </p>
      <h2
        id={titleId}
        className={`font-serif text-[clamp(2.2rem,4vw,3.75rem)] leading-[1.03] tracking-[-0.045em] text-balance ${
          isDark ? "text-[#f8f4e8]" : "text-[#1b3c2a]"
        } ${isCentered ? "mx-auto" : ""}`}
      >
        {title}
      </h2>
      {description ? (
        <p
          className={`mt-4 max-w-2xl text-[0.95rem] leading-7 sm:text-base sm:leading-8 ${
            isCentered ? "mx-auto" : ""
          } ${isDark ? "text-[#d0ddcd]" : "text-[#5f7064]"}`}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

function AboutHero() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const fadeUp = (delay: number, y = 20) => ({
    initial: prefersReducedMotion ? false : { opacity: 0, y },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: prefersReducedMotion ? 0 : 0.65,
      delay: prefersReducedMotion ? 0 : delay,
      ease: ABOUT_EASE,
    },
  });

  return (
    <section
      aria-labelledby="about-hero-title"
      className="relative isolate overflow-hidden border-b border-[#d8dfd3] bg-[linear-gradient(135deg,#f9f5ea_0%,#f2eee2_48%,#e7ecdf_100%)]"
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 -z-10 size-72 rounded-full bg-[radial-gradient(circle,rgba(197,214,181,0.55),transparent_68%)] blur-2xl sm:size-[26rem]"
        animate={
          prefersReducedMotion
            ? undefined
            : { x: [0, 12, 0], y: [0, 18, 0] }
        }
        transition={{
          duration: 16,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-20 -z-10 size-80 rounded-full bg-[radial-gradient(circle,rgba(221,209,176,0.52),transparent_68%)] blur-3xl sm:size-[30rem]"
        animate={
          prefersReducedMotion
            ? undefined
            : { x: [0, -14, 0], y: [0, -16, 0] }
        }
        transition={{
          duration: 19,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      />

      <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.03fr_0.97fr] lg:gap-16 lg:px-12 lg:py-24 xl:gap-24">
        <div className="min-w-0">
          <motion.p
            {...fadeUp(0.02, 14)}
            className="mb-5 flex items-center gap-3 text-[0.68rem] font-semibold tracking-[0.22em] text-[#647b5d] uppercase"
          >
            <span aria-hidden="true" className="h-px w-8 bg-[#7f9474]" />
            About GreenBasket
          </motion.p>

          <motion.h1
            id="about-hero-title"
            {...fadeUp(0.08, 26)}
            className="max-w-[14ch] font-serif text-[clamp(2.85rem,6vw,5.6rem)] leading-[0.95] tracking-[-0.055em] text-[#173725] text-balance"
          >
            Freshness, Quality{" "}
            <span className="italic text-[#2f6548]">&amp;</span> Care in Every
            Basket.
          </motion.h1>

          <motion.p
            {...fadeUp(0.16)}
            className="mt-6 max-w-xl text-base leading-8 text-[#586b5d] sm:text-lg"
          >
            GreenBasket makes everyday grocery shopping simpler with a
            thoughtfully designed marketplace for fresh products and convenient
            shopping.
          </motion.p>

          <motion.div
            {...fadeUp(0.24)}
            className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 sm:mt-10"
          >
            <MotionButtonFeedback>
              <ButtonLink
                href="/shop"
                size="lg"
                className="group/hero-cta h-12 gap-2.5 rounded-sm bg-[#1d4934] px-6 text-sm font-semibold text-[#f8f5ea] shadow-[0_18px_34px_-22px_rgba(20,55,35,0.9)] transition-colors duration-300 hover:bg-[#153a29] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3f6a4b] motion-reduce:transition-none"
              >
                Explore the shop
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover/hero-cta:translate-x-1 motion-reduce:transition-none"
                />
              </ButtonLink>
            </MotionButtonFeedback>
            <Link
              href="/contact"
              className="group/hero-link inline-flex h-11 items-center gap-2 text-sm font-semibold text-[#234a35] underline decoration-current/30 underline-offset-[6px] transition-colors duration-300 hover:decoration-current focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3f6a4b] motion-reduce:transition-none"
            >
              Get in touch
              <ArrowRight
                aria-hidden="true"
                className="size-3.5 -rotate-45 transition-transform duration-300 group-hover/hero-link:translate-x-0.5 group-hover/hero-link:-translate-y-0.5 motion-reduce:transition-none"
              />
            </Link>
          </motion.div>

          <motion.div
            {...fadeUp(0.32)}
            className="mt-10 flex max-w-xl flex-wrap gap-x-6 gap-y-3 border-t border-[#ccd5c5] pt-5 text-xs font-medium leading-5 text-[#5b6d5f] sm:text-[0.8rem]"
          >
            <span className="inline-flex items-center gap-2">
              <Check
                aria-hidden="true"
                className="size-4 shrink-0 text-[#47724f]"
                strokeWidth={2}
              />
              Listings from participating stores
            </span>
            <span className="inline-flex items-center gap-2">
              <Check
                aria-hidden="true"
                className="size-4 shrink-0 text-[#47724f]"
                strokeWidth={2}
              />
              Cash on Delivery &amp; Stripe Checkout
            </span>
          </motion.div>
        </div>

        <motion.div
          initial={
            prefersReducedMotion
              ? false
              : { opacity: 0, scale: 0.955, y: 22 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.85,
            delay: prefersReducedMotion ? 0 : 0.16,
            ease: ABOUT_EASE,
          }}
          className="relative mx-auto w-full min-w-0 max-w-[520px] pr-4 pb-4 sm:pr-5 sm:pb-5 lg:max-w-none"
        >
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-4 right-0 top-4 border border-[#aebfa6] sm:left-5 sm:top-5"
          />

          <div className="relative overflow-hidden border border-[#b7c5af] bg-[#dde4d6] shadow-[0_36px_70px_-42px_rgba(15,42,28,0.6)]">
            <ProductImage
              src="/about/hero-produce.jpg"
              alt="Neat rows of fresh peppers, leafy greens, broccoli, and squash on a grocery market display"
              priority
              className="aspect-[4/5] w-full sm:aspect-[16/12] lg:aspect-[4/5]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(12,36,24,0)_55%,rgba(12,36,24,0.28)_100%)]"
            />
            <div className="absolute left-4 top-4 flex items-center gap-2 rounded-sm border border-[#f1ecdd]/70 bg-[#f9f5e9]/95 px-3 py-2 text-[0.62rem] font-semibold tracking-[0.16em] text-[#234a34] uppercase shadow-sm sm:left-5 sm:top-5">
              <Leaf aria-hidden="true" className="size-3.5" />
              The everyday marketplace
            </div>
          </div>

          <div className="absolute bottom-0 left-4 max-w-[calc(100%-3rem)] border border-[#d4dccd] bg-[#fbf9f2]/95 px-4 py-3 shadow-[0_18px_36px_-24px_rgba(19,48,32,0.55)] sm:left-6 sm:px-5 sm:py-4">
            <p className="text-[0.62rem] font-semibold tracking-[0.18em] text-[#708468] uppercase">
              Thoughtfully gathered
            </p>
            <p className="mt-1 font-serif text-lg leading-tight tracking-[-0.02em] text-[#1b3c2a] sm:text-xl">
              Store listings, in one clear place.
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function OurStory() {
  return (
    <section
      id="about-story"
      aria-labelledby="about-story-title"
      className="bg-[#f7f4eb]"
    >
      <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20 lg:px-12 lg:py-28">
        <MotionReveal className="relative order-2 mx-auto w-full max-w-[540px] pr-8 pb-12 sm:pr-16 sm:pb-14 lg:order-1 lg:max-w-none">
          <div className="overflow-hidden border border-[#cdd7c7] bg-[#e4e9dd] shadow-[0_32px_60px_-42px_rgba(19,48,32,0.55)]">
            <ProductImage
              src="/about/story-flatlay.jpg"
              alt="Fresh vegetables and fruit arranged around a wooden cutting board"
              className="aspect-[4/5] w-full"
            />
          </div>

          <div className="absolute bottom-0 right-0 w-[46%] overflow-hidden border-[6px] border-[#f7f4eb] bg-[#dde4d6] shadow-[0_24px_44px_-28px_rgba(19,48,32,0.6)] sm:w-[44%]">
            <ProductImage
              src="/about/story-market.jpg"
              alt="A market produce display filled with leafy greens, carrots, and radishes"
              className="aspect-[4/3] w-full"
            />
          </div>

          <div className="absolute left-3 top-5 border border-[#d5ddcf] bg-[#fbf9f2]/95 px-3 py-2 shadow-sm sm:left-5 sm:top-6">
            <p className="text-[0.6rem] font-semibold tracking-[0.18em] text-[#6e8367] uppercase">
              Gathered with care
            </p>
          </div>
        </MotionReveal>

        <div className="order-1 min-w-0 lg:order-2">
          <SectionIntro
            eyebrow="Our Story"
            titleId="about-story-title"
            title={
              <>
                A clearer way to bring groceries{" "}
                <span className="italic text-[#2f6548]">together.</span>
              </>
            }
          />

          <div className="mt-6 space-y-5 text-[0.95rem] leading-8 text-[#5c6e61] sm:text-base">
            <p>
              <span className="float-left mr-2.5 font-serif text-[3.6rem] leading-[0.78] text-[#2f6548]">
                G
              </span>
              reenBasket brings product listings and store details from
              participating stores into one online marketplace. Instead of
              moving between scattered sources, customers can browse what
              stores have listed, review the details that matter, and build a
              basket in one thoughtful place.
            </p>
            <p>
              The marketplace is designed around the rhythm of the weekly shop:
              discover what is available, compare the details, and move from
              browsing to checkout without unnecessary friction. Product
              availability and prices come from current store listings and may
              change, so the details shown at checkout are used to place your
              order.
            </p>
          </div>

          <blockquote className="mt-8 border-l-2 border-[#2f6548] pl-5 font-serif text-xl leading-snug tracking-[-0.02em] text-[#1d422e] sm:text-2xl">
            “Good food choices feel easier when the details are clear.”
          </blockquote>

          <Link
            href="/shop"
            className="group/story-link mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#234a35] underline decoration-current/35 underline-offset-[6px] transition-colors hover:decoration-current focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3f6a4b] motion-reduce:transition-none"
          >
            Browse the marketplace
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform duration-300 group-hover/story-link:translate-x-1 motion-reduce:transition-none"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}

function ShoppingJourney() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section
      id="about-experience"
      aria-labelledby="about-experience-title"
      className="border-y border-[#d5decf] bg-[#edf0e7]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <SectionIntro
          eyebrow="Our Shopping Experience"
          titleId="about-experience-title"
          title={
            <>
              A clear path from first look to{" "}
              <span className="italic text-[#2f6548]">final order.</span>
            </>
          }
          description="From discovering a store’s listings to following your order, every step is designed to keep the details clear and the next action obvious."
          align="center"
          className="mx-auto max-w-3xl text-center"
        />

        <div className="relative mt-14 sm:mt-16">
          <div
            aria-hidden="true"
            className="absolute bottom-2 left-[21px] top-2 w-[2px] overflow-hidden bg-[#c8d4c2] md:left-1/2 md:-translate-x-1/2"
          >
            <motion.div
              className="h-full w-full origin-top bg-[#2f6548]"
              initial={
                prefersReducedMotion ? false : { scaleY: 0 }
              }
              whileInView={
                prefersReducedMotion ? undefined : { scaleY: 1 }
              }
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 1.15, ease: ABOUT_EASE }}
            />
          </div>

          <ol className="space-y-6 md:space-y-2">
            {JOURNEY_STEPS.map((step, index) => {
              const alignRight = index % 2 === 1;
              const StepIcon = step.Icon;

              return (
                <li
                  key={step.number}
                  className="relative pl-16 md:grid md:grid-cols-2 md:gap-x-16 md:pl-0"
                >
                  <MotionReveal
                    delay={index * 0.06}
                    className={`h-full ${
                      alignRight
                        ? "md:col-start-2 md:pl-6 lg:pl-10"
                        : "md:col-start-1 md:row-start-1 md:pr-6 md:text-right lg:pr-10"
                    }`}
                  >
                    <article className="group relative h-full border border-[#cfd9c9] bg-[#fbf9f2] p-5 shadow-[0_18px_34px_-30px_rgba(24,58,38,0.55)] transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-[#a9bfa1] hover:shadow-[0_22px_38px_-28px_rgba(24,58,38,0.5)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6">
                      <div
                        className={`flex items-center gap-3 ${
                          alignRight ? "" : "md:justify-end"
                        }`}
                      >
                        <span className="flex size-9 items-center justify-center rounded-full border border-[#c7d4c1] bg-[#eef2e8] text-[#2f6548] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none">
                          <StepIcon
                            aria-hidden="true"
                            className="size-4"
                            strokeWidth={1.7}
                          />
                        </span>
                        <span className="text-[0.64rem] font-semibold tracking-[0.18em] text-[#6a8063] uppercase">
                          Step {step.number}
                        </span>
                      </div>
                      <h3 className="mt-4 font-serif text-2xl leading-tight tracking-[-0.025em] text-[#1b3c2a]">
                        {step.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-7 text-[#5f7064]">
                        {step.description}
                      </p>
                    </article>
                  </MotionReveal>

                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-6 flex size-11 items-center justify-center rounded-full border-2 border-[#2f6548] bg-[#f7f4eb] text-[#1f4d37] shadow-[0_0_0_5px_#edf0e7] md:left-1/2 md:top-8 md:-translate-x-1/2"
                  >
                    <StepIcon className="size-[18px]" strokeWidth={1.7} />
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

function AnimatedCount({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [animatedValue, setAnimatedValue] = useState(0);
  const canAnimate =
    !prefersReducedMotion &&
    value > 0 &&
    typeof IntersectionObserver !== "undefined";

  useEffect(() => {
    if (!canAnimate) return;

    const node = ref.current;
    if (!node) return;

    let frame = 0;
    const duration = 1100;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;

        observer.disconnect();
        let startTime: number | null = null;

        const tick = (now: number) => {
          if (startTime === null) startTime = now;
          const progress = Math.min(1, (now - startTime) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setAnimatedValue(Math.round(value * eased));

          if (progress < 1) {
            frame = window.requestAnimationFrame(tick);
          }
        };

        frame = window.requestAnimationFrame(tick);
      },
      { threshold: 0.35 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [canAnimate, value]);

  const shownValue = canAnimate ? animatedValue : value;

  return (
    <span ref={ref}>
      <span aria-hidden="true">{formatAboutStat(shownValue)}</span>
      <span className="sr-only">{formatAboutStat(value)}</span>
    </span>
  );
}

function MarketplaceStats() {
  const [statsState, setStatsState] = useState<{
    status: StatsStatus;
    stats: AboutStats;
  }>({
    status: "loading",
    stats: EMPTY_ABOUT_STATS,
  });

  useEffect(() => {
    const controller = new AbortController();

    async function loadStats() {
      const [productsResult, storesResult] = await Promise.allSettled([
        productApi.list({ page: 1, limit: 60 }, controller.signal),
        storeApi.list(controller.signal),
      ]);

      if (controller.signal.aborted) return;

      const productData =
        productsResult.status === "fulfilled" ? productsResult.value : null;
      const storeData =
        storesResult.status === "fulfilled" ? storesResult.value : null;

      const stats = deriveAboutStats({
        products: productData?.products ?? null,
        totalProducts: productData?.pagination?.total,
        totalProductPages: productData?.pagination?.totalPages,
        storeCount: storeData ? storeData.stores.length : null,
      });

      setStatsState({
        status: hasAnyAboutStat(stats) ? "ready" : "unavailable",
        stats,
      });
    }

    loadStats().catch(() => {
      if (!controller.signal.aborted) {
        setStatsState({
          status: "unavailable",
          stats: EMPTY_ABOUT_STATS,
        });
      }
    });

    return () => controller.abort();
  }, []);

  const { stats } = statsState;
  const statItems: StatItem[] = [
    stats.products !== null
      ? {
          key: "products",
          label: "Available products",
          detail: "Active products in the public catalogue.",
          value: stats.products,
          Icon: Package,
        }
      : null,
    stats.categories !== null
      ? {
          key: "categories",
          label: "Product categories",
          detail: "Distinct categories across the active catalogue.",
          value: stats.categories,
          Icon: Tags,
        }
      : null,
    stats.stores !== null
      ? {
          key: "stores",
          label: "Active stores",
          detail: "Participating stores listed on GreenBasket.",
          value: stats.stores,
          Icon: Store,
        }
      : null,
  ].filter((item): item is StatItem => item !== null);

  return (
    <section
      id="about-stats"
      aria-labelledby="about-stats-title"
      className="bg-[#f7f4eb]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionIntro
            eyebrow="Our Impact, In View"
            titleId="about-stats-title"
            title={
              <>
                The marketplace, in{" "}
                <span className="italic text-[#2f6548]">real numbers.</span>
              </>
            }
            description="A live snapshot of the active products and stores available across GreenBasket at the moment this page loads."
            className="max-w-2xl"
          />

          <p className="flex shrink-0 items-center gap-2 text-xs leading-5 text-[#6a7c6d]">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${
                statsState.status === "ready"
                  ? "bg-[#4e7c57]"
                  : "bg-[#b7c3b1]"
              }`}
            />
            {statsState.status === "ready"
              ? "Live from the public catalogue"
              : statsState.status === "loading"
                ? "Loading live figures"
                : "Live figures unavailable"}
          </p>
        </div>

        {statsState.status === "loading" ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-10 grid gap-5 sm:grid-cols-3"
          >
            <span className="sr-only">Loading live marketplace figures…</span>
            {[0, 1, 2].map((placeholder) => (
              <div
                key={placeholder}
                aria-hidden="true"
                className="min-h-[15rem] border-t-2 border-[#c6d1c0] bg-[#fbf9f2]/60 p-6 motion-safe:animate-pulse sm:p-8"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="h-3 w-28 rounded-sm bg-[#dfe5da]" />
                  <span className="size-10 rounded-full bg-[#e5eadf]" />
                </div>
                <span className="mt-16 block h-12 w-24 rounded-sm bg-[#dfe5da]" />
                <span className="mt-5 block h-3 w-40 rounded-sm bg-[#e5eadf]" />
              </div>
            ))}
          </div>
        ) : statsState.status === "ready" ? (
          <>
            <div
              className={`mt-10 grid gap-5 ${
                statItems.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
              }`}
            >
              {statItems.map((item, index) => {
                const StatIcon = item.Icon;

                return (
                  <MotionReveal
                    key={item.key}
                    delay={index * 0.07}
                    className="h-full"
                  >
                    <article className="flex h-full min-h-[15rem] flex-col justify-between border-t-2 border-[#1d4934] bg-[#fbf9f2] p-6 shadow-[0_22px_42px_-36px_rgba(20,50,32,0.55)] sm:p-8">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[0.66rem] font-semibold tracking-[0.18em] text-[#667c60] uppercase">
                          {item.label}
                        </span>
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#c9d5c3] bg-[#eef2e8] text-[#2f6548]">
                          <StatIcon
                            aria-hidden="true"
                            className="size-[18px]"
                            strokeWidth={1.7}
                          />
                        </span>
                      </div>
                      <div className="mt-10">
                        <p className="font-serif text-6xl leading-none tracking-[-0.055em] text-[#173d2c] sm:text-7xl">
                          <AnimatedCount value={item.value} />
                        </p>
                        <p className="mt-4 max-w-xs text-sm leading-6 text-[#617265]">
                          {item.detail}
                        </p>
                      </div>
                    </article>
                  </MotionReveal>
                );
              })}
            </div>
            <p className="mt-5 text-xs leading-5 text-[#748478]">
              Figures reflect active public listings and stores when this page
              loads and may change as the catalogue updates.
            </p>
          </>
        ) : (
          <>
            <div className="mt-10 grid gap-px overflow-hidden border border-[#d3dccd] bg-[#d3dccd] sm:grid-cols-3">
              {FALLBACK_PRINCIPLES.map(({ title, description, Icon }) => (
                <div key={title} className="bg-[#fbf9f2] p-6 sm:p-8">
                  <Icon
                    aria-hidden="true"
                    className="size-6 text-[#2f6548]"
                    strokeWidth={1.6}
                  />
                  <h3 className="mt-6 font-serif text-2xl text-[#1b3c2a]">
                    {title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[#617265]">
                    {description}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs leading-5 text-[#748478]">
              Live marketplace figures are unavailable right now, so we’re
              sharing the principles that stay true either way.
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function MissionVision() {
  return (
    <section
      id="about-mission-vision"
      aria-labelledby="about-mission-title"
      className="border-t border-[#dfe4d8] bg-[#f7f4eb]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <SectionIntro
          eyebrow="Mission & Vision"
          titleId="about-mission-title"
          title={
            <>
              Two commitments behind{" "}
              <span className="italic text-[#2f6548]">every detail.</span>
            </>
          }
          description="One keeps us focused on the shopping experience in front of you today. The other keeps us looking toward what it can become."
          className="max-w-3xl"
        />

        <div className="mt-12 grid gap-5 lg:grid-cols-2 lg:gap-6">
          <MotionReveal className="h-full">
            <article className="group relative flex h-full min-h-[27rem] flex-col justify-between overflow-hidden rounded-sm bg-[linear-gradient(145deg,#153a29_0%,#1f4d37_58%,#2b5b42_100%)] p-7 text-[#f7f3e7] shadow-[0_30px_58px_-40px_rgba(15,42,28,0.75)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_34px_62px_-38px_rgba(15,42,28,0.7)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-9">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full border border-[#86a38b]/25"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -top-8 size-44 rounded-full border border-[#86a38b]/20"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-5 -right-2 font-serif text-[11rem] leading-none text-white/[0.045] select-none"
              >
                M
              </span>

              <div className="relative">
                <div className="flex items-center justify-between gap-4">
                  <span className="flex size-12 items-center justify-center rounded-full border border-[#7d9b83] bg-white/[0.06] text-[#dbe7d4] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105 motion-reduce:transition-none">
                    <Sprout
                      aria-hidden="true"
                      className="size-5"
                      strokeWidth={1.6}
                    />
                  </span>
                  <span className="text-[0.64rem] font-semibold tracking-[0.2em] text-[#bfd1b7] uppercase">
                    01 — Our Mission
                  </span>
                </div>

                <h3 className="mt-8 max-w-lg font-serif text-3xl leading-[1.08] tracking-[-0.035em] text-[#fbf7ec] sm:text-4xl">
                  Make everyday grocery shopping feel clear, connected, and
                  dependable.
                </h3>
                <p className="mt-5 max-w-xl text-sm leading-7 text-[#cfdccc] sm:text-base sm:leading-8">
                  GreenBasket brings listings from participating stores into one
                  marketplace, with the product details and pricing customers
                  need to make a considered choice.
                </p>
              </div>

              <ul className="relative mt-8 flex flex-wrap gap-x-5 gap-y-2.5 border-t border-[#436955] pt-5 text-xs font-medium text-[#dbe6d6] sm:text-sm">
                {[
                  "Store-connected listings",
                  "Clear product details",
                  "Straightforward basket building",
                ].map((item) => (
                  <li key={item} className="inline-flex items-center gap-2">
                    <Check
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-[#a9c59c]"
                      strokeWidth={2}
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          </MotionReveal>

          <MotionReveal delay={0.08} className="h-full">
            <article className="group relative flex h-full min-h-[27rem] flex-col justify-between overflow-hidden rounded-sm border border-[#d2dccb] bg-[linear-gradient(145deg,#fbf9f2_0%,#f2efe3_100%)] p-7 text-[#213b2b] shadow-[0_30px_58px_-44px_rgba(20,50,32,0.55)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_34px_62px_-40px_rgba(20,50,32,0.5)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-9">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-14 -top-16 size-52 rounded-full bg-[radial-gradient(circle,rgba(173,199,159,0.45),transparent_68%)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-5 -right-2 font-serif text-[11rem] leading-none text-[#1d4934]/[0.045] select-none"
              >
                V
              </span>

              <div className="relative">
                <div className="flex items-center justify-between gap-4">
                  <span className="flex size-12 items-center justify-center rounded-full border border-[#b9cbb3] bg-[#f4f6ee] text-[#2f6548] transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105 motion-reduce:transition-none">
                    <Compass
                      aria-hidden="true"
                      className="size-5"
                      strokeWidth={1.6}
                    />
                  </span>
                  <span className="text-[0.64rem] font-semibold tracking-[0.2em] text-[#6a8063] uppercase">
                    02 — Our Vision
                  </span>
                </div>

                <h3 className="mt-8 max-w-lg font-serif text-3xl leading-[1.08] tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl">
                  A simpler, more connected way to shop for the everyday.
                </h3>
                <p className="mt-5 max-w-xl text-sm leading-7 text-[#5f7064] sm:text-base sm:leading-8">
                  We want every visit to feel effortless — from discovering what
                  stores have listed to following an order — while continuing to
                  improve the experience for customers and participating
                  stores.
                </p>
              </div>

              <ul className="relative mt-8 flex flex-wrap gap-x-5 gap-y-2.5 border-t border-[#d2dccb] pt-5 text-xs font-medium text-[#355541] sm:text-sm">
                {[
                  "Thoughtful product discovery",
                  "A clear path to checkout",
                  "Continuous improvement",
                ].map((item) => (
                  <li key={item} className="inline-flex items-center gap-2">
                    <Check
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-[#4e7c57]"
                      strokeWidth={2}
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          </MotionReveal>
        </div>
      </div>
    </section>
  );
}

function CoreValues() {
  return (
    <section
      id="about-values"
      aria-labelledby="about-values-title"
      className="border-y border-[#ddd8ca] bg-[#f0eee4]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <SectionIntro
          eyebrow="Our Core Values"
          titleId="about-values-title"
          title={
            <>
              Six principles behind{" "}
              <span className="italic text-[#2f6548]">every detail.</span>
            </>
          }
          description="They shape how the marketplace is designed, how information is presented, and how we keep improving the experience."
          align="center"
          className="mx-auto max-w-3xl text-center"
        />

        <div className="mt-12 grid gap-px overflow-hidden border border-[#d3dccd] bg-[#d3dccd] sm:grid-cols-2 lg:grid-cols-3">
          {CORE_VALUES.map((value, index) => {
            const ValueIcon = value.Icon;

            return (
              <MotionReveal
                key={value.number}
                delay={(index % 3) * 0.06}
                className="h-full"
              >
                <article className="group flex h-full min-h-[17rem] flex-col bg-[#fbf9f2] p-6 transition-colors duration-300 hover:bg-[#f2f5ec] motion-reduce:transition-none sm:p-7">
                  <div className="flex items-center justify-between gap-4">
                    <span className="flex size-11 items-center justify-center rounded-sm border border-[#c7d4c1] bg-[#eef2e8] text-[#2f6548] transition-[transform,background-color] duration-300 group-hover:-rotate-6 group-hover:scale-105 group-hover:bg-[#e4ecd9] motion-reduce:transition-none">
                      <ValueIcon
                        aria-hidden="true"
                        className="size-5"
                        strokeWidth={1.6}
                      />
                    </span>
                    <span className="font-serif text-2xl italic text-[#8da086]">
                      {value.number}
                    </span>
                  </div>
                  <h3 className="mt-7 font-serif text-2xl leading-tight tracking-[-0.025em] text-[#1b3c2a]">
                    {value.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[#5f7064]">
                    {value.description}
                  </p>
                </article>
              </MotionReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function WhyChooseGreenBasket() {
  return (
    <section
      id="about-why"
      aria-labelledby="about-why-title"
      className="bg-[#f7f4eb]"
    >
      <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16 lg:px-12 lg:py-24">
        <div className="min-w-0">
          <SectionIntro
            eyebrow="Why Choose GreenBasket"
            titleId="about-why-title"
            title={
              <>
                Thoughtful tools for the{" "}
                <span className="italic text-[#2f6548]">weekly shop.</span>
              </>
            }
            description="Every benefit below is part of the marketplace you can use today — no promises about services that are not there."
          />

          <div className="mt-8 border-l-2 border-[#315b42] pl-5">
            <p className="font-serif text-xl leading-snug tracking-[-0.02em] text-[#1d422e] sm:text-2xl">
              Less friction between a good idea for dinner and the basket that
              makes it happen.
            </p>
          </div>

          <ButtonLink
            href="/shop"
            variant="outline"
            className="group/why-cta mt-8 h-11 w-fit rounded-sm border-[#b9c9b2] bg-transparent px-5 text-sm font-semibold text-[#234a35] hover:bg-[#eef2e8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3f6a4b]"
          >
            Browse the shop
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform duration-300 group-hover/why-cta:translate-x-1 motion-reduce:transition-none"
            />
          </ButtonLink>
        </div>

        <div className="grid gap-px overflow-hidden border border-[#d4dccf] bg-[#d4dccf] sm:grid-cols-2">
          {BENEFITS.map((benefit, index) => {
            const BenefitIcon = benefit.Icon;

            return (
              <MotionReveal
                key={benefit.title}
                delay={(index % 2) * 0.06}
                className="h-full"
              >
                <article className="group flex h-full flex-col bg-[#f7f4eb] p-6 transition-colors duration-300 hover:bg-[#fbf9f2] motion-reduce:transition-none sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-sm border border-[#c7d4c1] bg-[#eef2e8] text-[#2f6548] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none">
                      <BenefitIcon
                        aria-hidden="true"
                        className="size-5"
                        strokeWidth={1.6}
                      />
                    </span>
                    <span className="text-[0.62rem] font-semibold tracking-[0.18em] text-[#8b9a86] uppercase">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-6 font-serif text-[1.45rem] leading-tight tracking-[-0.025em] text-[#1b3c2a]">
                    {benefit.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-7 text-[#5f7064]">
                    {benefit.description}
                  </p>
                </article>
              </MotionReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function OurPromise() {
  return (
    <section
      id="about-promise"
      aria-labelledby="about-promise-title"
      className="border-y border-[#ddd6c7] bg-[#eee8da]"
    >
      <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:px-12 lg:py-24">
        <MotionReveal className="relative order-2 mx-auto w-full max-w-[480px] pl-4 pt-4 sm:pl-5 sm:pt-5 lg:order-1 lg:max-w-none">
          <div
            aria-hidden="true"
            className="absolute left-0 top-0 h-[68%] w-[72%] border border-[#b9ad98] bg-[#e3dbc9]"
          />
          <div className="relative overflow-hidden border border-[#c9bda7] bg-[#1a1f1a] shadow-[0_36px_64px_-38px_rgba(34,28,18,0.6)]">
            <ProductImage
              src="/about/promise-stilllife.jpg"
              alt="A dark, editorial still life of radishes, carrots, cabbage, and tomatoes"
              className="aspect-[4/5] w-full"
            />
          </div>
          <div className="absolute bottom-5 right-3 max-w-[15rem] border border-[#d6cebd] bg-[#fbf8ef] px-4 py-3 shadow-[0_18px_34px_-24px_rgba(40,32,20,0.55)] sm:right-5">
            <p className="flex items-center gap-2 text-[0.62rem] font-semibold tracking-[0.17em] text-[#6d7f63] uppercase">
              <Leaf
                aria-hidden="true"
                className="size-3.5 text-[#3d6b4d]"
                strokeWidth={1.8}
              />
              Our standard
            </p>
            <p className="mt-1 font-serif text-lg leading-tight text-[#1b3c2a]">
              Honest details. Your choice.
            </p>
          </div>
        </MotionReveal>

        <div className="order-1 min-w-0 lg:order-2">
          <SectionIntro
            eyebrow="Our Promise"
            titleId="about-promise-title"
            title={
              <>
                Clarity first.{" "}
                <span className="italic text-[#2f6548]">Choice always.</span>
              </>
            }
          />

          <div className="mt-6 space-y-5 text-[0.95rem] leading-8 text-[#5c6a5d] sm:text-base">
            <p>
              The best grocery choice is the one that fits your table. Our
              promise is to keep the information in front of you — what
              participating stores have listed, what each item costs, and what
              the checkout details confirm — so you can decide with confidence.
            </p>
            <p>
              We focus on making the path from browsing to basket
              straightforward, while keeping every listing grounded in the
              details stores provide.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2.5 text-sm font-medium text-[#2a4a36]">
            {[
              "Store-listed product details",
              "Prices shown in plain sight",
              "Totals confirmed at checkout",
            ].map((item) => (
              <span key={item} className="inline-flex items-center gap-2">
                <Check
                  aria-hidden="true"
                  className="size-4 shrink-0 text-[#3d6b4d]"
                  strokeWidth={2}
                />
                {item}
              </span>
            ))}
          </div>

          <div className="mt-8 flex gap-4 border border-[#d2c8b5] bg-[#f8f4e8]/85 p-5 sm:p-6">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#c2b8a4] bg-[#fdfaf2] text-[#2f6548]">
              <ShieldCheck
                aria-hidden="true"
                className="size-5"
                strokeWidth={1.6}
              />
            </span>
            <div>
              <h3 className="font-serif text-xl leading-snug text-[#1d3d2b]">
                A note on freshness &amp; information
              </h3>
              <p className="mt-2 text-sm leading-7 text-[#5d6c5f]">
                Product descriptions, availability, and prices come from store
                listings and may change. GreenBasket does not independently
                certify product freshness or organic status. Review the details
                in the shop and at checkout before ordering.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section
      id="about-cta"
      aria-labelledby="about-cta-title"
      className="bg-[#f7f4eb]"
    >
      <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-16 sm:px-8 sm:pb-20 sm:pt-20 lg:px-12 lg:pb-24 lg:pt-24">
        <div className="relative isolate overflow-hidden rounded-sm bg-[linear-gradient(135deg,#153a29_0%,#1f4d37_54%,#2c5f44_100%)] px-6 py-16 text-center text-[#f8f4e8] shadow-[0_34px_66px_-42px_rgba(15,42,28,0.75)] sm:px-12 sm:py-20 lg:px-20 lg:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 -z-10 size-72 rounded-full border border-[#7b9c82]/30"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 -top-10 -z-10 size-44 rounded-full border border-[#7b9c82]/20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -right-24 -z-10 size-80 rounded-full bg-[radial-gradient(circle,rgba(196,216,177,0.24),transparent_68%)] blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -right-12 -z-10 size-56 rounded-full border border-[#7b9c82]/25"
          />

          <MotionReveal className="relative mx-auto max-w-3xl">
            <p className="mb-5 flex items-center justify-center gap-3 text-[0.68rem] font-semibold tracking-[0.22em] text-[#c5d6bc] uppercase">
              <span aria-hidden="true" className="h-px w-7 bg-[#91aa91]" />
              Start your next basket
              <span aria-hidden="true" className="h-px w-7 bg-[#91aa91]" />
            </p>

            <h2
              id="about-cta-title"
              className="font-serif text-[clamp(2.7rem,5.6vw,5rem)] leading-[0.96] tracking-[-0.055em] text-[#fbf7ec] text-balance"
            >
              Make Every Basket{" "}
              <span className="italic text-[#d8e5cd]">Better.</span>
            </h2>

            <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-[#d0ddcd] sm:text-lg">
              Discover a simpler way to shop for your everyday grocery
              essentials.
            </p>

            <div className="mt-9 flex flex-col items-center gap-5">
              <MotionButtonFeedback>
                <ButtonLink
                  href="/shop"
                  size="lg"
                  className="group/cta h-12 gap-2.5 rounded-sm bg-[#f3ead4] px-7 text-sm font-semibold text-[#173d2c] shadow-[0_18px_34px_-20px_rgba(0,0,0,0.65)] transition-colors duration-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8e5cd] motion-reduce:transition-none"
                >
                  Explore Products
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-300 group-hover/cta:translate-x-1 motion-reduce:transition-none"
                  />
                </ButtonLink>
              </MotionButtonFeedback>

              <p className="text-sm text-[#cfdccc]">
                Questions first?{" "}
                <Link
                  href="/contact"
                  className="font-semibold text-[#f8f4e8] underline decoration-current/40 underline-offset-4 transition-colors hover:decoration-current focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8e5cd] motion-reduce:transition-none"
                >
                  Get in touch
                </Link>
              </p>
            </div>
          </MotionReveal>
        </div>
      </div>
    </section>
  );
}

export function AboutPageExperience() {
  return (
    <div className="overflow-x-clip bg-[#f7f4eb] text-[#213b2b]">
      <AboutHero />
      <OurStory />
      <ShoppingJourney />
      <MarketplaceStats />
      <MissionVision />
      <CoreValues />
      <WhyChooseGreenBasket />
      <OurPromise />
      <FinalCta />
    </div>
  );
}

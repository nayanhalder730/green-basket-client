import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Leaf, ShoppingBasket, Store } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About GreenBasket | A thoughtful grocery marketplace",
  description:
    "Learn about GreenBasket's marketplace experience for browsing groceries and store listings.",
};

const principles = [
  {
    number: "01",
    title: "A clear view of the catalogue",
    description:
      "Browse product details, listed prices, and store information together as you decide what belongs in your basket.",
    Icon: ShoppingBasket,
  },
  {
    number: "02",
    title: "Connected to participating stores",
    description:
      "GreenBasket brings product listings from participating stores into one online marketplace experience.",
    Icon: Store,
  },
  {
    number: "03",
    title: "Made for everyday choices",
    description:
      "Explore the available selection, review the details, and choose the groceries that suit your household.",
    Icon: Leaf,
  },
] as const;

export default function AboutPage() {
  return (
    <div className="overflow-x-clip bg-[#f5f3eb] text-[#213b2b]">
      <section className="mx-auto grid max-w-[1440px] gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:px-12 lg:py-24">
        <div>
          <p className="mb-4 text-[0.68rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
            About GreenBasket
          </p>
          <h1 className="max-w-3xl font-serif text-4xl leading-[1.04] tracking-[-0.045em] text-[#1b3c2a] sm:text-5xl lg:text-6xl">
            Good food shopping starts with a clearer choice.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-[#617064] sm:text-lg sm:leading-8">
            GreenBasket is an online grocery marketplace where customers can
            browse products listed by participating stores, review the details,
            and put together a basket for checkout.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <ButtonLink
              href="/shop"
              className="min-h-11 rounded-sm bg-[#1d4934] px-5 text-white hover:bg-[#153a29]"
            >
              Explore the shop <ArrowRight aria-hidden="true" />
            </ButtonLink>
            <Link
              href="/contact"
              className="text-sm font-semibold text-[#31573d] underline-offset-4 hover:underline"
            >
              Get in touch
            </Link>
          </div>
        </div>

        <div className="relative isolate min-h-[19rem] overflow-hidden border border-[#c9d4c3] bg-[#e8ebdf] p-6 sm:min-h-[25rem] sm:p-9">
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-[#dce4d5]" />
          <div className="relative flex h-full min-h-[16rem] flex-col justify-between sm:min-h-[19rem]">
            <div className="flex items-start justify-between gap-4">
              <p className="max-w-48 text-[0.66rem] font-semibold tracking-[0.16em] text-[#718460] uppercase">
                Browse thoughtfully
              </p>
              <span className="flex size-12 items-center justify-center rounded-full border border-[#b8c7b2] bg-[#f5f3eb] text-[#31573d] sm:size-14">
                <Leaf aria-hidden="true" className="size-6" />
              </span>
            </div>
            <div className="grid grid-cols-3 items-end gap-3 sm:gap-5">
              <div className="flex aspect-square items-center justify-center border border-[#c9d4c3] bg-[#f5f3eb] text-[#31573d]">
                <ShoppingBasket aria-hidden="true" className="size-9 sm:size-12" strokeWidth={1.3} />
              </div>
              <div className="flex aspect-square items-center justify-center border border-[#c9d4c3] bg-[#edf0e6] text-[#52714c]">
                <Leaf aria-hidden="true" className="size-10 sm:size-14" strokeWidth={1.2} />
              </div>
              <div className="flex aspect-square items-center justify-center border border-[#c9d4c3] bg-[#f5f3eb] text-[#31573d]">
                <Store aria-hidden="true" className="size-9 sm:size-12" strokeWidth={1.3} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#d8dfd3] bg-[#eeefe7]">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-14 sm:px-8 sm:py-18 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:px-12 lg:py-20">
          <div>
            <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
              Our story
            </p>
            <h2 className="max-w-md font-serif text-3xl leading-tight tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl">
              A marketplace built around the weekly shop.
            </h2>
          </div>
          <div className="max-w-3xl space-y-5 text-sm leading-7 text-[#617064] sm:text-base sm:leading-8">
            <p>
              GreenBasket brings product listings and store details into one
              place, so customers can explore what participating stores have
              listed before choosing what to order.
            </p>
            <p>
              The marketplace is designed to make browsing and basket building
              feel straightforward. Product availability and prices are shown
              from current store listings and can change; the details presented
              during checkout are used to place an order.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="grid gap-8 border-b border-[#d9dfd4] pb-7 md:grid-cols-2 md:gap-12">
          <div>
            <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
              Our mission
            </p>
            <h2 className="font-serif text-3xl leading-tight tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl">
              Make everyday grocery shopping easier to navigate.
            </h2>
          </div>
          <p className="self-end text-sm leading-7 text-[#617064] sm:text-base">
            We aim to give customers a convenient way to explore grocery
            listings, understand the information stores provide, and build an
            online basket around their needs.
          </p>
        </div>

        <div className="grid gap-8 pt-8 md:grid-cols-2 md:gap-12">
          <div>
            <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
              Our vision
            </p>
            <h2 className="font-serif text-3xl leading-tight tracking-[-0.035em] text-[#1b3c2a] sm:text-4xl">
              A more connected way to find the groceries you need.
            </h2>
          </div>
          <p className="self-end text-sm leading-7 text-[#617064] sm:text-base">
            GreenBasket’s vision is to keep improving the online marketplace
            experience for customers and participating stores, with useful
            product information and a clear path from browsing to checkout.
          </p>
        </div>
      </section>

      <section className="bg-[#1d4934] py-16 text-[#f5f3eb] sm:py-20">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="mb-9 max-w-2xl">
            <p className="mb-3 text-[0.66rem] font-semibold tracking-[0.18em] text-[#c1d0b9] uppercase">
              The GreenBasket approach
            </p>
            <h2 className="font-serif text-3xl tracking-[-0.035em] sm:text-4xl">
              What makes GreenBasket different
            </h2>
          </div>
          <div className="grid gap-0 sm:grid-cols-2 lg:grid-cols-3">
            {principles.map(({ number, title, description, Icon }) => (
              <article
                key={number}
                className="border-t border-[#59765f] py-6 sm:px-5 sm:first:pl-0 lg:px-7 lg:first:pl-0"
              >
                <div className="mb-6 flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-[0.14em] text-[#b9cbb1]">
                    {number}
                  </span>
                  <Icon aria-hidden="true" className="size-5 text-[#c1d0b9]" strokeWidth={1.6} />
                </div>
                <h3 className="font-serif text-xl text-white">{title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-6 text-[#d0ddcd]">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1440px] gap-5 px-5 py-14 sm:px-8 sm:py-18 lg:grid-cols-[1fr_auto] lg:items-center lg:px-12">
        <div>
          <p className="mb-2 text-[0.66rem] font-semibold tracking-[0.18em] text-[#718460] uppercase">
            Freshness &amp; customer experience
          </p>
          <h2 className="font-serif text-2xl tracking-[-0.025em] text-[#1b3c2a] sm:text-3xl">
            Helpful details, with room for you to choose.
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#617064]">
            Product descriptions, availability, and prices come from store
            listings. Review those details in the shop and at checkout; GreenBasket
            does not independently certify product freshness or organic status.
          </p>
        </div>
        <ButtonLink
          href="/shop"
          variant="outline"
          className="min-h-11 w-fit rounded-sm border-[#c3cfbf] bg-transparent text-[#284a34]"
        >
          Browse groceries <ArrowRight aria-hidden="true" />
        </ButtonLink>
      </section>
    </div>
  );
}

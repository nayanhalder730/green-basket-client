import Link from "next/link";
import { ArrowRight, Sprout } from "lucide-react";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh overflow-hidden bg-[#f7f6ef] text-[#203a2b]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full border border-[#d8dfd2] sm:size-[28rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-24 size-96 rounded-full bg-[#e8ecdf]"
      />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col px-5 py-7 sm:px-8 sm:py-10 lg:px-12">
        <Link
          href="/"
          aria-label="GreenBasket home"
          className="flex w-fit items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-[#1d4934] text-[#f3ead4]">
            <Sprout aria-hidden="true" className="size-5" />
          </span>
          <span className="font-serif text-xl font-semibold tracking-[-0.04em]">
            GreenBasket
          </span>
        </Link>

        <section className="flex flex-1 items-center py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="font-mono text-sm font-medium tracking-[0.22em] text-[#6d806e]">
              404 · PAGE NOT FOUND
            </p>
            <h1 className="mt-5 font-serif text-5xl leading-[1.05] tracking-[-0.045em] text-[#1d3e2c] sm:text-7xl">
              This path has gone a little wild.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#657367] sm:text-lg">
              We couldn’t find the page you were looking for. Head back to the
              market and we’ll help you find something fresh.
            </p>
            <nav aria-label="Page navigation" className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#214b35] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#183b2a] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f]"
              >
                Return home <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <Link
                href="/shop"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#bfcbbd] bg-[#fbfaf5] px-6 text-sm font-semibold text-[#284633] transition-colors hover:bg-[#eef1e8] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f]"
              >
                Visit the shop
              </Link>
            </nav>
          </div>
        </section>

        <p className="text-xs tracking-wide text-[#829082]">
          Fresh finds are just a turn away.
        </p>
      </div>
    </main>
  );
}

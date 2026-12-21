import Link from "next/link";
import { Sprout } from "lucide-react";

export function StorefrontFooter() {
  return (
    <footer className="border-t border-[#d9dfd4] bg-[#eeefe7] text-[#36513d]">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_0.7fr_0.7fr] md:py-14 lg:px-12">
        <div className="max-w-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
            aria-label="GreenBasket home"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-[#1d4934] text-[#f3ead4]">
              <Sprout aria-hidden="true" className="size-[18px]" />
            </span>
            <span className="font-serif text-xl font-semibold tracking-[-0.04em] text-[#1d4934]">
              GreenBasket
            </span>
          </Link>
          <p className="mt-4 text-sm leading-6 text-[#647267]">
            A grocery marketplace to browse products, store details and current
            prices from GreenBasket stores.
          </p>
        </div>

        <nav aria-label="Explore GreenBasket" className="grid content-start gap-3">
          <h2 className="text-[0.65rem] font-semibold tracking-[0.16em] text-[#7a8877] uppercase">
            Explore
          </h2>
          <Link className="w-fit text-sm hover:text-[#1d4934] hover:underline" href="/">
            Home
          </Link>
          <Link className="w-fit text-sm hover:text-[#1d4934] hover:underline" href="/shop">
            Shop
          </Link>
        </nav>

        <nav aria-label="Your account" className="grid content-start gap-3">
          <h2 className="text-[0.65rem] font-semibold tracking-[0.16em] text-[#7a8877] uppercase">
            Your account
          </h2>
          <Link className="w-fit text-sm hover:text-[#1d4934] hover:underline" href="/login">
            Sign in
          </Link>
          <Link className="w-fit text-sm hover:text-[#1d4934] hover:underline" href="/register">
            Create an account
          </Link>
        </nav>
      </div>

      <div className="border-t border-[#d9dfd4]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-4 text-xs text-[#788676] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p>© GreenBasket</p>
          <p>Product details and pricing reflect the live catalogue.</p>
        </div>
      </div>
    </footer>
  );
}

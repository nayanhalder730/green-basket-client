import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import {
  footerContact,
  footerCopyrightYear,
  footerSocialLinks,
} from "@/lib/site-config";

const quickLinks = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/cart", label: "Cart" },
] as const;

function SocialIcon({ label }: { label: (typeof footerSocialLinks)[number]["label"] }) {
  if (label === "YouTube") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none">
        <rect x="2.3" y="5" width="19.4" height="14" rx="4" fill="currentColor" />
        <path d="m10 9 5 3-5 3V9Z" className="fill-[#f5f6ef] group-hover:fill-[#173d2c]" />
      </svg>
    );
  }

  if (label === "Facebook") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="currentColor">
        <path d="M13.4 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.2V13H10v8h3.4Z" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.6" cy="6.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StorefrontFooter() {
  return (
    <footer className="border-t border-[#315542] bg-[#173d2c] text-[#f5f6ef]">
      <div className="mx-auto grid max-w-[1440px] gap-x-10 gap-y-11 px-5 py-12 sm:px-8 sm:py-14 md:grid-cols-2 lg:grid-cols-[1.45fr_0.7fr_0.95fr_0.7fr] lg:gap-12 lg:px-12 lg:py-16">
        <div className="max-w-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c6d7bc]"
            aria-label="GreenBasket home"
          >
            <BrandLogo
              size={56}
              className="rounded-full bg-[#f5f3eb] p-1"
            />
            <span className="font-serif text-2xl font-semibold tracking-[-0.045em] text-white">
              GreenBasket
            </span>
          </Link>
          <p className="mt-5 max-w-xs text-sm leading-6 text-[#c2d0c3]">
            A neighborhood of good food, brought together in one thoughtful
            grocery marketplace.
          </p>
          <p className="mt-4 text-xs leading-5 text-[#a9bfad]">
            Fresh finds from GreenBasket stores.
          </p>
        </div>

        <nav aria-label="Quick links" className="grid content-start gap-3">
          <h2 className="mb-1 font-serif text-lg text-white">Explore</h2>
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="w-fit text-sm text-[#c2d0c3] underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c6d7bc]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="grid content-start gap-3">
          <h2 className="mb-1 font-serif text-lg text-white">We’re here to help</h2>
          <a
            href={`mailto:${footerContact.email}`}
            className="inline-flex w-fit items-center gap-2.5 text-sm text-[#c2d0c3] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c6d7bc]"
          >
            <Mail aria-hidden="true" className="size-4 shrink-0 text-[#b9d39f]" />
            {footerContact.email}
          </a>
          <a
            href={footerContact.whatsappUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Chat with GreenBasket on WhatsApp at ${footerContact.whatsappDisplay}`}
            className="inline-flex w-fit items-center gap-2.5 text-sm text-[#c2d0c3] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c6d7bc]"
          >
            <MessageCircle aria-hidden="true" className="size-4 shrink-0 text-[#b9d39f]" />
            WhatsApp {footerContact.whatsappDisplay}
          </a>
          <p className="mt-1 text-xs text-[#a9bfad]">Temporary contact details</p>
        </div>

        <div className="grid content-start gap-4">
          <h2 className="font-serif text-lg text-white">Follow along</h2>
          <ul className="flex flex-wrap gap-2.5">
            {footerSocialLinks.map((social) => {
              return (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`GreenBasket on ${social.label} (opens in a new tab)`}
                    className="group inline-flex size-11 items-center justify-center rounded-full border border-[#52705a] text-[#e4ece0] transition-[background-color,border-color,color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#d3e0c9] hover:bg-[#dce8d5] hover:text-[#173d2c] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#c6d7bc] motion-reduce:transition-none"
                  >
                    <SocialIcon label={social.label} />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="border-t border-[#315542]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-4 text-xs text-[#b4c4b5] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p>© {footerCopyrightYear} GreenBasket. All rights reserved.</p>
          <p>Good food, chosen with care.</p>
        </div>
      </div>
    </footer>
  );
}

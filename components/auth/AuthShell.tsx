import Link from "next/link";
import type { ReactNode } from "react";
import {
  ShoppingBasket,
  Leaf,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const highlights = [
  {
    icon: ShoppingBag,
    title: "Local stores, one place",
    text: "Browse fresh produce and pantry staples from trusted neighbourhood shops.",
  },
  {
    icon: Truck,
    title: "Delivery that fits your day",
    text: "Simple checkout and clear order updates from cart to doorstep.",
  },
  {
    icon: ShieldCheck,
    title: "Built around your security",
    text: "Your session stays in protected HTTP-only cookies, never in browser storage.",
  },
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh w-full">
      <section className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-linear-to-br from-emerald-950 via-emerald-900 to-teal-900 px-12 py-14 text-white lg:flex xl:px-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-32 size-96 rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-40 size-[28rem] rounded-full bg-emerald-400/5 blur-3xl"
        />
        <Leaf
          aria-hidden="true"
          className="pointer-events-none absolute right-10 bottom-10 size-40 rotate-12 text-white/5"
        />

        <Link href="/" className="relative flex w-fit items-center gap-3 rounded-lg">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
            <ShoppingBasket className="size-5 text-emerald-200" aria-hidden="true" />
          </span>
          <span className="font-heading text-xl font-semibold tracking-tight">
            Green<span className="text-emerald-300">Basket</span>
          </span>
        </Link>

        <div className="relative max-w-lg">
          <Badge
            variant="outline"
            className="border-emerald-300/30 bg-emerald-300/10 text-emerald-200"
          >
            YOUR NEIGHBOURHOOD MARKET
          </Badge>
          <h2 className="font-heading mt-6 text-4xl leading-tight font-semibold tracking-tight xl:text-5xl">
            Good food,
            <br />
            <span className="text-emerald-300">gone in a flash.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-emerald-50/70">
            Fresh groceries from the stores you already trust, brought together
            in one calm, simple marketplace.
          </p>

          <ul className="mt-10 space-y-6">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/10">
                  <Icon className="size-4 text-emerald-200" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-heading text-sm font-medium">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-emerald-50/60">
                    {text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-emerald-100/50">
          © GreenBasket. Fresh thinking for everyday groceries.
        </p>
      </section>

      <section className="flex flex-1 flex-col bg-background">
        <div className="flex items-center justify-between px-6 py-6 sm:px-10 lg:justify-end">
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <ShoppingBasket className="size-4" aria-hidden="true" />
            </span>
            <span className="font-heading text-base font-semibold tracking-tight">
              Green<span className="text-emerald-600">Basket</span>
            </span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
            Secure sign-in
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-14 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </section>
    </main>
  );
}

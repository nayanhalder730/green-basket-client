"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ReceiptText } from "lucide-react";

const CUSTOMER_LINKS = [
  {
    href: "/dashboard/customer",
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    href: "/dashboard/customer/orders",
    label: "My orders",
    icon: ReceiptText,
  },
] as const;

export function CustomerDashboardNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Customer account"
      className="border-b border-[#dfe3d7] bg-[#fbfaf5]"
    >
      <div className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-4 sm:px-6">
        {CUSTOMER_LINKS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/dashboard/customer"
              ? pathname === href
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors motion-reduce:transition-none ${
                active
                  ? "border-[#315b42] text-[#244b36]"
                  : "border-transparent text-[#68766a] hover:text-[#244b36]"
              }`}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

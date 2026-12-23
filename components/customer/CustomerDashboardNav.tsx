"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ReceiptText, UserRound } from "lucide-react";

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
  {
    href: "/dashboard/customer/profile",
    label: "Profile",
    icon: UserRound,
  },
] as const;

export function CustomerDashboardNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Customer account"
      className="flex w-full flex-col gap-1"
    >
      <div className="flex w-full flex-col gap-1">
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
              className={`inline-flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors motion-reduce:transition-none ${
                active
                  ? "bg-[#edf4ed] text-[#244b36]"
                  : "text-[#68766a] hover:bg-[#f5f7f3] hover:text-[#244b36]"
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

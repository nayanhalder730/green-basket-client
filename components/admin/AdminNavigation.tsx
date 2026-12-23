"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Mail,
  Package,
  Store,
  UserRound,
  UsersRound,
} from "lucide-react";

const LINKS = [
  {
    href: "/dashboard/admin",
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    href: "/dashboard/admin/managers",
    label: "Store Managers",
    icon: UsersRound,
  },
  {
    href: "/dashboard/admin/stores",
    label: "Stores",
    icon: Store,
  },
  {
    href: "/dashboard/admin/products",
    label: "Products",
    icon: Package,
  },
  {
    href: "/dashboard/admin/orders",
    label: "Orders",
    icon: ClipboardList,
  },
  {
    href: "/dashboard/admin/transactions",
    label: "Transactions",
    icon: CreditCard,
  },
  {
    href: "/dashboard/admin/contact-messages",
    label: "Contact Messages",
    icon: Mail,
  },
  {
    href: "/dashboard/admin/profile",
    label: "Profile",
    icon: UserRound,
  },
] as const;

export function AdminNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin"
      className="flex w-full flex-col gap-1"
    >
      <div className="flex w-full flex-col gap-1">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const isActive =
            pathname === href ||
            (href !== "/dashboard/admin" &&
              pathname.startsWith(`${href}/`));

          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm transition-colors motion-reduce:transition-none ${
                isActive
                  ? "bg-[#edf4ed] font-semibold text-[#244b36]"
                  : "text-[#68776b] hover:bg-[#f5f7f3] hover:text-[#244b36]"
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

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  LayoutDashboard,
  Package,
  Store,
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
] as const;

export function AdminNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin"
      className="border-b border-[#d9dfd4] bg-[#f7f6ef]"
    >
      <div className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-4 sm:px-6">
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
              className={`inline-flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-sm transition-colors motion-reduce:transition-none ${
                isActive
                  ? "border-[#244b36] font-semibold text-[#244b36]"
                  : "border-transparent text-[#68776b] hover:text-[#244b36]"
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

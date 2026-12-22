"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CirclePlus,
  ClipboardList,
  LayoutDashboard,
  Package,
} from "lucide-react";

const LINKS = [
  {
    href: "/dashboard/store-manager",
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    href: "/dashboard/store-manager/products",
    label: "My Products",
    icon: Package,
  },
  {
    href: "/dashboard/store-manager/orders",
    label: "Orders",
    icon: ClipboardList,
  },
  {
    href: "/dashboard/store-manager/products/new",
    label: "Add Product",
    icon: CirclePlus,
  },
] as const;

export function StoreManagerNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Store manager"
      className="border-b border-[#d9dfd4] bg-[#f7f6ef]"
    >
      <div className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-4 sm:px-6">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const isActive =
            pathname === href ||
            (href === "/dashboard/store-manager/products" &&
              pathname.startsWith(`${href}/`) &&
              pathname !== "/dashboard/store-manager/products/new") ||
            (href === "/dashboard/store-manager/orders" &&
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

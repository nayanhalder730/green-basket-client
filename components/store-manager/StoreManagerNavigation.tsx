"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CirclePlus,
  ClipboardList,
  LayoutDashboard,
  Package,
  Store,
  UserRound,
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
    href: "/dashboard/store-manager/profile",
    label: "Store Profile",
    icon: Store,
  },
  {
    href: "/dashboard/store-manager/account",
    label: "Personal Profile",
    icon: UserRound,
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
      className="flex w-full flex-col gap-1"
    >
      <div className="flex w-full flex-col gap-1">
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

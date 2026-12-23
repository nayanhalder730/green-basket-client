"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  ClipboardList,
  CirclePlus,
  LoaderCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  Store as StoreIcon,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { ProductImage } from "@/components/storefront/ProductImage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { orderApi, storeApi } from "@/lib/api";
import type { OrderStatus, StoreOrderSummary } from "@/lib/order-types";
import type { Store } from "@/lib/store-types";
import type { StoreManagerDashboardStats } from "@/lib/store-manager-dashboard-types";
import { formatProductPrice } from "@/lib/catalog-utils";

type Resource<T> =
  | { key: number; status: "loading" }
  | { key: number; status: "error"; message: string }
  | { key: number; status: "ready"; value: T };

type DashboardOrders = {
  orders: StoreOrderSummary[];
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  ready_for_delivery: "Ready for delivery",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function StoreManagerDashboardExperience() {
  const { user } = useAuth();
  const [store, setStore] = useState<Resource<Store>>({
    key: 0,
    status: "loading",
  });
  const [stats, setStats] = useState<Resource<StoreManagerDashboardStats>>({
    key: 0,
    status: "loading",
  });
  const [orders, setOrders] = useState<Resource<DashboardOrders>>({ key: 0, status: "loading" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void storeApi
      .getMyStore(signal)
      .then(({ store: result }) => {
        if (!signal.aborted) {
          setStore({ key: retry, status: "ready", value: result });
        }
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setStore({
          key: retry,
          status: "error",
          message: getErrorMessage(error, "Assigned store information is unavailable."),
        });
      });

    void orderApi.getStoreDashboardStats(signal)
      .then((result) => {
        if (!signal.aborted) {
          setStats({
            key: retry,
            status: "ready",
            value: result,
          });
        }
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setStats({
          key: retry,
          status: "error",
          message: getErrorMessage(error, "Dashboard statistics are unavailable."),
        });
      });

    void orderApi.getStoreOrders(1, 5, undefined, signal)
      .then((result) => {
        if (!signal.aborted) {
          setOrders({
            key: retry,
            status: "ready",
            value: { orders: result.orders },
          });
        }
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setOrders({
          key: retry,
          status: "error",
          message: getErrorMessage(error, "Recent orders are unavailable."),
        });
      });

    return () => controller.abort();
  }, [retry]);

  const currentStore =
    store.key === retry ? store : { key: retry, status: "loading" as const };
  const currentStats = stats.key === retry ? stats : { key: retry, status: "loading" as const };
  const currentOrders =
    orders.key === retry ? orders : { key: retry, status: "loading" as const };

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 border-b border-[#d9dfd4] pb-7">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              Store manager workspace
            </p>
            <h1 className="font-serif text-4xl leading-tight tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              Welcome back, {user?.name || "Store Manager"}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
              {currentStore.status === "ready"
                ? `Here is the latest for ${currentStore.value.name}. Keep your catalog fresh and orders moving smoothly.`
                : "A clear view of your assigned store, catalog and the orders moving through it."}
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <QuickActions />
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
              className="h-10 gap-2 self-start border-[#cbd4c8] bg-[#faf9f4] text-[#244b36] hover:bg-[#f0f1e9] sm:self-auto"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Refresh overview
            </Button>
          </div>
        </header>

        {currentStore.status === "loading" ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-8 flex min-h-40 items-center justify-center gap-3 border border-[#d9dfd4] bg-white/60 text-sm text-[#67766a]"
          >
            <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
            Loading assigned store…
          </div>
        ) : currentStore.status === "error" ? (
          <section
            role="alert"
            className="mb-8 flex items-start gap-3 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Store details could not be loaded.</p>
              <p className="mt-1">{currentStore.message}</p>
            </div>
          </section>
        ) : (
          <StoreOverview store={currentStore.value} />
        )}

        {currentStore.status === "ready" && !currentStore.value.isActive ? (
          <div
            role="status"
            className="mb-8 border-l-2 border-[#aa7841] bg-[#f7f0e3] px-5 py-4 text-sm text-[#72562e]"
          >
            This assigned store is inactive. Product and order information
            remains available, but the backend will not allow new products to
            be created.
          </div>
        ) : null}

        <section aria-labelledby="product-statistics-heading" className="mb-11">
          <SectionHeading
            icon={<Package aria-hidden="true" className="size-4" />}
            eyebrow="Catalog"
            title="Product health"
            id="product-statistics-heading"
          />
          {currentStats.status === "error" ? (
            <StatisticsError
              message={currentStats.message}
              label="Product statistics"
            />
          ) : (
            <div className="grid grid-cols-2 border-y border-[#d9dfd4] sm:grid-cols-4">
              <Metric
                label="Total products"
                value={currentStats.status === "ready" ? currentStats.value.products.total : null}
                detail="All catalog records"
              />
              <Metric
                label="Available"
                value={currentStats.status === "ready" ? currentStats.value.products.available : null}
                detail="Active · stock above zero"
              />
              <Metric
                label="Low stock"
                value={currentStats.status === "ready" ? currentStats.value.products.lowStock : null}
                detail={currentStats.status === "ready" ? `Active · 1–${currentStats.value.products.lowStockThreshold} units` : "Active products"}
                tone="amber"
              />
              <Metric
                label="Out of stock"
                value={currentStats.status === "ready" ? currentStats.value.products.outOfStock : null}
                detail="Active · zero units"
                tone="rust"
              />
            </div>
          )}
          {currentStats.status === "loading" ? (
            <LoadingNote>Loading store statistics…</LoadingNote>
          ) : null}
        </section>

        <section aria-labelledby="order-statistics-heading" className="mb-11">
          <SectionHeading
            icon={<ShoppingBag aria-hidden="true" className="size-4" />}
            eyebrow="Fulfillment"
            title="Order pulse"
            id="order-statistics-heading"
          />
          {currentStats.status === "error" ? (
            <StatisticsError message={currentStats.message} label="Order statistics" />
          ) : (
            <div className="grid grid-cols-2 border-y border-[#d9dfd4] sm:grid-cols-4">
              <Metric
                label="Total orders"
                value={currentStats.status === "ready" ? currentStats.value.orders.total : null}
                detail="All store orders"
              />
              <Metric
                label="Pending"
                value={currentStats.status === "ready" ? currentStats.value.orders.pending : null}
                detail="Awaiting confirmation"
                tone="amber"
              />
              <Metric
                label="Completed"
                value={currentStats.status === "ready" ? currentStats.value.orders.completed : null}
                detail="Delivered orders"
              />
              <Metric
                label="Total sales"
                value={currentStats.status === "ready" ? formatProductPrice(currentStats.value.sales.total) : null}
                detail={currentStats.status === "ready" ? `Paid completed orders: ${currentStats.value.sales.successfulOrderCount}` : "Delivered and paid orders"}
              />
            </div>
          )}
          {currentStats.status === "loading" ? (
            <LoadingNote>Loading store statistics…</LoadingNote>
          ) : null}
        </section>

        <section aria-labelledby="recent-orders-heading">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <SectionHeading
              icon={<ShoppingBag aria-hidden="true" className="size-4" />}
              eyebrow="Latest activity"
              title="Recent orders"
              id="recent-orders-heading"
            />
            <span className="text-xs text-[#788377]">
              Newest first · up to five orders
            </span>
          </div>
          {currentOrders.status === "loading" ? (
            <LoadingNote>Loading recent orders…</LoadingNote>
          ) : currentOrders.status === "error" ? (
            <StatisticsError message={currentOrders.message} label="Recent orders" />
          ) : currentOrders.value.orders.length === 0 ? (
            <div className="border-y border-[#d9dfd4] py-10 text-center">
              <p className="font-serif text-2xl text-[#304b39]">
                A fresh start
              </p>
              <p className="mt-2 text-sm text-[#718071]">
                Orders for your store will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#d9dfd4] border-y border-[#d9dfd4]">
              {currentOrders.value.orders.slice(0, 5).map((order) => (
                <RecentOrder key={order.id} order={order} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function StoreOverview({ store }: { store: Store }) {
  return (
    <section
      aria-label="Assigned store"
      className="mb-10 overflow-hidden border border-[#d9dfd4] bg-white/70"
    >
      {store.banner ? (
        <ProductImage
          src={store.banner}
          alt={`${store.name} banner`}
          className="aspect-[5/1] min-h-24 w-full"
        />
      ) : null}
      <div className="grid gap-6 p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:p-7">
        <ProductImage
          src={store.logo}
          alt={`${store.name} logo`}
          className="size-20 border border-[#e1e5dc] sm:size-24"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[0.66rem] font-semibold tracking-[0.14em] text-[#748172] uppercase">
              Your assigned store
            </p>
            <Badge
              className={
                store.isActive
                  ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
                  : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
              }
            >
              {store.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <h2 className="mt-1 font-serif text-3xl tracking-[-0.03em] text-[#1e3e2d]">
            {store.name}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#68766a]">
            {store.description}
          </p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#68766a]">
            <span>{store.address}</span>
            <a className="underline-offset-2 hover:underline" href={`tel:${store.phone}`}>
              {store.phone}
            </a>
            <a className="underline-offset-2 hover:underline" href={`mailto:${store.email}`}>
              {store.email}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function QuickActions() {
  const actions = [
    { href: "/dashboard/store-manager/products", label: "Manage products", icon: Package },
    { href: "/dashboard/store-manager/products/new", label: "Add product", icon: CirclePlus },
    { href: "/dashboard/store-manager/orders", label: "Manage orders", icon: ClipboardList },
    { href: "/dashboard/store-manager/profile", label: "Store profile", icon: StoreIcon },
  ] as const;

  return (
    <nav aria-label="Store management shortcuts" className="flex flex-wrap gap-2">
      {actions.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="inline-flex min-h-10 items-center gap-2 border border-[#cbd4c8] bg-white/75 px-3 text-xs font-semibold text-[#315b42] transition-colors hover:bg-[#edf2e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315b42] motion-reduce:transition-none"
        >
          <Icon aria-hidden="true" className="size-4" />
          {label}
          <ArrowUpRight aria-hidden="true" className="size-3.5 opacity-60" />
        </Link>
      ))}
    </nav>
  );
}

function SectionHeading({
  icon,
  eyebrow,
  title,
  id,
}: {
  icon: ReactNode;
  eyebrow: string;
  title: string;
  id: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-9 items-center justify-center border border-[#d9dfd4] bg-[#f1f2ea] text-[#315c3d]">
        {icon}
      </span>
      <div>
        <p className="text-[0.62rem] font-semibold tracking-[0.14em] text-[#7a8678] uppercase">
          {eyebrow}
        </p>
        <h2 id={id} className="font-serif text-2xl tracking-[-0.025em] text-[#244b36]">
          {title}
        </h2>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  tone = "green",
}: {
  label: string;
  value: number | string | null;
  detail: string;
  tone?: "green" | "amber" | "rust";
}) {
  const numberColor =
    tone === "amber"
      ? "text-[#9a7137]"
      : tone === "rust"
        ? "text-[#a34c3b]"
        : "text-[#244b36]";

  return (
    <div className="border-b border-r border-[#e5e8df] px-4 py-4 last:border-r-0 sm:px-5 sm:py-5">
      <p className="text-xs font-medium text-[#69776b]">{label}</p>
      <p
        className={`mt-2 font-serif text-3xl tabular-nums tracking-tight ${numberColor}`}
        aria-live={value === null ? "polite" : undefined}
      >
        {value ?? <span aria-hidden="true" className="inline-block h-8 w-20 animate-pulse bg-[#e9ece5] align-middle motion-reduce:animate-none" />}
        {value === null ? <span className="sr-only">Loading {label}</span> : null}
      </p>
      <p className="mt-1 text-[0.68rem] text-[#869084]">{detail}</p>
    </div>
  );
}

function LoadingNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 py-3 text-sm text-[#718071]">
      <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
      {children}
    </p>
  );
}

function StatisticsError({
  message,
  label,
}: {
  message: string;
  label: string;
}) {
  return (
    <div role="alert" className="mt-3 flex items-start gap-2 text-sm text-[#8a4437]">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>
        {label} unavailable. No partial count is shown. {message}
      </p>
    </div>
  );
}

function RecentOrder({ order }: { order: StoreOrderSummary }) {
  const label = ORDER_STATUS_LABELS[order.status] ?? order.status;
  const tone =
    order.status === "delivered"
      ? "bg-[#eaf1e8] text-[#315c3d]"
      : order.status === "cancelled"
        ? "bg-[#f7eae6] text-[#91483c]"
        : order.status === "pending"
          ? "bg-[#f7f0e3] text-[#785b31]"
          : "bg-[#edf1ed] text-[#526657]";

  return (
    <article className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(13rem,auto)_auto] sm:items-center">
      <div className="min-w-0">
        <Link
          href={`/dashboard/store-manager/orders/${encodeURIComponent(order.id)}`}
          className="font-medium text-[#294633] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315b42]"
        >
          {order.orderNumber}
        </Link>
        <p className="mt-1 text-xs text-[#788377]">
          {formatDate(order.createdAt)} · {order.itemCount}{" "}
          {order.itemCount === 1 ? "item" : "items"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={tone}>{label}</Badge>
        <span className="text-xs capitalize text-[#718071]">
          {order.paymentMethod === "cod" ? "Cash on delivery" : "Stripe"} ·{" "}
          {order.paymentStatus.replaceAll("_", " ")}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <span className="font-medium tabular-nums text-[#244b36]">
          {formatProductPrice(order.totalAmount)}
        </span>
        <Link
          href={`/dashboard/store-manager/orders/${encodeURIComponent(order.id)}`}
          className="text-xs font-semibold text-[#315b42] underline-offset-4 hover:underline"
        >
          View
        </Link>
      </div>
    </article>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date);
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

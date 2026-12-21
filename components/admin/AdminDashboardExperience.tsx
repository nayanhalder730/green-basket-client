"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/lib/api";
import type { AdminDashboardStats } from "@/lib/admin-types";

type DashboardState =
  | { key: number; kind: "loading" }
  | { key: number; kind: "error"; message: string }
  | { key: number; kind: "ready"; stats: AdminDashboardStats };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Dashboard statistics could not be loaded. Please try again.";
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatRevenue(value: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function AdminDashboardExperience() {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<DashboardState>({
    key: 0,
    kind: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();

    void adminApi
      .getDashboardStats(controller.signal)
      .then((stats) => {
        if (!controller.signal.aborted) {
          setState({ key: retry, kind: "ready", stats });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            key: retry,
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [retry]);

  const visible =
    state.key === retry ? state : { key: retry, kind: "loading" as const };
  const stats = visible.kind === "ready" ? visible.stats : null;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 flex flex-col justify-between gap-5 border-b border-[#d9dfd4] pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
              GreenBasket / administration
            </p>
            <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              Platform overview
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
              A clear account of the marketplace, its operators, and completed
              payments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
              disabled={visible.kind === "loading"}
              className="h-10 gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#244b36] hover:bg-[#f0f1e9]"
            >
              {visible.kind === "loading" ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                />
              ) : (
                <RefreshCw aria-hidden="true" className="size-4" />
              )}
              Refresh
            </Button>
            <Link
              href="/dashboard/admin/managers"
              className="inline-flex min-h-10 items-center gap-2 bg-[#244b36] px-4 text-sm font-medium text-white transition-colors hover:bg-[#173c2a] motion-reduce:transition-none"
            >
              Store Managers
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </header>

        {visible.kind === "error" ? (
          <section
            role="alert"
            className="mb-8 flex flex-col items-start gap-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <p className="font-semibold">
                  Dashboard statistics are unavailable.
                </p>
                <p className="mt-1">{visible.message}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
              className="border-[#d7b7ae] bg-transparent"
            >
              Try again
            </Button>
          </section>
        ) : null}

        {visible.kind === "loading" ? (
          <p role="status" className="mb-5 flex items-center gap-2 text-sm text-[#718071]">
            <LoaderCircle
              aria-hidden="true"
              className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
            />
            Loading platform statistics…
          </p>
        ) : null}

        {visible.kind !== "error" ? (
          <div className="space-y-10">
            <MetricSection
              eyebrow="People"
              title="Marketplace community"
              metrics={[
                {
                  label: "Total customers",
                  value: stats ? formatCount(stats.users.totalCustomers) : null,
                },
                {
                  label: "Store managers",
                  value: stats
                    ? formatCount(stats.users.totalStoreManagers)
                    : null,
                },
                {
                  label: "Admin accounts",
                  value: stats ? formatCount(stats.users.totalAdmins) : null,
                },
              ]}
            />
            <MetricSection
              eyebrow="Marketplace"
              title="Stores and catalog"
              metrics={[
                {
                  label: "Total stores",
                  value: stats ? formatCount(stats.stores.totalStores) : null,
                },
                {
                  label: "Total products",
                  value: stats
                    ? formatCount(stats.products.totalProducts)
                    : null,
                },
              ]}
            />
            <MetricSection
              eyebrow="Fulfillment"
              title="Order activity"
              metrics={[
                {
                  label: "Total orders",
                  value: stats ? formatCount(stats.orders.totalOrders) : null,
                },
                {
                  label: "Pending",
                  value: stats
                    ? formatCount(stats.orders.pendingOrders)
                    : null,
                  tone: "amber",
                },
                {
                  label: "Confirmed",
                  value: stats
                    ? formatCount(stats.orders.confirmedOrders)
                    : null,
                },
                {
                  label: "Delivered",
                  value: stats
                    ? formatCount(stats.orders.deliveredOrders)
                    : null,
                  tone: "green",
                },
                {
                  label: "Cancelled",
                  value: stats
                    ? formatCount(stats.orders.cancelledOrders)
                    : null,
                  tone: "rust",
                },
              ]}
            />
            <MetricSection
              eyebrow="Payments"
              title="Recognized paid revenue"
              description="Paid orders that are not cancelled, including qualifying COD and Stripe orders. The API does not provide a currency."
              metrics={[
                {
                  label: "Total revenue",
                  value: stats
                    ? formatRevenue(stats.revenue.totalRevenue)
                    : null,
                  detail: "Amount as returned by the backend",
                },
                {
                  label: "Successful payments",
                  value: stats
                    ? formatCount(stats.revenue.successfulPaymentCount)
                    : null,
                  detail: "Qualifying paid orders",
                },
              ]}
            />
          </div>
        ) : null}
      </div>
    </main>
  );
}

function MetricSection({
  eyebrow,
  title,
  description,
  metrics,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  metrics: {
    label: string;
    value: string | null;
    detail?: string;
    tone?: "green" | "amber" | "rust";
  }[];
}) {
  return (
    <section aria-label={title}>
      <div className="mb-3 flex flex-col justify-between gap-2 border-b border-[#d9dfd4] pb-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
            {eyebrow}
          </p>
          <h2 className="mt-1 font-serif text-2xl tracking-[-0.025em] text-[#244b36]">
            {title}
          </h2>
        </div>
        {description ? (
          <p className="max-w-xl text-xs leading-5 text-[#718071]">
            {description}
          </p>
        ) : null}
      </div>
      <div
        className={`grid border-y border-[#d9dfd4] bg-white/40 ${
          metrics.length === 5
            ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
            : metrics.length === 3
              ? "grid-cols-2 sm:grid-cols-3"
              : "grid-cols-2"
        }`}
      >
        {metrics.map((metric) => (
          <Metric key={metric.label} {...metric} />
        ))}
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  detail,
  tone = "green",
}: {
  label: string;
  value: string | null;
  detail?: string;
  tone?: "green" | "amber" | "rust";
}) {
  const numberColor =
    tone === "amber"
      ? "text-[#9a7137]"
      : tone === "rust"
        ? "text-[#a34c3b]"
        : "text-[#244b36]";

  return (
    <div className="min-w-0 border-b border-r border-[#e5e8df] px-4 py-4 last:border-r-0 sm:px-5 sm:py-5">
      <p className="text-xs font-medium text-[#69776b]">{label}</p>
      <p
        className={`mt-2 break-words font-serif text-3xl tabular-nums tracking-tight ${numberColor}`}
        aria-live={value === null ? "polite" : undefined}
      >
        {value ?? (
          <span className="text-base text-[#899287]">
            <span className="sr-only">Loading</span>
            <span aria-hidden="true">—</span>
          </span>
        )}
      </p>
      {detail ? (
        <p className="mt-1 text-[0.68rem] text-[#869084]">{detail}</p>
      ) : null}
    </div>
  );
}

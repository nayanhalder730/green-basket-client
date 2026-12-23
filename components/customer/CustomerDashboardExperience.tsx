"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CircleAlert,
  ClipboardList,
  Mail,
  Phone,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { orderApi } from "@/lib/api";
import {
  loadCustomerOrderOverview,
  formatOrderDate,
} from "@/lib/customer-order-utils";
import type { CustomerOrderStatusCounts } from "@/lib/customer-order-utils";
import type { CustomerOrderSummary } from "@/lib/order-types";
import { CustomerOrderSummaryRow } from "./CustomerOrderPrimitives";

interface DashboardState {
  requestKey: string;
  total: number | null;
  recentOrders: CustomerOrderSummary[];
  counts: CustomerOrderStatusCounts | null;
  loading: boolean;
  error: string | null;
}

const INITIAL_STATE: DashboardState = {
  requestKey: "",
  total: null,
  recentOrders: [],
  counts: null,
  loading: true,
  error: null,
};

function safeAvatarUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value, "https://greenbasket.invalid");
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? value
      : null;
  } catch {
    return null;
  }
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "G";
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? words[words.length - 1]?.[0] ?? "" : ""}`.toUpperCase();
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "We could not load your order overview. Please try again.";
}

function ProfileOverview() {
  const { user } = useAuth();
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  if (!user) return null;

  const avatarUrl = safeAvatarUrl(user.avatarUrl);
  const showAvatar = avatarUrl !== null && failedAvatar !== avatarUrl;

  return (
    <section
      aria-labelledby="profile-heading"
      className="rounded-2xl border border-[#dfe3d7] bg-white px-5 py-6 shadow-sm sm:px-8 sm:py-8"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 sm:flex-row sm:items-center">
        <div
          aria-hidden="true"
          className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#d8dfd3] bg-[#e9eee4] font-serif text-2xl text-[#315b42]"
        >
          {showAvatar ? (
            <Image
              src={avatarUrl ?? undefined}
              alt=""
              fill
              unoptimized
              sizes="80px"
              referrerPolicy="no-referrer"
              onError={() => {
                if (avatarUrl) setFailedAvatar(avatarUrl);
              }}
              className="object-cover"
            />
          ) : (
            <span>{getInitials(user.name)}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#71806e] uppercase">
            Customer dashboard
          </p>
          <h1
            id="profile-heading"
            className="mt-1 font-serif text-3xl font-medium tracking-[-0.025em] text-[#263e30] sm:text-4xl"
          >
            Welcome back, {user.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766a]">
            Here is your order activity. Find something fresh for your next basket.
          </p>
        </div>

        <dl className="grid min-w-0 gap-x-7 gap-y-3 border-t border-[#e5e5da] pt-5 text-sm sm:grid-cols-2 sm:border-t-0 sm:border-l sm:pl-7 sm:pt-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <Mail aria-hidden="true" className="size-4 shrink-0 text-[#71806e]" />
            <div className="min-w-0">
              <dt className="sr-only">Email</dt>
              <dd className="truncate text-[#354a3a]">{user.email}</dd>
            </div>
          </div>
          {user.phone ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <Phone aria-hidden="true" className="size-4 shrink-0 text-[#71806e]" />
              <div className="min-w-0">
                <dt className="sr-only">Phone</dt>
                <dd className="truncate text-[#354a3a]">{user.phone}</dd>
              </div>
            </div>
          ) : null}
          <div className="flex items-center gap-2.5 sm:col-span-2">
            <CalendarDays
              aria-hidden="true"
              className="size-4 shrink-0 text-[#71806e]"
            />
            <div>
              <dt className="sr-only">Member since</dt>
              <dd className="text-[#68766a]">
                Member since {formatOrderDate(user.createdAt)}
              </dd>
            </div>
          </div>
        </dl>
      </div>
    </section>
  );
}

function StatBlock({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-[#dfe3d7] bg-white p-4 shadow-sm sm:p-5">
      <p className="text-xs font-medium text-[#71806e]">{label}</p>
      <p className="mt-2 font-serif text-2xl tabular-nums text-[#263e30] sm:text-3xl">
        {value}
      </p>
      {detail ? <p className="mt-1 text-xs text-[#7c847a]">{detail}</p> : null}
    </div>
  );
}

export function CustomerDashboardExperience() {
  const { user } = useAuth();
  const [retryKey, setRetryKey] = useState(0);
  const [state, setState] = useState<DashboardState>(INITIAL_STATE);
  const requestKey = `${user?.id ?? ""}:${retryKey}`;

  useEffect(() => {
    if (!user?.id) return;

    const controller = new AbortController();

    void loadCustomerOrderOverview(
      (page, limit, signal) => orderApi.getMyOrders(page, limit, signal),
      (total, recentOrders) => {
        if (!controller.signal.aborted) {
          setState({
            requestKey,
            total,
            recentOrders,
            counts: null,
            loading: true,
            error: null,
          });
        }
      },
      controller.signal
    )
      .then((overview) => {
        if (!controller.signal.aborted) {
          setState({
            requestKey,
            total: overview.total,
            recentOrders: overview.recentOrders,
            counts: overview.counts,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState((current) =>
            current.requestKey === requestKey
              ? {
                  ...current,
                  counts: null,
                  loading: false,
                  error: getErrorMessage(error),
                }
              : {
                  ...INITIAL_STATE,
                  requestKey,
                  loading: false,
                  error: getErrorMessage(error),
                }
          );
        }
      });

    return () => controller.abort();
  }, [user?.id, retryKey, requestKey]);

  const visibleState =
    state.requestKey === requestKey ? state : INITIAL_STATE;

  const countValue = (value: number | undefined) => {
    if (value !== undefined) return value.toLocaleString("en-US");
    return visibleState.error ? "Unavailable" : "Calculating";
  };

  return (
    <main className="min-h-full flex-1 bg-[#f6f5ee] text-[#293c2e]">
      <ProfileOverview />

      <div className="mx-auto w-full max-w-6xl px-1 py-6 sm:px-2 sm:py-8">
        <section aria-label="Quick actions" className="mb-7 grid gap-3 sm:grid-cols-3">
          <Link href="/shop" className="group flex min-h-20 items-center gap-3 rounded-xl border border-[#dfe3d7] bg-white px-4 py-4 shadow-sm transition-colors hover:border-[#b8cbb8] hover:bg-[#fbfdf9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315b42]">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#edf4ed] text-[#315b42]"><ShoppingBag aria-hidden="true" className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[#293c2e]">Browse products</span><span className="mt-0.5 block text-xs text-[#71806e]">Shop fresh groceries</span></span><ArrowRight aria-hidden="true" className="size-4 text-[#71806e] transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link href="/cart" className="group flex min-h-20 items-center gap-3 rounded-xl border border-[#dfe3d7] bg-white px-4 py-4 shadow-sm transition-colors hover:border-[#b8cbb8] hover:bg-[#fbfdf9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315b42]">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#edf4ed] text-[#315b42]"><ShoppingCart aria-hidden="true" className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[#293c2e]">View cart</span><span className="mt-0.5 block text-xs text-[#71806e]">Review your basket</span></span><ArrowRight aria-hidden="true" className="size-4 text-[#71806e] transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link href="/dashboard/customer/orders" className="group flex min-h-20 items-center gap-3 rounded-xl border border-[#dfe3d7] bg-white px-4 py-4 shadow-sm transition-colors hover:border-[#b8cbb8] hover:bg-[#fbfdf9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315b42]">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#edf4ed] text-[#315b42]"><ClipboardList aria-hidden="true" className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[#293c2e]">Order history</span><span className="mt-0.5 block text-xs text-[#71806e]">See all your orders</span></span><ArrowRight aria-hidden="true" className="size-4 text-[#71806e] transition-transform group-hover:translate-x-0.5" />
          </Link>
        </section>
        <section aria-labelledby="orders-at-a-glance">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
                Your shopping, simply
              </p>
              <h2
                id="orders-at-a-glance"
                className="mt-1 font-serif text-2xl font-medium tracking-[-0.02em] text-[#263e30] sm:text-3xl"
              >
                Orders at a glance
              </h2>
            </div>
            {visibleState.error ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setRetryKey((value) => value + 1)}
                disabled={visibleState.loading}
                className="gap-2 border-[#cdd7c9] bg-[#fbfaf5] text-[#315b42] hover:bg-[#edf1e9]"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Try again
              </Button>
            ) : null}
          </div>

          <div
            aria-live="polite"
            className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            <StatBlock
              label="Total orders"
              value={
                visibleState.total === null
                  ? visibleState.error
                    ? "Unavailable"
                    : "Loading"
                  : visibleState.total.toLocaleString("en-US")
              }
              detail="All orders"
            />
            <StatBlock label="Pending orders" value={countValue(visibleState.counts?.pending)} />
            <StatBlock
              label="Delivered orders"
              value={countValue(visibleState.counts?.completed)}
              detail="Delivered"
            />
            <StatBlock
              label="Cancelled orders"
              value={countValue(visibleState.counts?.cancelled)}
            />
          </div>

          {visibleState.error ? (
            <p
              role="status"
              className="mt-3 flex items-start gap-2 text-sm text-[#805140]"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              Order status counts are unavailable because every page could not be
              verified. {visibleState.total === null ? "" : "The total above is from the server."}{" "}
              {visibleState.error}
            </p>
          ) : visibleState.loading ? (
            <p role="status" className="mt-3 text-sm text-[#71806e]">
              {visibleState.total === null
                ? "Loading your order history…"
                : `Verified ${visibleState.total.toLocaleString("en-US")} total orders; checking all pages for status counts.`}
            </p>
          ) : null}
        </section>

        <section aria-labelledby="recent-orders-heading" className="mt-11">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#dfe3d7] pb-4">
            <div>
              <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
                Fresh from your order history
              </p>
              <h2
                id="recent-orders-heading"
                className="mt-1 font-serif text-2xl font-medium tracking-[-0.02em] text-[#263e30]"
              >
                Recent orders
              </h2>
            </div>
            <Link
              href="/dashboard/customer/orders"
              className="inline-flex min-h-10 items-center gap-2 rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#e9eee4] motion-reduce:transition-none"
            >
              All orders
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>

          {visibleState.recentOrders.length > 0 ? (
            <div className="mt-1">
              {visibleState.recentOrders.map((order) => (
                <CustomerOrderSummaryRow key={order.id} order={order} />
              ))}
            </div>
          ) : visibleState.total === 0 && !visibleState.error ? (
            <div className="mt-5 border-y border-[#dfe3d7] bg-[#fbfaf5] px-5 py-8 text-center sm:py-10">
              <UserRound
                aria-hidden="true"
                className="mx-auto size-8 text-[#7d907c]"
              />
              <h3 className="mt-3 font-serif text-xl text-[#263e30]">
                Your order history is ready to begin
              </h3>
              <p className="mt-2 text-sm text-[#71806e]">
                Your future GreenBasket orders will appear here.
              </p>
              <Link
                href="/shop"
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold text-[#315b42] hover:bg-[#e9eee4]"
              >
                Explore the shop
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          ) : visibleState.error ? (
            <div role="alert" className="mt-5 border-y border-[#e3d5ca] bg-[#fbf6f1] px-5 py-6 text-sm text-[#805140]">
              {visibleState.error}
            </div>
          ) : (
            <div
              role="status"
              className="mt-5 space-y-4 border-y border-[#dfe3d7] bg-[#fbfaf5] px-5 py-6"
            >
              <span className="sr-only">Loading recent orders</span>
              <div className="h-4 w-1/3 rounded bg-[#e8ebe2] motion-safe:animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-2/3 rounded bg-[#e8ebe2] motion-safe:animate-pulse motion-reduce:animate-none" />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

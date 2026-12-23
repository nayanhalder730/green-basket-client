"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CircleAlert, ShoppingBasket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { orderApi } from "@/lib/api";
import { CUSTOMER_ORDER_PAGE_SIZE } from "@/lib/customer-order-utils";
import type { CustomerOrderListData } from "@/lib/order-types";
import { CustomerOrderSummaryRow } from "./CustomerOrderPrimitives";

type PageState =
  | { kind: "loading"; requestKey: string }
  | { kind: "error"; requestKey: string; message: string }
  | { kind: "loaded"; requestKey: string; data: CustomerOrderListData };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "We could not load your orders. Please try again.";
}

function LoadingOrders() {
  return (
    <div
      role="status"
      className="space-y-5 border-y border-[#dfe3d7] bg-[#fbfaf5] px-5 py-6 sm:px-7"
    >
      <span className="sr-only">Loading your orders</span>
      {[0, 1, 2].map((item) => (
        <div key={item} className="space-y-3 border-b border-[#e7e7dc] pb-5 last:border-b-0">
          <div className="h-4 w-1/3 rounded bg-[#e8ebe2] motion-safe:animate-pulse motion-reduce:animate-none" />
          <div className="h-3 w-2/3 rounded bg-[#e8ebe2] motion-safe:animate-pulse motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function CustomerOrdersExperience() {
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);
  const requestKey = `${page}:${retryKey}`;
  const [state, setState] = useState<PageState>({
    kind: "loading",
    requestKey: "1:0",
  });

  useEffect(() => {
    const controller = new AbortController();

    void orderApi
      .getMyOrders(page, CUSTOMER_ORDER_PAGE_SIZE, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ kind: "loaded", requestKey, data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            kind: "error",
            requestKey,
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [page, retryKey, requestKey]);

  const visibleState =
    state.requestKey === requestKey ? state : { kind: "loading" as const, requestKey };
  const data = visibleState.kind === "loaded" ? visibleState.data : null;
  const noOrders = data?.pagination.total === 0;

  return (
    <main className="min-h-full flex-1 bg-[#f6f5ee] text-[#293c2e]">
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-11">
        <header className="border-b border-[#dfe3d7] pb-6">
          <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-[#71806e] uppercase">
            Your GreenBasket account
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl font-medium tracking-[-0.025em] text-[#263e30] sm:text-4xl">
                My orders
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766a]">
                A clear record of every order, from the first basket to delivery.
              </p>
            </div>
            <Link
              href="/shop"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#315b42] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#244b36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315b42] motion-reduce:transition-none"
            >
              Continue shopping
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </header>

        <section aria-label="Order history" className="mt-7">
          {visibleState.kind === "loading" ? (
            <LoadingOrders />
          ) : visibleState.kind === "error" ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-4 border-y border-[#e3d5ca] bg-[#fbf6f1] px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-7"
            >
              <div className="flex items-start gap-3 text-sm text-[#805140]">
                <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                <p>{visibleState.message}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRetryKey((value) => value + 1)}
                className="border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
              >
                Try again
              </Button>
            </div>
          ) : noOrders ? (
            <div className="rounded-2xl border border-[#dfe3d7] bg-white px-5 py-10 text-center shadow-sm sm:py-14">
              <ShoppingBasket
                aria-hidden="true"
                className="mx-auto size-9 text-[#7d907c]"
              />
              <h2 className="mt-4 font-serif text-2xl text-[#263e30]">
                No orders just yet
              </h2>
              <p className="mt-2 text-sm text-[#71806e]">
                When you place an order, its details and progress will appear here.
              </p>
              <Link
                href="/shop"
                className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold text-[#315b42] hover:bg-[#e9eee4]"
              >
                Visit the shop
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          ) : data ? (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfe3d7] bg-white px-4 py-3 text-sm text-[#68766a] shadow-sm">
                <p>
                  {data.pagination.total.toLocaleString("en-US")}{" "}
                  {data.pagination.total === 1 ? "order" : "orders"}
                </p>
                <p>
                  Page {data.pagination.page} of{" "}
                  {data.pagination.totalPages}
                </p>
              </div>
              <div className="divide-y divide-[#e5e9e1] rounded-2xl border border-[#dfe3d7] bg-white px-4 shadow-sm sm:px-6">
                {data.orders.map((order) => (
                  <CustomerOrderSummaryRow key={order.id} order={order} />
                ))}
              </div>
              <nav
                aria-label="Order history pages"
                className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[#dfe3d7] bg-white p-3"
              >
                <Button
                  type="button"
                  variant="outline"
                  disabled={!data.pagination.hasPreviousPage}
                  onClick={() => setPage(data.pagination.page - 1)}
                  className="gap-2 border-[#cdd7c9] bg-[#fbfaf5] text-[#315b42] hover:bg-[#edf1e9]"
                >
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  Previous
                </Button>
                <span className="text-xs tabular-nums text-[#71806e] sm:text-sm">
                  Page {data.pagination.page} / {data.pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!data.pagination.hasNextPage}
                  onClick={() => setPage(data.pagination.page + 1)}
                  className="gap-2 border-[#cdd7c9] bg-[#fbfaf5] text-[#315b42] hover:bg-[#edf1e9]"
                >
                  Next
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              </nav>
            </>
          ) : null}
        </section>
      </div>
    </main>
  );
}

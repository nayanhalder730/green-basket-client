"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/customer/CustomerOrderPrimitives";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminApi } from "@/lib/api";
import {
  ADMIN_ORDER_PAGE_SIZE,
  ADMIN_ORDER_PAYMENT_METHODS,
  ADMIN_ORDER_PAYMENT_STATUSES,
  ADMIN_ORDER_STATUSES,
  formatAdminOrderAmount,
  formatAdminOrderDate,
  isValidAdminOrderId,
} from "@/lib/admin-order-utils";
import { formatOrderStatus, formatPaymentMethod } from "@/lib/customer-order-utils";
import type {
  AdminOrderListData,
  AdminOrderListQuery,
  AdminOrderPaymentMethod,
  AdminOrderPaymentStatus,
  AdminOrderStatus,
  AdminOrderSummary,
} from "@/lib/admin-order-types";

type AdminOrderFilterDraft = {
  status: AdminOrderStatus | "";
  paymentStatus: AdminOrderPaymentStatus | "";
  paymentMethod: AdminOrderPaymentMethod | "";
  storeId: string;
  customerId: string;
};

type AppliedFilters = Omit<AdminOrderListQuery, "page" | "limit">;
type FilterErrorKey = "storeId" | "customerId";

type OrdersState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; data: AdminOrderListData };

const EMPTY_DRAFT: AdminOrderFilterDraft = {
  status: "",
  paymentStatus: "",
  paymentMethod: "",
  storeId: "",
  customerId: "",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Orders could not be loaded. Please try again.";
}

function LoadingOrders() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 border-y border-[#d9dfd4] py-6"
    >
      <span className="sr-only">Loading Admin orders</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-16 rounded-sm bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function AdminOrdersExperience() {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [draft, setDraft] = useState<AdminOrderFilterDraft>(EMPTY_DRAFT);
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({});
  const [filterErrors, setFilterErrors] = useState<
    Partial<Record<FilterErrorKey, string>>
  >({});
  const requestKey = `${page}:${retry}:${JSON.stringify(appliedFilters)}`;
  const [list, setList] = useState<OrdersState>({
    key: "",
    kind: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();

    void adminApi
      .getOrders(
        {
          page,
          limit: ADMIN_ORDER_PAGE_SIZE,
          ...appliedFilters,
        },
        controller.signal
      )
      .then((data) => {
        if (!controller.signal.aborted) {
          setList({ key: requestKey, kind: "ready", data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setList({
            key: requestKey,
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [appliedFilters, page, requestKey]);

  const visible =
    list.key === requestKey
      ? list
      : { key: requestKey, kind: "loading" as const };
  const data = visible.kind === "ready" ? visible.data : null;
  const hasFilters = Object.values(appliedFilters).some(Boolean);
  const hasDraftValues = Object.values(draft).some(Boolean);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: Partial<Record<FilterErrorKey, string>> = {};
    const storeId = draft.storeId.trim();
    const customerId = draft.customerId.trim();

    if (storeId && !isValidAdminOrderId(storeId)) {
      errors.storeId = "Enter a valid 24-character Store ID.";
    }
    if (customerId && !isValidAdminOrderId(customerId)) {
      errors.customerId = "Enter a valid 24-character Customer ID.";
    }
    setFilterErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const filters: AppliedFilters = {
      ...(draft.status ? { status: draft.status } : {}),
      ...(draft.paymentStatus ? { paymentStatus: draft.paymentStatus } : {}),
      ...(draft.paymentMethod ? { paymentMethod: draft.paymentMethod } : {}),
      ...(storeId ? { storeId } : {}),
      ...(customerId ? { customerId } : {}),
    };
    setAppliedFilters(filters);
    setPage(1);
  }

  function resetFilters() {
    setDraft({ ...EMPTY_DRAFT });
    setAppliedFilters({});
    setFilterErrors({});
    setPage(1);
  }

  function updateDraft<K extends keyof AdminOrderFilterDraft>(
    field: K,
    value: AdminOrderFilterDraft[K]
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (field === "storeId" || field === "customerId") {
      setFilterErrors((current) => ({ ...current, [field]: undefined }));
    }
  }

  const isEmptyPage = data?.orders.length === 0 && data.pagination.total > 0;
  const lastPage = data ? Math.max(1, data.pagination.totalPages) : 1;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 border-b border-[#d9dfd4] pb-7">
          <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
            GreenBasket / administration
          </p>
          <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
            Orders &amp; payments
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            Review orders and their associated payment information across every
            Store. This view is read-only.
          </p>
        </header>

        <form
          onSubmit={applyFilters}
          aria-label="Admin order filters"
          className="mb-6 border-y border-[#d9dfd4] bg-white/50 px-4 py-5 sm:px-5"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FilterSelect
              id="admin-order-status"
              label="Order status"
              value={draft.status}
              onChange={(value) =>
                updateDraft("status", value as AdminOrderFilterDraft["status"])
              }
            >
              <option value="">All order statuses</option>
              {ADMIN_ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatOrderStatus(status)}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              id="admin-payment-status"
              label="Payment status"
              value={draft.paymentStatus}
              onChange={(value) =>
                updateDraft(
                  "paymentStatus",
                  value as AdminOrderFilterDraft["paymentStatus"]
                )
              }
            >
              <option value="">All payment statuses</option>
              {ADMIN_ORDER_PAYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              id="admin-payment-method"
              label="Payment method"
              value={draft.paymentMethod}
              onChange={(value) =>
                updateDraft(
                  "paymentMethod",
                  value as AdminOrderFilterDraft["paymentMethod"]
                )
              }
            >
              <option value="">All payment methods</option>
              {ADMIN_ORDER_PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {formatPaymentMethod(method)}
                </option>
              ))}
            </FilterSelect>

            <FilterInput
              id="admin-store-id"
              label="Store ID (optional)"
              placeholder="24-character Store ID"
              value={draft.storeId}
              error={filterErrors.storeId}
              onChange={(value) => updateDraft("storeId", value)}
            />
            <FilterInput
              id="admin-customer-id"
              label="Customer ID (optional)"
              placeholder="24-character Customer ID"
              value={draft.customerId}
              error={filterErrors.customerId}
              onChange={(value) => updateDraft("customerId", value)}
            />
          </div>

          <div className="mt-4 flex flex-col-reverse gap-2 border-t border-[#e2e6dd] pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              disabled={!hasFilters && !hasDraftValues}
              className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
            >
              Clear filters
            </Button>
            <Button
              type="submit"
              className="bg-[#244b36] text-white hover:bg-[#173c2a]"
            >
              Apply filters
            </Button>
          </div>
        </form>

        {data ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-[#718071]">
            <p aria-live="polite">
              {data.pagination.total.toLocaleString("en-US")}{" "}
              {data.pagination.total === 1 ? "order" : "orders"}
            </p>
            {data.pagination.total > 0 ? (
              <p className="tabular-nums">
                Page {data.pagination.page} of {data.pagination.totalPages}
              </p>
            ) : null}
          </div>
        ) : null}

        {visible.kind === "loading" ? (
          <LoadingOrders />
        ) : visible.kind === "error" ? (
          <section
            role="alert"
            className="flex flex-col items-start gap-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <p className="font-semibold">Orders could not be loaded.</p>
                <p className="mt-1">{visible.message}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
              className="border-[#d7b7ae] bg-transparent"
            >
              <RefreshCw aria-hidden="true" className="mr-2 size-4" />
              Try again
            </Button>
          </section>
        ) : data?.pagination.total === 0 ? (
          <section className="border-y border-[#d9dfd4] py-14 text-center">
            <ClipboardList
              aria-hidden="true"
              className="mx-auto size-8 text-[#7c8b7c]"
            />
            <h2 className="mt-4 font-serif text-2xl text-[#304b39]">
              {hasFilters ? "No orders match these filters" : "No orders yet"}
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              {hasFilters
                ? "Adjust or clear the filters to review other orders."
                : "Marketplace orders will appear here when customers check out."}
            </p>
            {hasFilters ? (
              <Button
                type="button"
                variant="link"
                onClick={resetFilters}
                className="mt-3 text-[#315b42]"
              >
                Clear filters
              </Button>
            ) : null}
          </section>
        ) : isEmptyPage && data ? (
          <section
            role="status"
            className="border-y border-[#d9dfd4] py-10 text-center"
          >
            <h2 className="font-serif text-2xl text-[#304b39]">
              This page is outside the current results
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              The result count may have changed since this page was opened.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPage(lastPage)}
              className="mt-4 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42]"
            >
              Go to the last available page
            </Button>
          </section>
        ) : data ? (
          <>
            <div className="hidden border-y border-[#d9dfd4] md:block">
              <Table className="min-w-[58rem] border-collapse text-left">
                <TableHeader className="bg-[#f2f2ea] text-[0.66rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                  <TableRow>
                    <TableHead scope="col" className="px-4 py-3">
                      Order
                    </TableHead>
                    <TableHead scope="col" className="px-4 py-3">
                      Customer
                    </TableHead>
                    <TableHead scope="col" className="px-4 py-3">
                      Store
                    </TableHead>
                    <TableHead scope="col" className="px-4 py-3">
                      Status
                    </TableHead>
                    <TableHead scope="col" className="px-4 py-3">
                      Payment
                    </TableHead>
                    <TableHead scope="col" className="px-4 py-3 text-right">
                      Total
                    </TableHead>
                    <TableHead scope="col" className="px-4 py-3 text-right">
                      Details
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-[#e2e6dd]">
                  {data.orders.map((order) => (
                    <AdminOrderTableRow key={order.id} order={order} />
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="divide-y divide-[#e2e6dd] border-y border-[#d9dfd4] bg-[#fbfaf5] md:hidden">
              {data.orders.map((order) => (
                <AdminOrderCard key={order.id} order={order} />
              ))}
            </div>
            <nav
              aria-label="Admin order pages"
              className="mt-5 flex items-center justify-between gap-3"
            >
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasPreviousPage}
                onClick={() => setPage(data.pagination.page - 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Previous
              </Button>
              <span className="text-xs tabular-nums text-[#718071] sm:text-sm">
                Page {data.pagination.page} / {data.pagination.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasNextPage}
                onClick={() => setPage(data.pagination.page + 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
              >
                Next
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </nav>
          </>
        ) : null}
      </div>
    </main>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label htmlFor={id} className="space-y-2">
      <span className="block text-xs font-medium text-[#526657]">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30"
      >
        {children}
      </select>
    </label>
  );
}

function FilterInput({
  id,
  label,
  placeholder,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const errorId = `${id}-error`;
  return (
    <label htmlFor={id} className="space-y-2">
      <span className="block text-xs font-medium text-[#526657]">{label}</span>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={24}
        placeholder={placeholder}
        autoCapitalize="none"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none placeholder:text-[#99a095] focus-visible:ring-3 focus-visible:ring-[#47724f]/30"
      />
      {error ? (
        <span id={errorId} className="block text-xs text-[#98493d]">
          {error}
        </span>
      ) : null}
    </label>
  );
}

function OrderCustomer({ order }: { order: AdminOrderSummary }) {
  return (
    <div className="min-w-0">
      <p className="font-medium text-[#354a3a]">
        {order.customer?.name ?? order.customerName ?? "Customer unavailable"}
      </p>
      {order.customer ? (
        <div className="mt-1 space-y-0.5 text-xs text-[#788377]">
          <p className="break-all">{order.customer.email}</p>
          <p>{order.customer.phone ?? "No phone listed"}</p>
        </div>
      ) : (
        <p className="mt-1 text-xs text-[#788377]">
          Customer contact unavailable
        </p>
      )}
    </div>
  );
}

function OrderStore({ order }: { order: AdminOrderSummary }) {
  return (
    <span className="text-sm text-[#526657]">
      {order.store?.name ?? order.storeName ?? "Store unavailable"}
    </span>
  );
}

function OrderPayment({ order }: { order: AdminOrderSummary }) {
  return (
    <div className="flex min-w-32 flex-col items-start gap-2">
      <span className="text-xs text-[#718071]">
        {formatPaymentMethod(order.paymentMethod)}
      </span>
      <PaymentStatusBadge status={order.paymentStatus} />
    </div>
  );
}

function OrderTotal({ order }: { order: AdminOrderSummary }) {
  return (
    <div className="text-right">
      <p className="font-medium tabular-nums text-[#273d2e]">
        {formatAdminOrderAmount(order.totalAmount)}
      </p>
      <p className="mt-1 text-[0.65rem] text-[#899287]">Currency not supplied</p>
    </div>
  );
}

function OrderDetailsLink({ order }: { order: AdminOrderSummary }) {
  return (
    <Link
      href={`/dashboard/admin/orders/${encodeURIComponent(order.id)}`}
      className="inline-flex min-h-9 items-center justify-center rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
    >
      Details
    </Link>
  );
}

function AdminOrderTableRow({ order }: { order: AdminOrderSummary }) {
  return (
    <TableRow className="bg-[#fbfaf5]">
      <TableHead scope="row" className="min-w-40 px-4 py-4 font-normal">
        <Link
          href={`/dashboard/admin/orders/${encodeURIComponent(order.id)}`}
          className="font-medium text-[#294633] underline-offset-4 hover:underline"
        >
          {order.orderNumber}
        </Link>
        <p className="mt-1 text-xs text-[#788377]">
          {formatAdminOrderDate(order.orderDate)}
        </p>
      </TableHead>
      <TableCell className="min-w-52 whitespace-normal px-4 py-4">
        <OrderCustomer order={order} />
      </TableCell>
      <TableCell className="min-w-36 px-4 py-4">
        <OrderStore order={order} />
      </TableCell>
      <TableCell className="px-4 py-4">
        <OrderStatusBadge status={order.status} />
      </TableCell>
      <TableCell className="px-4 py-4">
        <OrderPayment order={order} />
      </TableCell>
      <TableCell className="px-4 py-4">
        <OrderTotal order={order} />
      </TableCell>
      <TableCell className="px-4 py-4 text-right">
        <OrderDetailsLink order={order} />
      </TableCell>
    </TableRow>
  );
}

function AdminOrderCard({ order }: { order: AdminOrderSummary }) {
  return (
    <article className="space-y-4 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={`/dashboard/admin/orders/${encodeURIComponent(order.id)}`}
            className="font-serif text-lg font-medium text-[#244b36] underline-offset-4 hover:underline"
          >
            {order.orderNumber}
          </Link>
          <p className="mt-1 text-xs text-[#788377]">
            {formatAdminOrderDate(order.orderDate)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <div className="grid gap-4 border-t border-[#e5e8df] pt-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Customer
          </p>
          <OrderCustomer order={order} />
        </div>
        <div>
          <p className="mb-1 text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Store
          </p>
          <OrderStore order={order} />
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[#e5e8df] pt-3">
        <div>
          <p className="mb-2 text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Payment
          </p>
          <OrderPayment order={order} />
        </div>
        <div className="text-right">
          <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Total
          </p>
          <OrderTotal order={order} />
        </div>
      </div>
      <div className="border-t border-[#e5e8df] pt-2 text-right">
        <OrderDetailsLink order={order} />
      </div>
    </article>
  );
}

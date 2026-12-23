"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CreditCard,
  RefreshCw,
} from "lucide-react";
import { PaymentStatusBadge } from "@/components/customer/CustomerOrderPrimitives";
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
  ADMIN_ORDER_PAYMENT_STATUSES,
  ADMIN_ORDER_PAGE_SIZE,
  formatAdminOrderAmount,
  formatAdminOrderDate,
} from "@/lib/admin-order-utils";
import { formatPaymentMethod } from "@/lib/customer-order-utils";
import type { AdminOrderPaymentStatus } from "@/lib/admin-order-types";
import type {
  AdminTransaction,
  AdminTransactionListData,
} from "@/lib/admin-transaction-types";

type TransactionsState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; data: AdminTransactionListData };

function paymentStatusLabel(status: AdminOrderPaymentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function AdminTransactionsExperience() {
  const [page, setPage] = useState(1);
  const [paymentStatus, setPaymentStatus] = useState<AdminOrderPaymentStatus | "">("");
  const [retry, setRetry] = useState(0);
  const requestKey = `${page}:${paymentStatus}:${retry}`;
  const [state, setState] = useState<TransactionsState>({
    key: "",
    kind: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .getTransactions(
        {
          page,
          limit: ADMIN_ORDER_PAGE_SIZE,
          ...(paymentStatus ? { paymentStatus } : {}),
        },
        controller.signal
      )
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, kind: "ready", data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            key: requestKey,
            kind: "error",
            message:
              error instanceof Error && error.message
                ? error.message
                : "Payment transactions could not be loaded. Please try again.",
          });
        }
      });
    return () => controller.abort();
  }, [page, paymentStatus, requestKey]);

  const visible =
    state.key === requestKey
      ? state
      : { key: requestKey, kind: "loading" as const };
  const data = visible.kind === "ready" ? visible.data : null;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 border-b border-[#d9dfd4] pb-7">
          <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
            GreenBasket / administration
          </p>
          <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
            Payment transactions
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            Review payment records from marketplace orders. Transaction IDs and
            payment dates are shown only when recorded by the payment flow.
          </p>
        </header>

        <div className="mb-6 max-w-sm border-y border-[#d9dfd4] bg-white/50 px-4 py-5 sm:px-5">
          <label htmlFor="admin-transaction-payment-status" className="space-y-2">
            <span className="block text-xs font-medium text-[#526657]">
              Payment status
            </span>
            <select
              id="admin-transaction-payment-status"
              value={paymentStatus}
              onChange={(event) => {
                setPage(1);
                setPaymentStatus(event.target.value as AdminOrderPaymentStatus | "");
              }}
              className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30"
            >
              <option value="">All payment statuses</option>
              {ADMIN_ORDER_PAYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {paymentStatusLabel(status)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {data ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-[#718071]">
            <p aria-live="polite">
              {data.pagination.total.toLocaleString("en-US")} payment records
            </p>
            {data.pagination.total > 0 ? (
              <p className="tabular-nums">
                Page {data.pagination.page} of {data.pagination.totalPages}
              </p>
            ) : null}
          </div>
        ) : null}

        {visible.kind === "loading" ? (
          <LoadingTransactions />
        ) : visible.kind === "error" ? (
          <section
            role="alert"
            className="flex flex-col items-start gap-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-semibold">Payment transactions could not be loaded.</p>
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
        ) : data?.transactions.length === 0 ? (
          <section className="border-y border-[#d9dfd4] py-14 text-center">
            <CreditCard aria-hidden="true" className="mx-auto size-8 text-[#7c8b7c]" />
            <h2 className="mt-4 font-serif text-2xl text-[#304b39]">
              {paymentStatus ? "No transactions match this status" : "No payment records yet"}
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              {paymentStatus
                ? "Choose another payment status to review other records."
                : "Payment records will appear here when orders are placed."}
            </p>
          </section>
        ) : data ? (
          <>
            <div className="hidden overflow-x-auto border-y border-[#d9dfd4] md:block">
              <Table className="min-w-[68rem] border-collapse text-left">
                <TableHeader className="bg-[#f2f2ea] text-[0.66rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                  <TableRow>
                    <TableHead scope="col" className="px-4 py-3">Transaction</TableHead>
                    <TableHead scope="col" className="px-4 py-3">Order</TableHead>
                    <TableHead scope="col" className="px-4 py-3">Customer</TableHead>
                    <TableHead scope="col" className="px-4 py-3">Amount</TableHead>
                    <TableHead scope="col" className="px-4 py-3">Method / status</TableHead>
                    <TableHead scope="col" className="px-4 py-3">Payment date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-[#e2e6dd]">
                  {data.transactions.map((transaction) => (
                    <TransactionRow key={transaction.id} transaction={transaction} />
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="divide-y divide-[#e2e6dd] border-y border-[#d9dfd4] bg-[#fbfaf5] md:hidden">
              {data.transactions.map((transaction) => (
                <TransactionCard key={transaction.id} transaction={transaction} />
              ))}
            </div>
            <nav aria-label="Payment transaction pages" className="mt-5 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasPreviousPage}
                onClick={() => setPage(data.pagination.page - 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42]"
              >
                <ArrowLeft aria-hidden="true" className="size-4" /> Previous
              </Button>
              <span className="text-xs tabular-nums text-[#718071] sm:text-sm">
                Page {data.pagination.page} / {data.pagination.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={!data.pagination.hasNextPage}
                onClick={() => setPage(data.pagination.page + 1)}
                className="gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42]"
              >
                Next <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </nav>
          </>
        ) : null}
      </div>
    </main>
  );
}

function LoadingTransactions() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-4 border-y border-[#d9dfd4] py-6">
      <span className="sr-only">Loading payment transactions</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="h-16 rounded-sm bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none" />
      ))}
    </div>
  );
}

function TransactionIdentity({ transaction }: { transaction: AdminTransaction }) {
  return (
    <>
      <p className="max-w-48 break-all font-mono text-xs text-[#354a3a]">
        {transaction.transactionId ?? "Transaction ID unavailable"}
      </p>
      {transaction.transactionId ? (
        <p className="mt-1 text-[0.65rem] text-[#899287]">Provider ID</p>
      ) : null}
    </>
  );
}

function TransactionOrderLink({ transaction }: { transaction: AdminTransaction }) {
  return (
    <Link
      href={`/dashboard/admin/orders/${encodeURIComponent(transaction.orderId)}`}
      className="font-medium text-[#294633] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
    >
      {transaction.orderNumber}
    </Link>
  );
}

function TransactionCustomer({ transaction }: { transaction: AdminTransaction }) {
  return transaction.customer ? (
    <div className="min-w-0">
      <p className="font-medium text-[#354a3a]">{transaction.customer.name}</p>
      <p className="mt-1 break-all text-xs text-[#788377]">{transaction.customer.email}</p>
    </div>
  ) : (
    <span className="text-sm text-[#788377]">Customer unavailable</span>
  );
}

function TransactionAmount({ transaction }: { transaction: AdminTransaction }) {
  return (
    <div>
      <p className="font-medium tabular-nums text-[#273d2e]">
        {formatAdminOrderAmount(transaction.amount, transaction.currency)}
      </p>
      {!transaction.currency ? (
        <p className="mt-1 text-[0.65rem] text-[#899287]">Currency not supplied</p>
      ) : null}
    </div>
  );
}

function TransactionMethodAndStatus({ transaction }: { transaction: AdminTransaction }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <span className="text-xs text-[#718071]">{formatPaymentMethod(transaction.paymentMethod)}</span>
      <PaymentStatusBadge status={transaction.paymentStatus} />
    </div>
  );
}

function TransactionDate({ transaction }: { transaction: AdminTransaction }) {
  const timestamp = transaction.paidAt ?? transaction.refundedAt;
  return timestamp ? (
    <time dateTime={timestamp} className="text-sm text-[#526657]">
      {formatAdminOrderDate(timestamp, true)}
    </time>
  ) : (
    <span className="text-sm text-[#899287]">Not available</span>
  );
}

function TransactionRow({ transaction }: { transaction: AdminTransaction }) {
  return (
    <TableRow className="bg-[#fbfaf5]">
      <TableCell className="min-w-48 px-4 py-4"><TransactionIdentity transaction={transaction} /></TableCell>
      <TableCell className="min-w-40 px-4 py-4"><TransactionOrderLink transaction={transaction} /></TableCell>
      <TableCell className="min-w-52 whitespace-normal px-4 py-4"><TransactionCustomer transaction={transaction} /></TableCell>
      <TableCell className="min-w-32 px-4 py-4"><TransactionAmount transaction={transaction} /></TableCell>
      <TableCell className="min-w-36 px-4 py-4"><TransactionMethodAndStatus transaction={transaction} /></TableCell>
      <TableCell className="min-w-40 px-4 py-4"><TransactionDate transaction={transaction} /></TableCell>
    </TableRow>
  );
}

function TransactionCard({ transaction }: { transaction: AdminTransaction }) {
  return (
    <article className="space-y-4 px-4 py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-[0.62rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">Transaction</p>
          <TransactionIdentity transaction={transaction} />
        </div>
        <TransactionMethodAndStatus transaction={transaction} />
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-[#e2e6dd] pt-3">
        <div>
          <p className="mb-1 text-[0.62rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">Order</p>
          <TransactionOrderLink transaction={transaction} />
        </div>
        <div>
          <p className="mb-1 text-[0.62rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">Amount</p>
          <TransactionAmount transaction={transaction} />
        </div>
        <div className="col-span-2">
          <p className="mb-1 text-[0.62rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">Customer</p>
          <TransactionCustomer transaction={transaction} />
        </div>
        <div className="col-span-2">
          <p className="mb-1 text-[0.62rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">Payment date</p>
          <TransactionDate transaction={transaction} />
        </div>
      </div>
    </article>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Mail,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/lib/api";
import {
  ADMIN_CONTACT_MESSAGE_PAGE_SIZE,
  formatAdminContactDate,
} from "@/lib/admin-contact-utils";
import type {
  AdminContactMessage,
  AdminContactMessageListData,
} from "@/lib/admin-contact-types";

type ContactMessagesState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; data: AdminContactMessageListData };

export function AdminContactMessagesExperience() {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const requestKey = `${page}:${retry}`;
  const [state, setState] = useState<ContactMessagesState>({
    key: "",
    kind: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .getContactMessages(
        { page, limit: ADMIN_CONTACT_MESSAGE_PAGE_SIZE },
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
                : "Contact messages could not be loaded. Please try again.",
          });
        }
      });
    return () => controller.abort();
  }, [page, requestKey]);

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
            Contact messages
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            Read contact messages submitted through the storefront contact form.
            Messages appear newest first and are read-only in this dashboard.
          </p>
        </header>

        {data ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-[#718071]">
            <p aria-live="polite">
              {data.pagination.total.toLocaleString("en-US")} contact{" "}
              {data.pagination.total === 1 ? "message" : "messages"}
            </p>
            {data.pagination.total > 0 ? (
              <p className="tabular-nums">
                Page {data.pagination.page} of {data.pagination.totalPages}
              </p>
            ) : null}
          </div>
        ) : null}

        {visible.kind === "loading" ? (
          <LoadingContactMessages />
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
                <p className="font-semibold">
                  Contact messages could not be loaded.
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
              <RefreshCw aria-hidden="true" className="mr-2 size-4" />
              Try again
            </Button>
          </section>
        ) : data?.messages.length === 0 ? (
          <section className="border-y border-[#d9dfd4] py-14 text-center">
            <Mail aria-hidden="true" className="mx-auto size-8 text-[#7c8b7c]" />
            <h2 className="mt-4 font-serif text-2xl text-[#304b39]">
              {page > 1 ? "No messages on this page" : "No contact messages yet"}
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              {page > 1
                ? "The message list may have changed. Return to the first page to review the latest messages."
                : "Messages submitted through the contact form will appear here."}
            </p>
            {page > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setPage(1)}
                className="mt-5 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42]"
              >
                Go to first page
              </Button>
            ) : null}
          </section>
        ) : data ? (
          <>
            <div className="border-y border-[#d9dfd4] bg-[#fbfaf5]">
              {data.messages.map((message) => (
                <ContactMessageItem key={message.id} message={message} />
              ))}
            </div>
            <nav
              aria-label="Contact message pages"
              className="mt-5 flex items-center justify-between gap-3"
            >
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

function LoadingContactMessages() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-4 border-y border-[#d9dfd4] py-6"
    >
      <span className="sr-only">Loading contact messages</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-24 rounded-sm bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

function ContactMessageItem({ message }: { message: AdminContactMessage }) {
  return (
    <article className="border-b border-[#e2e6dd] px-4 py-6 last:border-b-0 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            From
          </p>
          <p className="mt-1 font-medium text-[#354a3a]">{message.name}</p>
          <a
            href={`mailto:${message.email}`}
            className="mt-1 inline-block break-all text-sm text-[#526657] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
          >
            {message.email}
          </a>
        </div>
        <p className="shrink-0 text-xs text-[#788377]">
          {message.createdAt ? (
            <time dateTime={message.createdAt}>
              {formatAdminContactDate(message.createdAt)}
            </time>
          ) : (
            <span>{formatAdminContactDate(message.createdAt)}</span>
          )}
        </p>
      </div>
      <h2 className="mt-4 font-serif text-xl tracking-[-0.02em] text-[#1e3e2d] sm:text-2xl">
        {message.subject}
      </h2>
      <p className="mt-2 max-w-4xl whitespace-pre-wrap break-words text-sm leading-7 text-[#526657]">
        {message.message}
      </p>
    </article>
  );
}

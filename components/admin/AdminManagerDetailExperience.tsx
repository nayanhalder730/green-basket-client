"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/lib/api";
import {
  formatAdminAuthProvider,
  formatAdminDate,
  isValidAdminManagerId,
} from "@/lib/admin-utils";
import type { AdminManager } from "@/lib/admin-types";

type DetailState =
  | { key: number; kind: "loading" }
  | { key: number; kind: "error"; message: string }
  | { key: number; kind: "ready"; manager: AdminManager };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Manager details could not be loaded. Please try again.";
}

export function AdminManagerDetailExperience({
  managerId,
}: {
  managerId: string;
}) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<DetailState>({
    key: 0,
    kind: "loading",
  });
  const validId = isValidAdminManagerId(managerId);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();

    void adminApi
      .getManagerById(managerId, controller.signal)
      .then(({ manager }) => {
        if (!controller.signal.aborted) {
          setState({ key: retry, kind: "ready", manager });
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
  }, [managerId, retry, validId]);

  const visible = !validId
    ? {
        key: retry,
        kind: "error" as const,
        message: "This manager link is invalid.",
      }
    : state.key === retry
      ? state
      : { key: retry, kind: "loading" as const };
  const manager = visible.kind === "ready" ? visible.manager : null;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-11">
        <Link
          href="/dashboard/admin/managers"
          className="mb-6 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-[#315b42] transition-colors hover:text-[#173c2a] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Store Managers
        </Link>

        {visible.kind === "loading" ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 border-y border-[#d9dfd4] py-10 text-sm text-[#718071]"
          >
            <LoaderCircle
              aria-hidden="true"
              className="size-5 motion-safe:animate-spin motion-reduce:animate-none"
            />
            Loading manager details
          </div>
        ) : null}

        {visible.kind === "error" ? (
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
                <h1 className="font-semibold">Manager details unavailable</h1>
                <p className="mt-1">{visible.message}</p>
              </div>
            </div>
            {validId ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setRetry((value) => value + 1)}
                className="gap-2 border-[#d7b7ae] bg-transparent"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Try again
              </Button>
            ) : null}
          </section>
        ) : null}

        {manager ? (
          <>
            <header className="mb-8 border-b border-[#d9dfd4] pb-7">
              <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
                GreenBasket / people / manager
              </p>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
                    {manager.name}
                  </h1>
                  <p className="mt-3 break-all text-sm text-[#67766a]">
                    {manager.email}
                  </p>
                </div>
                <ManagerStatus isActive={manager.isActive} />
              </div>
            </header>

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
              <section aria-labelledby="manager-profile-heading">
                <SectionHeading id="manager-profile-heading">
                  Profile
                </SectionHeading>
                <dl className="grid gap-x-8 sm:grid-cols-2">
                  <DetailField label="Phone">
                    {manager.phone ?? "Not provided"}
                  </DetailField>
                  <DetailField label="Authentication">
                    {formatAdminAuthProvider(manager.authProvider)}
                  </DetailField>
                  <DetailField label="Account created">
                    {formatAdminDate(manager.createdAt)}
                  </DetailField>
                  <DetailField label="Last updated">
                    {formatAdminDate(manager.updatedAt)}
                  </DetailField>
                </dl>
              </section>

              <section aria-labelledby="manager-store-heading">
                <SectionHeading id="manager-store-heading">
                  Assigned Store
                </SectionHeading>
                {manager.assignedStore ? (
                  <div className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4">
                    <h2 className="font-serif text-xl text-[#294633]">
                      {manager.assignedStore.name}
                    </h2>
                    <p className="mt-1 break-all text-xs text-[#788377]">
                      {manager.assignedStore.slug}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Badge
                        className={
                          manager.assignedStore.isActive
                            ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
                            : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
                        }
                      >
                        {manager.assignedStore.isActive
                          ? "Store active"
                          : "Store inactive"}
                      </Badge>
                      {manager.assignedStore.logo ? (
                        <span className="text-xs text-[#788377]">
                          Store logo on file
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <p className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4 text-sm leading-6 text-[#718071]">
                    {manager.assignedStoreId
                      ? "The account has an assigned Store, but its summary is unavailable."
                      : "No Store is assigned to this manager."}
                  </p>
                )}
              </section>
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}

function SectionHeading({
  id,
  children,
}: {
  id: string;
  children: string;
}) {
  return (
    <h2
      id={id}
      className="mb-3 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
    >
      {children}
    </h2>
  );
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: string;
}) {
  return (
    <div className="border-b border-[#e2e6dd] py-4">
      <dt className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
        {label}
      </dt>
      <dd className="mt-2 text-sm leading-6 text-[#405344]">{children}</dd>
    </div>
  );
}

function ManagerStatus({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      className={
        isActive
          ? "w-fit border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
          : "w-fit border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
      }
    >
      {isActive ? "Active account" : "Inactive account"}
    </Badge>
  );
}

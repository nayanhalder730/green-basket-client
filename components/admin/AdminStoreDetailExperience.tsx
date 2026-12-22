"use client";

import Image from "next/image";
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
import { AdminStoreStatusActions } from "@/components/admin/AdminStoreStatusActions";
import { adminApi } from "@/lib/api";
import { formatAdminDate } from "@/lib/admin-utils";
import { isValidAdminStoreId } from "@/lib/admin-store-utils";
import type { AdminStore } from "@/lib/admin-types";

type StoreDetailState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; store: AdminStore };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Store details could not be loaded. Please try again.";
}

export function AdminStoreDetailExperience({
  storeId,
}: {
  storeId: string;
}) {
  const [retry, setRetry] = useState(0);
  const requestKey = `${storeId}:${retry}`;
  const [state, setState] = useState<StoreDetailState>({
    key: "",
    kind: "loading",
  });
  const validId = isValidAdminStoreId(storeId);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();

    void adminApi
      .getStoreById(storeId, controller.signal)
      .then(({ store }) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, kind: "ready", store });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            key: requestKey,
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [requestKey, storeId, validId]);

  const visible = !validId
    ? {
        key: requestKey,
        kind: "error" as const,
        message: "This Store link is invalid.",
      }
    : state.key === requestKey
      ? state
      : { key: requestKey, kind: "loading" as const };
  const store = visible.kind === "ready" ? visible.store : null;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-11">
        <Link
          href="/dashboard/admin/stores"
          className="mb-6 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-[#315b42] transition-colors hover:text-[#173c2a] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Stores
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
            Loading Store details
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
                <h1 className="font-semibold">
                  {validId ? "Store details unavailable" : "Invalid Store link"}
                </h1>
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

        {store ? (
          <>
            <header className="mb-8 border-b border-[#d9dfd4] pb-7">
              <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
                GreenBasket / marketplace / Store
              </p>
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div className="min-w-0">
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <StoreStatusBadge isActive={store.isActive} />
                    <span className="break-all text-xs text-[#788377]">
                      {store.slug}
                    </span>
                  </div>
                  <h1 className="break-words font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
                    {store.name}
                  </h1>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
                    {store.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/dashboard/admin/stores/${encodeURIComponent(store.id)}/edit`}
                    className="inline-flex min-h-10 items-center justify-center border border-[#cbd4c8] bg-[#faf9f4] px-4 text-sm font-medium text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
                  >
                    Edit Store
                  </Link>
                  <AdminStoreStatusActions
                    store={store}
                    onSaved={() => setRetry((value) => value + 1)}
                  />
                </div>
              </div>
            </header>

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
              <section aria-labelledby="admin-store-profile-heading">
                <SectionHeading id="admin-store-profile-heading">
                  Store profile
                </SectionHeading>
                <dl className="grid gap-x-8 sm:grid-cols-2">
                  <DetailField label="Address">{store.address}</DetailField>
                  <DetailField label="Phone">{store.phone}</DetailField>
                  <DetailField label="Email">
                    <a
                      href={`mailto:${store.email}`}
                      className="break-all text-[#315b42] underline-offset-4 hover:underline"
                    >
                      {store.email}
                    </a>
                  </DetailField>
                  <DetailField label="Created">
                    {formatAdminDate(store.createdAt)}
                  </DetailField>
                  <DetailField label="Last updated">
                    {formatAdminDate(store.updatedAt)}
                  </DetailField>
                </dl>

                <section
                  aria-labelledby="admin-store-images-heading"
                  className="mt-9"
                >
                  <SectionHeading id="admin-store-images-heading">
                    Store imagery
                  </SectionHeading>
                  {store.banner || store.logo ? (
                    <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_9rem]">
                      {store.banner ? (
                        <figure className="overflow-hidden border-y border-[#d9dfd4] bg-[#eef0e8]">
                          <Image
                            src={store.banner}
                            alt={`${store.name} banner`}
                            width={1200}
                            height={500}
                            unoptimized
                            className="aspect-[12/5] w-full object-cover"
                          />
                          <figcaption className="px-3 py-2 text-xs text-[#718071]">
                            Store banner
                          </figcaption>
                        </figure>
                      ) : null}
                      {store.logo ? (
                        <figure className="w-full max-w-36">
                          <Image
                            src={store.logo}
                            alt={`${store.name} logo`}
                            width={144}
                            height={144}
                            unoptimized
                            className="aspect-square w-full border border-[#d9dfd4] bg-white object-contain p-2"
                          />
                          <figcaption className="mt-2 text-xs text-[#718071]">
                            Store logo
                          </figcaption>
                        </figure>
                      ) : null}
                    </div>
                  ) : (
                    <p className="border-y border-[#d9dfd4] py-4 text-sm text-[#718071]">
                      No logo or banner has been added.
                    </p>
                  )}
                </section>
              </section>

              <section aria-labelledby="admin-store-manager-heading">
                <SectionHeading id="admin-store-manager-heading">
                  Assigned manager
                </SectionHeading>
                {store.manager ? (
                  <div className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-words font-serif text-xl text-[#294633]">
                          {store.manager.name}
                        </h2>
                        <a
                          href={`mailto:${store.manager.email}`}
                          className="mt-1 block break-all text-sm text-[#315b42] underline-offset-4 hover:underline"
                        >
                          {store.manager.email}
                        </a>
                        <p className="mt-1 text-sm text-[#68766a]">
                          {store.manager.phone ?? "No phone listed"}
                        </p>
                      </div>
                      <Badge
                        className={
                          store.manager.isActive
                            ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
                            : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
                        }
                      >
                        {store.manager.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-4 border-t border-[#e5e8df] pt-3 text-xs leading-5 text-[#718071]">
                      {store.manager.assignedStoreId === store.id
                        ? "Manager and Store assignment are recorded together."
                        : "The manager record reports a different assignment. Refresh before making assignment changes."}
                    </p>
                  </div>
                ) : (
                  <p className="border-y border-[#d9dfd4] bg-white/50 px-4 py-4 text-sm leading-6 text-[#718071]">
                    {store.managerId
                      ? "The Store retains a manager ID, but the manager summary is unavailable."
                      : "No manager summary is assigned. Choose an eligible manager before activating this Store."}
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

function StoreStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      className={
        isActive
          ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
          : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
      }
    >
      {isActive ? "Active" : "Inactive"}
    </Badge>
  );
}

function SectionHeading({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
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
  children: React.ReactNode;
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

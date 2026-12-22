"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Plus,
  RefreshCw,
  Search,
  Store as StoreIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AdminStoreStatusActions } from "@/components/admin/AdminStoreStatusActions";
import { adminApi } from "@/lib/api";
import { ADMIN_STORE_PAGE_SIZE } from "@/lib/admin-store-utils";
import type {
  AdminManager,
  AdminStore,
  AdminStoreListData,
  AdminStoreListQuery,
  AdminStoreSort,
} from "@/lib/admin-types";

type StoreStatusFilter = "all" | "active" | "inactive";
type StoreFilterDraft = {
  search: string;
  status: StoreStatusFilter;
  managerId: string;
  sort: AdminStoreSort;
};
type AppliedFilters = Omit<AdminStoreListQuery, "page" | "limit">;

type StoreListState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; data: AdminStoreListData };

type ManagerOptionsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; managers: AdminManager[] };

const INITIAL_DRAFT: StoreFilterDraft = {
  search: "",
  status: "all",
  managerId: "",
  sort: "newest",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Stores could not be loaded. Please try again.";
}

function LoadingStores() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 border-y border-[#d9dfd4] py-6"
    >
      <span className="sr-only">Loading Stores</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-16 rounded-sm bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function AdminStoresExperience() {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [managerRetry, setManagerRetry] = useState(0);
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({
    sort: "newest",
  });
  const requestKey = `${page}:${retry}:${JSON.stringify(appliedFilters)}`;
  const [list, setList] = useState<StoreListState>({
    key: "",
    kind: "loading",
  });
  const [managerOptions, setManagerOptions] =
    useState<ManagerOptionsState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .getStores(
        {
          page,
          limit: ADMIN_STORE_PAGE_SIZE,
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

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .getManagersAcrossPages(undefined, controller.signal)
      .then((managers) => {
        if (!controller.signal.aborted) {
          setManagerOptions({ kind: "ready", managers });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setManagerOptions({
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [managerRetry]);

  const visible =
    list.key === requestKey
      ? list
      : { key: requestKey, kind: "loading" as const };
  const data = visible.kind === "ready" ? visible.data : null;
  const hasAppliedFilters = Boolean(
    appliedFilters.search || appliedFilters.isActive !== undefined ||
      appliedFilters.managerId
  );
  const isEmptyPage = data?.stores.length === 0 && data.pagination.total > 0;
  const pageDescription = data
    ? `Page ${data.pagination.totalPages === 0 ? 0 : data.pagination.page} of ${data.pagination.totalPages}`
    : `Page ${page}`;

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = draft.search.trim();
    setAppliedFilters({
      ...(search ? { search } : {}),
      ...(draft.status !== "all"
        ? { isActive: draft.status === "active" }
        : {}),
      ...(draft.managerId ? { managerId: draft.managerId } : {}),
      sort: draft.sort,
    });
    setPage(1);
  }

  function resetFilters() {
    setDraft(INITIAL_DRAFT);
    setAppliedFilters({ sort: "newest" });
    setPage(1);
  }

  function updateDraft<K extends keyof StoreFilterDraft>(
    field: K,
    value: StoreFilterDraft[K]
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function refreshStores() {
    setRetry((value) => value + 1);
  }

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 flex flex-col justify-between gap-5 border-b border-[#d9dfd4] pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
              GreenBasket / marketplace
            </p>
            <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              Stores
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
              Keep each Store’s public details and manager assignment in order.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={refreshStores}
              disabled={visible.kind === "loading"}
              className="h-10 gap-2 border-[#cbd4c8] bg-[#faf9f4] text-[#244b36] hover:bg-[#f0f1e9]"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Refresh
            </Button>
            <Link
              href="/dashboard/admin/stores/new"
              className="inline-flex min-h-10 items-center gap-2 bg-[#244b36] px-4 text-sm font-medium text-white transition-colors hover:bg-[#173c2a] motion-reduce:transition-none"
            >
              <Plus aria-hidden="true" className="size-4" />
              Create Store
            </Link>
          </div>
        </header>

        <form
          onSubmit={applyFilters}
          aria-label="Store filters"
          className="mb-6 border-y border-[#d9dfd4] bg-white/50 px-4 py-5 sm:px-5"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(15rem,1.5fr)_repeat(3,minmax(9rem,1fr))]">
            <label className="space-y-2">
              <span className="text-xs font-medium text-[#526657]">
                Search Stores
              </span>
              <span className="relative block">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#839083]"
                />
                <Input
                  value={draft.search}
                  maxLength={100}
                  onChange={(event) => updateDraft("search", event.target.value)}
                  placeholder="Name, slug, or address"
                  className="h-10 border-[#d9dfd4] bg-[#faf9f4] pl-9"
                />
              </span>
            </label>

            <FilterSelect
              id="admin-store-status-filter"
              label="Status"
              value={draft.status}
              onChange={(value) =>
                updateDraft("status", value as StoreStatusFilter)
              }
            >
              <option value="all">All Stores</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </FilterSelect>

            <FilterSelect
              id="admin-store-manager-filter"
              label="Assigned manager"
              value={draft.managerId}
              disabled={managerOptions.kind !== "ready"}
              onChange={(value) => updateDraft("managerId", value)}
            >
              <option value="">
                {managerOptions.kind === "loading"
                  ? "Loading managers"
                  : "All managers"}
              </option>
              {managerOptions.kind === "ready"
                ? managerOptions.managers.map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.name}
                      {!manager.isActive ? " (inactive)" : ""}
                    </option>
                  ))
                : null}
            </FilterSelect>

            <FilterSelect
              id="admin-store-sort"
              label="Sort by"
              value={draft.sort}
              onChange={(value) =>
                updateDraft("sort", value as AdminStoreSort)
              }
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name_asc">Name A to Z</option>
              <option value="name_desc">Name Z to A</option>
            </FilterSelect>
          </div>
          {managerOptions.kind === "error" ? (
            <p role="alert" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#843e32]">
              Manager filters are unavailable. {managerOptions.message}
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  setManagerOptions({ kind: "loading" });
                  setManagerRetry((value) => value + 1);
                }}
                className="h-auto p-0 text-[#843e32]"
              >
                Retry manager list
              </Button>
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#e2e6dd] pt-4">
            {hasAppliedFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
              >
                Clear filters
              </Button>
            ) : null}
            <Button
              type="submit"
              className="gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
            >
              Apply filters
            </Button>
          </div>
        </form>

        {data ? (
          <p className="mb-3 text-sm text-[#718071]" aria-live="polite">
            {data.pagination.total.toLocaleString("en-US")}{" "}
            {data.pagination.total === 1 ? "Store" : "Stores"}
          </p>
        ) : null}

        {visible.kind === "loading" ? (
          <LoadingStores />
        ) : visible.kind === "error" ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-4 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <p className="font-semibold">Stores could not be loaded.</p>
                <p className="mt-1">{visible.message}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={refreshStores}
              className="border-[#d7b7ae] bg-transparent"
            >
              Try again
            </Button>
          </div>
        ) : data?.pagination.total === 0 ? (
          <section className="border-y border-[#d9dfd4] py-14 text-center">
            <StoreIcon
              aria-hidden="true"
              className="mx-auto size-8 text-[#7c8b7c]"
            />
            <h2 className="mt-4 font-serif text-2xl text-[#304b39]">
              {hasAppliedFilters ? "No Stores match these filters" : "No Stores yet"}
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              {hasAppliedFilters
                ? "Adjust the search or filters to see more results."
                : "Create a Store when its details and manager are ready."}
            </p>
            {hasAppliedFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="mt-5 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42]"
              >
                Clear filters
              </Button>
            ) : (
              <Link
                href="/dashboard/admin/stores/new"
                className="mt-5 inline-flex min-h-10 items-center gap-2 bg-[#244b36] px-4 text-sm font-medium text-white hover:bg-[#173c2a]"
              >
                <Plus aria-hidden="true" className="size-4" />
                Create Store
              </Link>
            )}
          </section>
        ) : isEmptyPage ? (
          <div className="border-y border-[#d9dfd4] px-5 py-8 text-center text-sm text-[#718071]">
            This page no longer has Stores. Return to the first page to refresh
            the current results.
            <div>
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  setPage(1);
                  refreshStores();
                }}
                className="mt-2 text-[#315b42]"
              >
                Return to page one
              </Button>
            </div>
          </div>
        ) : data ? (
          <>
            <div className="hidden border-y border-[#d9dfd4] md:block">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#f2f2ea] text-[0.66rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">Store</th>
                    <th scope="col" className="px-4 py-3">Manager</th>
                    <th scope="col" className="px-4 py-3">Location &amp; contact</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6dd]">
                  {data.stores.map((store) => (
                    <StoreTableRow
                      key={store.id}
                      store={store}
                      onChanged={refreshStores}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#e2e6dd] border-y border-[#d9dfd4] md:hidden">
              {data.stores.map((store) => (
                <StoreCard
                  key={store.id}
                  store={store}
                  onChanged={refreshStores}
                />
              ))}
            </div>
            <nav
              aria-label="Store pages"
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
                {pageDescription}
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
  disabled,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="space-y-2">
      <span className="text-xs font-medium text-[#526657]">{label}</span>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {children}
      </select>
    </label>
  );
}

function StoreManagerCell({ store }: { store: AdminStore }) {
  if (!store.manager) {
    return (
      <span className="text-sm text-[#718071]">
        {store.managerId ? "Manager details unavailable" : "No manager listed"}
      </span>
    );
  }

  return (
    <div className="min-w-0">
      <p className="font-medium text-[#354a3a]">{store.manager.name}</p>
      <p className="mt-1 break-all text-xs text-[#788377]">
        {store.manager.email}
      </p>
      {!store.manager.isActive ? (
        <Badge className="mt-2 border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]">
          Manager inactive
        </Badge>
      ) : null}
    </div>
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

function StoreActions({
  store,
  onChanged,
}: {
  store: AdminStore;
  onChanged: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={`/dashboard/admin/stores/${encodeURIComponent(store.id)}`}
        className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
      >
        Details
      </Link>
      <Link
        href={`/dashboard/admin/stores/${encodeURIComponent(store.id)}/edit`}
        className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
      >
        Edit
      </Link>
      <AdminStoreStatusActions store={store} onSaved={onChanged} />
    </div>
  );
}

function StoreTableRow({
  store,
  onChanged,
}: {
  store: AdminStore;
  onChanged: () => void;
}) {
  return (
    <tr className="bg-[#fbfaf5]">
      <th scope="row" className="px-4 py-4 font-normal">
        <Link
          href={`/dashboard/admin/stores/${encodeURIComponent(store.id)}`}
          className="font-medium text-[#294633] underline-offset-4 hover:underline"
        >
          {store.name}
        </Link>
        <p className="mt-1 break-all text-xs text-[#788377]">{store.slug}</p>
      </th>
      <td className="max-w-56 px-4 py-4">
        <StoreManagerCell store={store} />
      </td>
      <td className="max-w-64 px-4 py-4 text-sm text-[#68766a]">
        <p>{store.address}</p>
        <p className="mt-1 break-all text-xs">{store.email}</p>
      </td>
      <td className="px-4 py-4">
        <StoreStatusBadge isActive={store.isActive} />
      </td>
      <td className="px-4 py-4">
        <div className="flex justify-end">
          <StoreActions store={store} onChanged={onChanged} />
        </div>
      </td>
    </tr>
  );
}

function StoreCard({
  store,
  onChanged,
}: {
  store: AdminStore;
  onChanged: () => void;
}) {
  return (
    <article className="bg-[#fbfaf5] px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/dashboard/admin/stores/${encodeURIComponent(store.id)}`}
            className="font-medium text-[#294633] underline-offset-4 hover:underline"
          >
            {store.name}
          </Link>
          <p className="mt-1 break-all text-xs text-[#788377]">{store.slug}</p>
        </div>
        <StoreStatusBadge isActive={store.isActive} />
      </div>
      <div className="mt-4 grid gap-4 border-t border-[#e5e8df] pt-3 text-sm sm:grid-cols-2">
        <div>
          <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Assigned manager
          </p>
          <div className="mt-1">
            <StoreManagerCell store={store} />
          </div>
        </div>
        <div>
          <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Store address
          </p>
          <p className="mt-1 text-[#68766a]">{store.address}</p>
          <p className="mt-1 break-all text-xs text-[#788377]">{store.email}</p>
        </div>
      </div>
      <div className="mt-3 border-t border-[#e5e8df] pt-3">
        <StoreActions store={store} onChanged={onChanged} />
      </div>
    </article>
  );
}

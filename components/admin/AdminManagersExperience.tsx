"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  LoaderCircle,
  Plus,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { AdminManagerCreateForm } from "@/components/admin/AdminManagerCreateForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import {
  formatAdminAuthProvider,
  ADMIN_MANAGER_PAGE_SIZE,
} from "@/lib/admin-utils";
import type {
  AdminManager,
  AdminManagerListData,
} from "@/lib/admin-types";

type ManagerFilter = "all" | "active" | "inactive";

type ListState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; data: AdminManagerListData };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Store Managers could not be loaded. Please try again.";
}

function LoadingManagers() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 border-y border-[#d9dfd4] py-6"
    >
      <span className="sr-only">Loading Store Managers</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-16 rounded-sm bg-[#e9ece3] motion-safe:animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function AdminManagersExperience() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ManagerFilter>("all");
  const [retry, setRetry] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [targetManager, setTargetManager] = useState<AdminManager | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const statusLock = useRef(false);
  const requestKey = `${page}:${filter}:${retry}`;
  const [list, setList] = useState<ListState>({
    key: "",
    kind: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();
    const isActive =
      filter === "all" ? undefined : filter === "active";

    void adminApi
      .getManagers(
        {
          page,
          limit: ADMIN_MANAGER_PAGE_SIZE,
          isActive,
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
  }, [filter, page, requestKey]);

  const visible =
    list.key === requestKey
      ? list
      : { key: requestKey, kind: "loading" as const };
  const data = visible.kind === "ready" ? visible.data : null;

  async function createManager(
    payload: Parameters<typeof adminApi.createManager>[0]
  ) {
    const { manager } = await adminApi.createManager(payload);
    setCreateOpen(false);
    setPage(1);
    setRetry((value) => value + 1);
    toast.success(
      `${manager.name} was created as an active, unassigned Store Manager.`
    );
  }

  async function updateStatus() {
    const manager = targetManager;
    if (!manager || statusLock.current) return;

    statusLock.current = true;
    setIsUpdatingStatus(true);
    setStatusError(null);
    try {
      const { manager: updatedManager } = await adminApi.updateManagerStatus(
        manager.id,
        { isActive: !manager.isActive }
      );

      setList((current) =>
        current.kind === "ready" && current.key === requestKey
          ? {
              ...current,
              data: {
                ...current.data,
                managers: current.data.managers.map((item) =>
                  item.id === updatedManager.id ? updatedManager : item
                ),
              },
            }
          : current
      );
      setTargetManager(null);
      toast.success(
        `${updatedManager.name} is ${updatedManager.isActive ? "active" : "inactive"}. Store assignments and business records were not changed.`
      );
      setRetry((value) => value + 1);
    } catch (error) {
      setStatusError(getErrorMessage(error));
    } finally {
      statusLock.current = false;
      setIsUpdatingStatus(false);
    }
  }

  const hasNoManagers = data?.pagination.total === 0;
  const pageDescription = data
    ? `Page ${data.pagination.totalPages === 0 ? 0 : data.pagination.page} of ${data.pagination.totalPages}`
    : `Page ${page}`;

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 flex flex-col justify-between gap-5 border-b border-[#d9dfd4] pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
              GreenBasket / people
            </p>
            <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
              Store Managers
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
              Create manager accounts and keep access aligned with the
              marketplace’s operating needs.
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
              <RefreshCw aria-hidden="true" className="size-4" />
              Refresh
            </Button>
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-10 gap-2 bg-[#244b36] px-4 text-white hover:bg-[#173c2a]"
            >
              <Plus aria-hidden="true" className="size-4" />
              Create manager
            </Button>
          </div>
        </header>

        <section
          aria-label="Store Manager filters"
          className="mb-5 flex flex-col gap-3 border-y border-[#d9dfd4] bg-white/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <label className="max-w-sm space-y-2">
            <span className="text-xs font-medium text-[#526657]">
              Account status
            </span>
            <select
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value as ManagerFilter);
                setPage(1);
              }}
              aria-label="Filter Store Managers by account status"
              className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-[#faf9f4] px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30"
            >
              <option value="all">All managers</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          {data ? (
            <p className="text-sm text-[#718071]" aria-live="polite">
              {data.pagination.total.toLocaleString("en-US")}{" "}
              {data.pagination.total === 1 ? "manager" : "managers"}
            </p>
          ) : null}
        </section>

        {visible.kind === "loading" ? (
          <LoadingManagers />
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
                <p className="font-semibold">
                  Store Managers could not be loaded.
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
          </div>
        ) : hasNoManagers ? (
          <div className="border-y border-[#d9dfd4] py-14 text-center">
            <UserRound
              aria-hidden="true"
              className="mx-auto size-8 text-[#7c8b7c]"
            />
            <h2 className="mt-4 font-serif text-2xl text-[#304b39]">
              {filter === "all" ? "No Store Managers yet" : "No managers match this filter"}
            </h2>
            <p className="mt-2 text-sm text-[#718071]">
              {filter === "all"
                ? "Create an account when a new manager is ready to join."
                : "Choose another account status to see more managers."}
            </p>
            {filter === "all" ? (
              <Button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-5 gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
              >
                <Plus aria-hidden="true" className="size-4" />
                Create manager
              </Button>
            ) : null}
          </div>
        ) : data ? (
          <>
            {data.managers.length === 0 && data.pagination.total > 0 ? (
              <div className="border-y border-[#d9dfd4] px-5 py-8 text-center text-sm text-[#718071]">
                This page no longer has managers. Return to the first page to
                refresh the current results.
                <div>
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => {
                      setPage(1);
                      setRetry((value) => value + 1);
                    }}
                    className="mt-2 text-[#315b42]"
                  >
                    Return to page one
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="hidden border-y border-[#d9dfd4] md:block">
                  <table className="w-full border-collapse text-left">
                    <thead className="bg-[#f2f2ea] text-[0.66rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3">Manager</th>
                        <th scope="col" className="px-4 py-3">Store</th>
                        <th scope="col" className="px-4 py-3">Access</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                        <th scope="col" className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2e6dd]">
                      {data.managers.map((manager) => (
                        <ManagerTableRow
                          key={manager.id}
                          manager={manager}
                          onToggleStatus={() => {
                            setStatusError(null);
                            setTargetManager(manager);
                          }}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="divide-y divide-[#e2e6dd] border-y border-[#d9dfd4] md:hidden">
                  {data.managers.map((manager) => (
                    <ManagerCard
                      key={manager.id}
                      manager={manager}
                      onToggleStatus={() => {
                        setStatusError(null);
                        setTargetManager(manager);
                      }}
                    />
                  ))}
                </div>
                <nav
                  aria-label="Store Manager pages"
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
            )}
          </>
        ) : null}
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={(open) => setCreateOpen(open)}
      >
        <DialogContent className="max-h-[min(90vh,48rem)] overflow-y-auto border border-[#d9dfd4] bg-[#faf9f4] p-5 text-[#243c2e] sm:max-w-lg sm:p-7">
          <DialogHeader>
            <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              New account
            </p>
            <DialogTitle className="font-serif text-2xl text-[#1e3e2d]">
              Create a Store Manager
            </DialogTitle>
            <DialogDescription className="text-[#68766a]">
              Set up an active manager account using the verified account
              requirements.
            </DialogDescription>
          </DialogHeader>
          <AdminManagerCreateForm
            onSubmit={createManager}
            onCancel={() => setCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={targetManager !== null}
        onOpenChange={(open) => {
          if (!open && !isUpdatingStatus) {
            setTargetManager(null);
            setStatusError(null);
          }
        }}
      >
        <DialogContent className="border border-[#d9dfd4] bg-[#faf9f4] p-5 text-[#243c2e] sm:max-w-lg sm:p-7">
          <DialogHeader>
            <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              Account access
            </p>
            <DialogTitle className="font-serif text-2xl text-[#1e3e2d]">
              {targetManager?.isActive ? "Deactivate this manager?" : "Activate this manager?"}
            </DialogTitle>
            <DialogDescription className="text-[#68766a]">
              {targetManager?.isActive
                ? `This will prevent ${targetManager.name} from signing in. It will not transfer Store assignments or change Store, product, or order records.`
                : `This will restore sign-in access for ${targetManager?.name}. Existing Store assignments and business records remain unchanged.`}
            </DialogDescription>
          </DialogHeader>
          {statusError ? (
            <p
              role="alert"
              className="flex items-start gap-2 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-3 py-3 text-sm text-[#843e32]"
            >
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              {statusError}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 border-t border-[#e2e6dd] pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isUpdatingStatus}
              onClick={() => {
                setTargetManager(null);
                setStatusError(null);
              }}
              className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
            >
              Keep account
            </Button>
            <Button
              type="button"
              disabled={isUpdatingStatus || targetManager === null}
              onClick={() => void updateStatus()}
              className={
                targetManager?.isActive
                  ? "gap-2 bg-[#8f493b] text-white hover:bg-[#78392f]"
                  : "gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
              }
            >
              {isUpdatingStatus ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                  />
                  Saving status
                </>
              ) : targetManager?.isActive ? (
                "Confirm deactivation"
              ) : (
                "Confirm activation"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function ManagerTableRow({
  manager,
  onToggleStatus,
}: {
  manager: AdminManager;
  onToggleStatus: () => void;
}) {
  return (
    <tr className="bg-[#fbfaf5]">
      <th scope="row" className="px-4 py-4 font-normal">
        <Link
          href={`/dashboard/admin/managers/${encodeURIComponent(manager.id)}`}
          className="font-medium text-[#294633] underline-offset-4 hover:underline"
        >
          {manager.name}
        </Link>
        <p className="mt-1 break-all text-xs text-[#788377]">{manager.email}</p>
        <p className="mt-1 text-xs text-[#788377]">
          {manager.phone ?? "No phone listed"}
        </p>
      </th>
      <td className="px-4 py-4">
        <StoreAssignment manager={manager} />
      </td>
      <td className="px-4 py-4 text-sm text-[#68766a]">
        {formatAdminAuthProvider(manager.authProvider)}
      </td>
      <td className="px-4 py-4">
        <ManagerStatusBadge isActive={manager.isActive} />
      </td>
      <td className="px-4 py-4 text-right">
        <div className="flex justify-end gap-2">
          <ManagerDetailsLink manager={manager} />
          <Button
            type="button"
            variant="outline"
            onClick={onToggleStatus}
            className={
              manager.isActive
                ? "border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
                : "border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
            }
          >
            {manager.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </td>
    </tr>
  );
}

function ManagerCard({
  manager,
  onToggleStatus,
}: {
  manager: AdminManager;
  onToggleStatus: () => void;
}) {
  return (
    <article className="bg-[#fbfaf5] px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/dashboard/admin/managers/${encodeURIComponent(manager.id)}`}
            className="font-medium text-[#294633] underline-offset-4 hover:underline"
          >
            {manager.name}
          </Link>
          <p className="mt-1 break-all text-sm text-[#68766a]">{manager.email}</p>
          <p className="mt-1 text-xs text-[#788377]">
            {manager.phone ?? "No phone listed"}
          </p>
        </div>
        <ManagerStatusBadge isActive={manager.isActive} />
      </div>
      <div className="mt-4 grid gap-3 border-t border-[#e5e8df] pt-3 text-sm sm:grid-cols-2">
        <div>
          <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Assigned Store
          </p>
          <StoreAssignment manager={manager} />
        </div>
        <div>
          <p className="text-[0.64rem] font-semibold tracking-[0.12em] text-[#748172] uppercase">
            Sign-in
          </p>
          <p className="mt-1 text-[#68766a]">
            {formatAdminAuthProvider(manager.authProvider)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 border-t border-[#e5e8df] pt-3">
        <ManagerDetailsLink manager={manager} />
        <Button
          type="button"
          variant="outline"
          onClick={onToggleStatus}
          className={
            manager.isActive
              ? "border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
              : "border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
          }
        >
          {manager.isActive ? "Deactivate" : "Activate"}
        </Button>
      </div>
    </article>
  );
}

function StoreAssignment({ manager }: { manager: AdminManager }) {
  if (manager.assignedStore) {
    return (
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <span className="font-medium text-[#354a3a]">
          {manager.assignedStore.name}
        </span>
        <Badge
          className={
            manager.assignedStore.isActive
              ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
              : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
          }
        >
          {manager.assignedStore.isActive ? "Store active" : "Store inactive"}
        </Badge>
      </div>
    );
  }

  return (
    <p className="mt-1 text-sm text-[#718071]">
      {manager.assignedStoreId
        ? "Assigned Store details unavailable"
        : "Unassigned"}
    </p>
  );
}

function ManagerStatusBadge({ isActive }: { isActive: boolean }) {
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

function ManagerDetailsLink({ manager }: { manager: AdminManager }) {
  return (
    <Link
      href={`/dashboard/admin/managers/${encodeURIComponent(manager.id)}`}
      className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-[#315b42] transition-colors hover:bg-[#edf1e9] motion-reduce:transition-none"
    >
      Details
    </Link>
  );
}

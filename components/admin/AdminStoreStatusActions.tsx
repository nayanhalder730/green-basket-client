"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import { requiresStoreManagerReplacement } from "@/lib/admin-store-utils";
import type { AdminManager, AdminStore } from "@/lib/admin-types";

type StoreAction = "activate" | "deactivate";
type CandidateState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; managers: AdminManager[] };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "The Store status could not be changed. Please try again.";
}

export function AdminStoreStatusActions({
  store,
  onSaved,
}: {
  store: AdminStore;
  onSaved: () => void;
}) {
  const [action, setAction] = useState<StoreAction | null>(null);
  const [candidateRetry, setCandidateRetry] = useState(0);
  const [candidates, setCandidates] = useState<CandidateState>({
    kind: "loading",
  });
  const [selectedManagerId, setSelectedManagerId] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const actionLock = useRef(false);
  const needsReplacement =
    !store.managerId || requiresStoreManagerReplacement(store.manager);

  useEffect(() => {
    if (action !== "activate" || !needsReplacement) return;

    const controller = new AbortController();
    void adminApi
      .getEligibleManagers(controller.signal)
      .then((managers) => {
        if (!controller.signal.aborted) {
          setCandidates({ kind: "ready", managers });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setCandidates({ kind: "error", message: getErrorMessage(error) });
        }
      });

    return () => controller.abort();
  }, [action, candidateRetry, needsReplacement]);

  const selectedManager =
    candidates.kind === "ready"
      ? candidates.managers.find((manager) => manager.id === selectedManagerId)
      : undefined;

  async function confirmAction() {
    if (action === null || actionLock.current) return;
    if (
      action === "activate" &&
      needsReplacement &&
      (!selectedManager || !selectedManager.isActive || selectedManager.assignedStoreId !== null)
    ) {
      setActionError("Choose an active, unassigned Store Manager before activation.");
      return;
    }

    actionLock.current = true;
    setIsSaving(true);
    setActionError(null);
    try {
      if (action === "deactivate") {
        await adminApi.deactivateStore(store.id);
        toast.success(
          `${store.name} was deactivated. Its manager assignment remains in place.`
        );
      } else {
        await adminApi.updateStore(store.id, {
          isActive: true,
          ...(selectedManager ? { managerId: selectedManager.id } : {}),
        });
        toast.success(
          selectedManager
            ? `${selectedManager.name} was assigned and ${store.name} was activated.`
            : `${store.name} was activated.`
        );
      }
      setAction(null);
      setSelectedManagerId("");
      onSaved();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      actionLock.current = false;
      setIsSaving(false);
    }
  }

  function closeDialog(open: boolean) {
    if (open || isSaving) return;
    setAction(null);
    setSelectedManagerId("");
    setActionError(null);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setActionError(null);
          setSelectedManagerId("");
          setCandidates({ kind: "loading" });
          setAction(store.isActive ? "deactivate" : "activate");
        }}
        className={
          store.isActive
            ? "min-h-9 border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]"
            : "min-h-9 border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]"
        }
      >
        {store.isActive ? "Deactivate" : "Activate"}
      </Button>

      <Dialog open={action !== null} onOpenChange={closeDialog}>
        <DialogContent className="max-h-[min(90vh,42rem)] overflow-y-auto border border-[#d9dfd4] bg-[#faf9f4] p-5 text-[#243c2e] sm:max-w-lg sm:p-7">
          <DialogHeader>
            <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              Store status
            </p>
            <DialogTitle className="font-serif text-2xl text-[#1e3e2d]">
              {action === "deactivate"
                ? "Deactivate this Store?"
                : "Activate this Store?"}
            </DialogTitle>
            <DialogDescription className="text-[#68766a]">
              {action === "deactivate"
                ? `This will hide ${store.name} from the active marketplace. Store data and the current manager assignment will remain.`
                : needsReplacement
                  ? `Choose an active, unassigned manager to replace the current assignment before ${store.name} is activated.`
                  : `This will make ${store.name} active again. Its current manager assignment will remain.`}
            </DialogDescription>
          </DialogHeader>

          {action === "activate" && needsReplacement ? (
            <div className="space-y-3">
              <div className="border-l-2 border-[#b18c53] bg-[#f7f0e3] px-4 py-3 text-sm leading-5 text-[#785b31]">
                Current manager:{" "}
                {store.manager
                  ? `${store.manager.name}${store.manager.isActive ? "" : " (inactive)"}`
                  : "assignment details unavailable"}
              </div>
              {candidates.kind === "loading" ? (
                <p role="status" className="flex items-center gap-2 text-sm text-[#718071]">
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                  />
                  Finding eligible managers
                </p>
              ) : candidates.kind === "error" ? (
                <div role="alert" className="space-y-2 text-sm text-[#843e32]">
                  <p>{candidates.message}</p>
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => {
                      setCandidates({ kind: "loading" });
                      setCandidateRetry((value) => value + 1);
                    }}
                    className="h-auto p-0 text-[#843e32]"
                  >
                    Retry manager list
                  </Button>
                </div>
              ) : candidates.managers.length === 0 ? (
                <div className="border-y border-[#d9dfd4] py-4 text-sm leading-6 text-[#68766a]">
                  No active, unassigned managers are available. Create or
                  unassign a manager before activating this Store.
                </div>
              ) : (
                <label className="block space-y-2">
                  <span className="text-xs font-medium text-[#526657]">
                    Replacement manager
                  </span>
                  <select
                    value={selectedManagerId}
                    disabled={isSaving}
                    onChange={(event) =>
                      setSelectedManagerId(event.target.value)
                    }
                    aria-label="Replacement Store Manager"
                    className="h-10 w-full rounded-lg border border-[#d9dfd4] bg-white px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">Choose a manager</option>
                    {candidates.managers.map((manager) => (
                      <option key={manager.id} value={manager.id}>
                        {manager.name} ({manager.email})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          ) : null}

          {actionError ? (
            <p
              role="alert"
              className="flex items-start gap-2 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-3 py-3 text-sm text-[#843e32]"
            >
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>{actionError}</span>
            </p>
          ) : null}

          <DialogFooter className="flex-col-reverse border-t border-[#e2e6dd] pt-4 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={() => closeDialog(false)}
              disabled={isSaving}
              className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
            >
              Keep Store
            </Button>
            <Button
              type="button"
              onClick={() => void confirmAction()}
              disabled={
                isSaving ||
                (action === "activate" &&
                  needsReplacement &&
                  (candidates.kind !== "ready" ||
                    candidates.managers.length === 0 ||
                    !selectedManagerId))
              }
              className={
                action === "deactivate"
                  ? "gap-2 bg-[#8f493b] text-white hover:bg-[#78392f]"
                  : "gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
              }
            >
              {isSaving ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                  />
                  Saving status
                </>
              ) : action === "deactivate" ? (
                "Confirm deactivation"
              ) : selectedManager ? (
                "Assign manager and activate"
              ) : (
                "Confirm activation"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

"use client";

import { useRef, useState } from "react";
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
import { canActivateAdminProduct } from "@/lib/admin-product-utils";
import type { AdminProduct } from "@/lib/admin-types";

type ProductAction = "activate" | "deactivate" | "toggleFeatured";

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "The Product status could not be changed. Please try again.";
}

export function AdminProductStatusActions({
  product,
  onSaved,
  compact = false,
}: {
  product: AdminProduct;
  onSaved: () => void;
  compact?: boolean;
}) {
  const [action, setAction] = useState<ProductAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const actionLock = useRef(false);
  const canActivate = canActivateAdminProduct(product);
  const activationBlocked = !product.isActive && !canActivate;
  const activationHintId = `admin-product-activation-hint-${product.id}`;
  const buttonSize = compact ? "min-h-8 px-2 text-xs" : "min-h-9";

  async function confirmAction() {
    if (action === null || actionLock.current) return;
    if (action === "activate" && !canActivate) {
      setActionError(
        "Assign an active Store to this Product before activating it."
      );
      return;
    }

    actionLock.current = true;
    setIsSaving(true);
    setActionError(null);

    try {
      if (action === "deactivate") {
        await adminApi.deactivateProduct(product.id);
        toast.success(
          `${product.name} was deactivated. The Product record was kept.`
        );
      } else if (action === "activate") {
        await adminApi.updateProduct(product.id, { isActive: true });
        toast.success(`${product.name} was activated.`);
      } else {
        const nextFeatured = !product.isFeatured;
        await adminApi.updateProduct(product.id, {
          isFeatured: nextFeatured,
        });
        toast.success(
          nextFeatured
            ? `${product.name} is now featured.`
            : `${product.name} is no longer featured.`
        );
      }
      setAction(null);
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
    setActionError(null);
  }

  function openAction(nextAction: ProductAction) {
    setActionError(null);
    setAction(nextAction);
  }

  const dialogTitle =
    action === "deactivate"
      ? "Deactivate this Product?"
      : action === "activate"
        ? "Activate this Product?"
        : product.isFeatured
          ? "Remove featured status?"
          : "Feature this Product?";

  const dialogDescription =
    action === "deactivate"
      ? `${product.name} will be deactivated, not permanently deleted. It will be hidden from the active marketplace while its record and order references remain.`
      : action === "activate"
        ? `${product.name} will become active again under its current Store.`
        : product.isFeatured
          ? `${product.name} will no longer receive featured placement across the marketplace.`
          : `${product.name} will be marked as featured and prioritized where featured Products are shown.`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {product.isActive ? (
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => openAction("deactivate")}
            className={`${buttonSize} border-[#d7bfb0] bg-[#fffaf5] text-[#805140] hover:bg-[#f5ebe2]`}
          >
            Deactivate
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={isSaving || activationBlocked}
            aria-describedby={
              activationBlocked ? activationHintId : undefined
            }
            onClick={() => openAction("activate")}
            className={`${buttonSize} border-[#cbd4c8] bg-[#faf9f4] text-[#315b42] hover:bg-[#edf1e9]`}
          >
            Activate
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={() => openAction("toggleFeatured")}
          className={`${buttonSize} border-[#cbd4c8] bg-[#faf9f4] text-[#526657] hover:bg-[#edf1e9]`}
        >
          {product.isFeatured ? "Unfeature" : "Feature"}
        </Button>
      </div>
      {activationBlocked ? (
        <p id={activationHintId} className="text-xs leading-4 text-[#785b31]">
          Assign an active Store before activating.
        </p>
      ) : null}

      <Dialog open={action !== null} onOpenChange={closeDialog}>
        <DialogContent className="border border-[#d9dfd4] bg-[#faf9f4] p-5 text-[#243c2e] sm:max-w-lg sm:p-7">
          <DialogHeader>
            <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              Product status
            </p>
            <DialogTitle className="font-serif text-2xl text-[#1e3e2d]">
              {dialogTitle}
            </DialogTitle>
            <DialogDescription className="text-[#68766a]">
              {dialogDescription}
            </DialogDescription>
          </DialogHeader>

          {action === "deactivate" ? (
            <p className="border-l-2 border-[#b18c53] bg-[#f7f0e3] px-4 py-3 text-sm leading-5 text-[#785b31]">
              This is a soft deactivation. You can activate the Product again
              later while its Store remains active.
            </p>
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
              disabled={isSaving}
              onClick={() => closeDialog(false)}
              className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isSaving}
              onClick={() => void confirmAction()}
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
              ) : action === "activate" ? (
                "Confirm activation"
              ) : product.isFeatured ? (
                "Remove featured"
              ) : (
                "Mark as featured"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

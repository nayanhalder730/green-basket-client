"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { isImageUploadBlocked } from "@/lib/image-upload-controller";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import {
  filterEligibleStoreManagers,
  getAdminStoreFormValues,
  isValidAdminStoreId,
  toCreateAdminStorePayload,
  validateAdminStoreForm,
} from "@/lib/admin-store-utils";
import type {
  AdminManager,
  AdminStore,
  AdminStoreProfilePayload,
  CreateAdminStorePayload,
} from "@/lib/admin-types";
import type {
  AdminStoreFormErrors,
  AdminStoreFormValues,
} from "@/lib/admin-store-utils";

type ManagerState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; managers: AdminManager[] };

type StoreState =
  | { key: string; kind: "loading" }
  | { key: string; kind: "error"; message: string }
  | { key: string; kind: "ready"; store: AdminStore };

type PendingReassignment = {
  manager: AdminManager;
  payload: AdminStoreProfilePayload;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "The Store could not be saved. Please try again.";
}

export function AdminStoreFormExperience({
  mode,
  storeId,
}: {
  mode: "create" | "edit";
  storeId?: string;
}) {
  const router = useRouter();
  const validId = mode === "create" || isValidAdminStoreId(storeId ?? "");
  const [storeRetry, setStoreRetry] = useState(0);
  const [managerRetry, setManagerRetry] = useState(0);
  const requestKey = `${storeId ?? ""}:${storeRetry}`;
  const [storeState, setStoreState] = useState<StoreState>({
    key: "",
    kind: "loading",
  });
  const [formValues, setFormValues] = useState<AdminStoreFormValues>(() =>
    getAdminStoreFormValues()
  );
  const [logoUrls, setLogoUrls] = useState<string[]>([]);
  const [bannerUrls, setBannerUrls] = useState<string[]>([]);
  const [logoUploadPending, setLogoUploadPending] = useState(false);
  const [bannerUploadPending, setBannerUploadPending] = useState(false);
  const [managerState, setManagerState] = useState<ManagerState>({
    kind: "loading",
  });
  const [errors, setErrors] = useState<AdminStoreFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingReassignment, setPendingReassignment] =
    useState<PendingReassignment | null>(null);
  const [reassignmentError, setReassignmentError] = useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const uploadsPending = logoUploadPending || bannerUploadPending;
  const submitLock = useRef(false);

  useEffect(() => {
    if (mode === "create" || !validId || !storeId) return;
    const controller = new AbortController();

    void adminApi
      .getStoreById(storeId, controller.signal)
      .then(({ store }) => {
        if (!controller.signal.aborted) {
          setStoreState({ key: requestKey, kind: "ready", store });
          setFormValues(getAdminStoreFormValues(store));
          setLogoUrls(store.logo ? [store.logo] : []);
          setBannerUrls(store.banner ? [store.banner] : []);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setStoreState({
            key: requestKey,
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [mode, requestKey, storeId, validId]);

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .getEligibleManagers(controller.signal)
      .then((managers) => {
        if (!controller.signal.aborted) {
          setManagerState({
            kind: "ready",
            managers: filterEligibleStoreManagers(managers),
          });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setManagerState({
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [managerRetry]);

  const storeVisible =
    storeState.key === requestKey
      ? storeState
      : { key: requestKey, kind: "loading" as const };
  const store =
    mode === "edit" && storeVisible.kind === "ready"
      ? storeVisible.store
      : null;
  const eligibleManagers =
    managerState.kind === "ready"
      ? managerState.managers.filter(
          (manager) => manager.id !== store?.managerId
        )
      : [];

  function updateField<K extends keyof AdminStoreFormValues>(
    field: K,
    value: AdminStoreFormValues[K]
  ) {
    setFormValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  }

  function applyManagerError() {
    setErrors((current) => ({
      ...current,
      managerId: "Choose an active, unassigned Store Manager.",
    }));
  }

  function retryManagers() {
    setManagerState({ kind: "loading" });
    setManagerRetry((value) => value + 1);
  }

  async function saveCreatedStore(payload: CreateAdminStorePayload) {
    const { store: createdStore } = await adminApi.createStore(payload);
    toast.success(`${createdStore.name} was created and assigned.`);
    router.replace(
      `/dashboard/admin/stores/${encodeURIComponent(createdStore.id)}`
    );
    router.refresh();
  }

  async function saveUpdatedStore(
    payload: AdminStoreProfilePayload,
    managerId?: string
  ) {
    if (!store) return;
    await adminApi.updateStore(store.id, {
      ...payload,
      ...(managerId ? { managerId } : {}),
    });
    toast.success(
      managerId
        ? "Store details and manager assignment were updated."
        : "Store details were updated."
    );
    router.replace(`/dashboard/admin/stores/${encodeURIComponent(store.id)}`);
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;
    if (uploadsPending) {
      setServerError("Please wait for image uploads to complete before saving.");
      return;
    }

    const effectiveFormValues: AdminStoreFormValues = {
      ...formValues,
      logo: logoUrls[0] ?? "",
      banner: bannerUrls[0] ?? "",
    };
    const validation = validateAdminStoreForm(effectiveFormValues, {
      requireManager: mode === "create",
    });
    setErrors(validation.errors);
    setServerError(null);
    if (!validation.payload) return;

    if (mode === "create") {
      const manager = eligibleManagers.find(
        (candidate) => candidate.id === validation.payload?.managerId
      );
      if (
        !manager ||
        !manager.isActive ||
        manager.assignedStoreId !== null
      ) {
        applyManagerError();
        return;
      }

      submitLock.current = true;
      setIsSubmitting(true);
      try {
        await saveCreatedStore(
          toCreateAdminStorePayload(validation.payload, manager.id)
        );
      } catch (error) {
        setServerError(getErrorMessage(error));
      } finally {
        submitLock.current = false;
        setIsSubmitting(false);
      }
      return;
    }

    const { managerId, ...profilePayload } = validation.payload;
    if (managerId) {
      const manager = eligibleManagers.find(
        (candidate) => candidate.id === managerId
      );
      if (
        !manager ||
        !manager.isActive ||
        manager.assignedStoreId !== null
      ) {
        applyManagerError();
        return;
      }
      setReassignmentError(null);
      setPendingReassignment({ manager, payload: profilePayload });
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    try {
      await saveUpdatedStore(profilePayload);
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  async function confirmReassignment() {
    const pending = pendingReassignment;
    if (!pending || submitLock.current) return;

    submitLock.current = true;
    setIsSubmitting(true);
    setReassignmentError(null);
    try {
      await saveUpdatedStore(pending.payload, pending.manager.id);
      setPendingReassignment(null);
    } catch (error) {
      setReassignmentError(getErrorMessage(error));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  function returnToManagerSelection() {
    setPendingReassignment(null);
    setReassignmentError(null);
    setFormValues((current) => ({ ...current, managerId: "" }));
    retryManagers();
  }

  if (!validId) {
    return (
      <FormPageShell mode={mode}>
        <LoadError message="This Store link is invalid." />
      </FormPageShell>
    );
  }

  if (mode === "edit" && storeVisible.kind === "loading") {
    return (
      <FormPageShell mode={mode}>
        <p role="status" className="flex items-center gap-2 text-sm text-[#718071]">
          <LoaderCircle
            aria-hidden="true"
            className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
          />
          Loading Store details
        </p>
      </FormPageShell>
    );
  }

  if (mode === "edit" && storeVisible.kind === "error") {
    return (
      <FormPageShell mode={mode}>
        <div
          role="alert"
          className="border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32]"
        >
          <p className="font-semibold">Store details could not be loaded.</p>
          <p className="mt-1">{storeVisible.message}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setStoreRetry((value) => value + 1)}
            className="mt-3 gap-2 border-[#d7b7ae] bg-transparent"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Try again
          </Button>
        </div>
      </FormPageShell>
    );
  }

  const managerError = errors.managerId;

  return (
    <FormPageShell mode={mode}>
      <form onSubmit={handleSubmit} noValidate className="space-y-8">
        {serverError ? (
          <p
            role="alert"
            className="flex items-start gap-2 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-4 py-3 text-sm text-[#843e32]"
          >
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>{serverError}</span>
          </p>
        ) : null}

        <section aria-labelledby="store-profile-form-heading">
          <h2
            id="store-profile-form-heading"
            className="mb-5 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
          >
            Store profile
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              id="admin-store-name"
              label="Store name"
              error={errors.name}
              className="sm:col-span-2"
            >
              <Input
                id="admin-store-name"
                required
                maxLength={100}
                value={formValues.name}
                onChange={(event) => updateField("name", event.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "admin-store-name-error" : undefined}
                className="h-10 border-[#d9dfd4] bg-white"
              />
            </Field>

            <Field
              id="admin-store-slug"
              label="Slug"
              hint={
                mode === "create"
                  ? "Optional. Leave blank to let the backend create one from the name."
                  : "Leave unchanged to keep the current slug. Use lowercase letters, numbers, and single hyphens."
              }
              error={errors.slug}
            >
              <Input
                id="admin-store-slug"
                maxLength={120}
                value={formValues.slug}
                onChange={(event) => updateField("slug", event.target.value)}
                aria-invalid={Boolean(errors.slug)}
                aria-describedby={errors.slug ? "admin-store-slug-error" : undefined}
                className="h-10 border-[#d9dfd4] bg-white"
              />
            </Field>

            <Field id="admin-store-email" label="Email" error={errors.email}>
              <Input
                id="admin-store-email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={formValues.email}
                onChange={(event) => updateField("email", event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "admin-store-email-error" : undefined}
                className="h-10 border-[#d9dfd4] bg-white"
              />
            </Field>

            <Field id="admin-store-phone" label="Phone" error={errors.phone}>
              <Input
                id="admin-store-phone"
                type="tel"
                autoComplete="tel"
                required
                value={formValues.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "admin-store-phone-error" : undefined}
                className="h-10 border-[#d9dfd4] bg-white"
              />
            </Field>

            <Field
              id="admin-store-address"
              label="Address"
              error={errors.address}
              className="sm:col-span-2"
            >
              <Input
                id="admin-store-address"
                required
                maxLength={300}
                value={formValues.address}
                onChange={(event) => updateField("address", event.target.value)}
                aria-invalid={Boolean(errors.address)}
                aria-describedby={errors.address ? "admin-store-address-error" : undefined}
                className="h-10 border-[#d9dfd4] bg-white"
              />
            </Field>

            <Field
              id="admin-store-description"
              label="Description"
              error={errors.description}
              className="sm:col-span-2"
            >
              <textarea
                id="admin-store-description"
                required
                rows={5}
                maxLength={2000}
                value={formValues.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description
                    ? "admin-store-description-error"
                    : undefined
                }
                className="min-h-32 w-full rounded-lg border border-[#d9dfd4] bg-white px-3 py-2 text-sm leading-6 text-[#304b39] outline-none focus-visible:border-[#47724f] focus-visible:ring-3 focus-visible:ring-[#47724f]/30 aria-invalid:border-[#a64d3d]"
              />
            </Field>

            <Field
              id="admin-store-logo"
              label="Logo"
              hint="Optional. Upload an image (2 MB, JPEG/PNG/WebP)."
              error={errors.logo}
            >
              <ImageUploader
                id="admin-store-logo"
                label="Logo"
                hint="Optional. Upload an image (2 MB, JPEG/PNG/WebP)."
                value={logoUrls}
                onChange={setLogoUrls}
                onStatusChange={(status) =>
                  setLogoUploadPending(isImageUploadBlocked(status))
                }
                maxFiles={1}
                acceptMultiple={false}
                disabled={isSubmitting}
                error={errors.logo}
              />
            </Field>

            <Field
              id="admin-store-banner"
              label="Banner"
              hint="Optional. Upload an image (2 MB, JPEG/PNG/WebP)."
              error={errors.banner}
            >
              <ImageUploader
                id="admin-store-banner"
                label="Banner"
                hint="Optional. Upload an image (2 MB, JPEG/PNG/WebP)."
                value={bannerUrls}
                onChange={setBannerUrls}
                onStatusChange={(status) =>
                  setBannerUploadPending(isImageUploadBlocked(status))
                }
                maxFiles={1}
                acceptMultiple={false}
                disabled={isSubmitting}
                error={errors.banner}
              />
            </Field>
          </div>
        </section>

        <section aria-labelledby="store-manager-form-heading">
          <h2
            id="store-manager-form-heading"
            className="mb-5 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
          >
            Manager assignment
          </h2>
          {store ? <CurrentManager store={store} /> : null}
          <Field
            id="admin-store-manager"
            label={mode === "create" ? "Assign a Store Manager" : "Replacement manager"}
            hint={
              mode === "create"
                ? "Only active managers without another Store assignment are available."
                : "Leave this unchanged to retain the current manager. A replacement must be active and unassigned."
            }
            error={managerError}
          >
            <select
              id="admin-store-manager"
              required={mode === "create"}
              disabled={managerState.kind !== "ready"}
              value={formValues.managerId}
              onChange={(event) => updateField("managerId", event.target.value)}
              aria-invalid={Boolean(managerError)}
              aria-describedby={
                managerError ? "admin-store-manager-error" : undefined
              }
              className="h-11 w-full rounded-lg border border-[#d9dfd4] bg-white px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">
                {mode === "create"
                  ? managerState.kind === "loading"
                    ? "Loading eligible managers"
                    : "Choose an active, unassigned manager"
                  : "Keep current assignment"}
              </option>
              {managerState.kind === "ready"
                ? eligibleManagers.map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.name} ({manager.email})
                    </option>
                  ))
                : null}
            </select>
          </Field>
          {managerState.kind === "loading" ? (
            <p role="status" className="mt-3 flex items-center gap-2 text-sm text-[#718071]">
              <LoaderCircle
                aria-hidden="true"
                className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
              />
              Checking every active manager page
            </p>
          ) : managerState.kind === "error" ? (
            <div role="alert" className="mt-3 space-y-2 text-sm text-[#843e32]">
              <p>Manager options could not be loaded. {managerState.message}</p>
              <Button
                type="button"
                variant="link"
                onClick={retryManagers}
                className="h-auto p-0 text-[#843e32]"
              >
                Retry manager list
              </Button>
            </div>
          ) : mode === "create" && eligibleManagers.length === 0 ? (
            <p className="mt-3 border-l-2 border-[#b18c53] bg-[#f7f0e3] px-4 py-3 text-sm leading-5 text-[#785b31]">
              No active, unassigned managers are available.{" "}
              <Link
                href="/dashboard/admin/managers"
                className="font-semibold underline underline-offset-4"
              >
                Review Store Managers
              </Link>{" "}
              before creating this Store.
            </p>
          ) : null}
        </section>

        <div className="flex flex-col-reverse gap-2 border-t border-[#d9dfd4] pt-5 sm:flex-row sm:justify-between">
          <Link
            href={
              mode === "edit" && store
                ? `/dashboard/admin/stores/${encodeURIComponent(store.id)}`
                : "/dashboard/admin/stores"
            }
            className="inline-flex min-h-10 items-center justify-center border border-[#cbd4c8] bg-[#faf9f4] px-4 text-sm font-medium text-[#526657] hover:bg-[#f0f1e9]"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={
              isSubmitting ||
              (mode === "create" &&
                (managerState.kind !== "ready" ||
                  eligibleManagers.length === 0))
            }
            className="gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                />
                Saving Store
              </>
            ) : mode === "create" ? (
              "Create Store"
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </form>

      <Dialog
        open={pendingReassignment !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setPendingReassignment(null);
            setReassignmentError(null);
          }
        }}
      >
        <DialogContent className="border border-[#d9dfd4] bg-[#faf9f4] p-5 text-[#243c2e] sm:max-w-lg sm:p-7">
          <DialogHeader>
            <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
              Manager assignment
            </p>
            <DialogTitle className="font-serif text-2xl text-[#1e3e2d]">
              Confirm Store reassignment
            </DialogTitle>
            <DialogDescription className="text-[#68766a]">
              {pendingReassignment
                ? `Assign ${pendingReassignment.manager.name} to this Store. The current manager will be released only after the backend confirms the reassignment.`
                : "Confirm the new Store Manager assignment."}
            </DialogDescription>
          </DialogHeader>
          {reassignmentError ? (
            <p
              role="alert"
              className="flex items-start gap-2 border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-3 py-3 text-sm text-[#843e32]"
            >
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>{reassignmentError}</span>
            </p>
          ) : null}
          <DialogFooter className="flex-col-reverse border-t border-[#e2e6dd] pt-4 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => {
                setPendingReassignment(null);
                setReassignmentError(null);
              }}
              className="border-[#cbd4c8] bg-[#faf9f4] text-[#526657]"
            >
              Keep current assignment
            </Button>
            {reassignmentError ? (
              <Button
                type="button"
                onClick={returnToManagerSelection}
                className="bg-[#244b36] text-white hover:bg-[#173c2a]"
              >
                Choose another manager
              </Button>
            ) : (
              <Button
                type="button"
                disabled={isSubmitting || pendingReassignment === null}
                onClick={() => void confirmReassignment()}
                className="gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                    />
                    Reassigning
                  </>
                ) : (
                  "Confirm reassignment"
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FormPageShell>
  );
}

function FormPageShell({
  mode,
  children,
}: {
  mode: "create" | "edit";
  children: ReactNode;
}) {
  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-11">
        <Link
          href="/dashboard/admin/stores"
          className="mb-6 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-[#315b42] transition-colors hover:text-[#173c2a] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Stores
        </Link>
        <header className="mb-8 border-b border-[#d9dfd4] pb-7">
          <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
            GreenBasket / marketplace / Store
          </p>
          <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
            {mode === "create" ? "Create a Store" : "Edit Store"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            {mode === "create"
              ? "Add the Store’s public details and assign an active manager who has no other Store."
              : "Update Store details without changing its manager unless you select and confirm a replacement."}
          </p>
        </header>
        {children}
      </div>
    </main>
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32]"
    >
      {message}
    </div>
  );
}

function CurrentManager({ store }: { store: AdminStore }) {
  return (
    <div className="mb-5 border-l-2 border-[#7d9278] bg-[#eef2e9] px-4 py-3 text-sm leading-5 text-[#456044]">
      <p className="font-semibold text-[#354a3a]">Current assignment</p>
      {store.manager ? (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span>{store.manager.name}</span>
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
      ) : (
        <p className="mt-1">
          {store.managerId
            ? "Manager details are unavailable. The existing assignment will be retained."
            : "The manager record is unavailable. Choose an eligible replacement before activation."}
        </p>
      )}
      <p className="mt-1">
        Leave the replacement field unchanged to keep this assignment.
      </p>
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  const errorId = `${id}-error`;
  return (
    <div className={`space-y-2 ${className}`}>
      <Label htmlFor={id} className="text-[#344938]">
        {label}
      </Label>
      {children}
      {hint && !error ? (
        <p className="text-xs leading-5 text-[#788377]">{hint}</p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs text-[#98493d]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

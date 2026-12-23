"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { LoaderCircle, RefreshCw, Save, Store as StoreIcon } from "lucide-react";
import { toast } from "sonner";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { isImageUploadBlocked } from "@/lib/image-upload-controller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { storeApi } from "@/lib/api";
import type { Store } from "@/lib/store-types";
import {
  storeProfileValuesFromStore,
  validateStoreProfile,
  type StoreProfileFormErrors,
  type StoreProfileFormValues,
} from "@/lib/store-manager-utils";

type PageState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; store: Store };

export function StoreManagerProfileExperience() {
  const [page, setPage] = useState<PageState>({ status: "loading" });
  const [values, setValues] = useState<StoreProfileFormValues | null>(null);
  const [errors, setErrors] = useState<StoreProfileFormErrors>({});
  const [retry, setRetry] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [imageEditorKey, setImageEditorKey] = useState(0);
  const [pendingImages, setPendingImages] = useState({ logo: false, banner: false });
  const submitLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void storeApi
      .getMyStore(controller.signal)
      .then(({ store }) => {
        if (!controller.signal.aborted) {
          setPage({ status: "ready", store });
          setValues(storeProfileValuesFromStore(store));
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setPage({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Assigned store information is unavailable.",
        });
      });
    return () => controller.abort();
  }, [retry]);

  function updateField(field: keyof StoreProfileFormValues, value: string) {
    setValues((current) => (current ? { ...current, [field]: value } : current));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function updateImage(field: "logo" | "banner", urls: string[]) {
    const value = urls[0] ?? "";
    setValues((current) =>
      current && current[field] !== value ? { ...current, [field]: value } : current
    );
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current
    );
  }

  function updateImagePending(field: "logo" | "banner", isPending: boolean) {
    setPendingImages((current) =>
      current[field] === isPending ? current : { ...current, [field]: isPending }
    );
  }

  function cancelChanges() {
    if (page.status !== "ready") return;
    setValues(storeProfileValuesFromStore(page.store));
    setImageEditorKey((current) => current + 1);
    setPendingImages({ logo: false, banner: false });
    setErrors({});
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || !values) return;
    if (pendingImages.logo || pendingImages.banner) {
      toast.error("Finish or remove pending image uploads before saving.");
      return;
    }

    const validation = validateStoreProfile(values);
    setErrors(validation.errors);
    if (!validation.payload) return;

    setIsSaving(true);
    submitLock.current = true;
    try {
      const { store } = await storeApi.updateMyStore(validation.payload);
      setPage({ status: "ready", store });
      setValues(storeProfileValuesFromStore(store));
      setImageEditorKey((current) => current + 1);
      setPendingImages({ logo: false, banner: false });
      setErrors({});
      toast.success("Store profile saved.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Your store profile could not be saved. Try again."
      );
    } finally {
      submitLock.current = false;
      setIsSaving(false);
    }
  }

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 border-b border-[#d9dfd4] pb-7">
          <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
            Store manager / settings
          </p>
          <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
            Store profile
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            Keep your store details and imagery current for shoppers.
          </p>
        </header>

        {page.status === "loading" ? (
          <div role="status" className="flex min-h-48 items-center justify-center gap-3 text-sm text-[#67766a]">
            <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
            Loading your store profile…
          </div>
        ) : page.status === "error" ? (
          <div role="alert" className="max-w-2xl border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32]">
            <p className="font-semibold">Store profile could not be loaded.</p>
            <p className="mt-1">{page.message}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPage({ status: "loading" });
                setRetry((current) => current + 1);
              }}
              className="mt-4 border-[#d7b7ae] bg-transparent"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Try again
            </Button>
          </div>
        ) : values ? (
          <form onSubmit={saveProfile} noValidate className="space-y-8">
            <section className="border-y border-[#d9dfd4] bg-white/45 px-4 py-5 sm:px-6 sm:py-7" aria-labelledby="profile-details-heading">
              <div className="mb-6 flex items-start gap-3">
                <StoreIcon className="mt-1 size-5 text-[#47724f]" aria-hidden="true" />
                <div>
                  <h2 id="profile-details-heading" className="font-serif text-2xl text-[#244b36]">
                    Public store details
                  </h2>
                  <p className="mt-1 text-sm text-[#718071]">
                    These details help customers recognize and contact your store.
                  </p>
                </div>
              </div>

              <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                <Field id="store-name" label="Store name" error={errors.name}>
                  <Input id="store-name" required maxLength={100} value={values.name} disabled={isSaving} onChange={(event) => updateField("name", event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "store-name-error" : undefined} />
                </Field>
                <Field id="store-email" label="Store email" error={errors.email}>
                  <Input id="store-email" type="email" required maxLength={254} autoComplete="email" value={values.email} disabled={isSaving} onChange={(event) => updateField("email", event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "store-email-error" : undefined} />
                </Field>
                <Field id="store-phone" label="Store phone" error={errors.phone}>
                  <Input id="store-phone" type="tel" required autoComplete="tel" value={values.phone} disabled={isSaving} onChange={(event) => updateField("phone", event.target.value)} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "store-phone-error" : undefined} />
                </Field>
                <Field id="store-address" label="Address" error={errors.address}>
                  <Input id="store-address" required maxLength={300} autoComplete="street-address" value={values.address} disabled={isSaving} onChange={(event) => updateField("address", event.target.value)} aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? "store-address-error" : undefined} />
                </Field>
                <Field id="store-description" label="Description" error={errors.description} className="sm:col-span-2">
                  <textarea id="store-description" required rows={5} maxLength={2000} value={values.description} disabled={isSaving} onChange={(event) => updateField("description", event.target.value)} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "store-description-error" : undefined} className="min-h-32 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive disabled:opacity-50" />
                </Field>
                <Field id="store-logo-input" label="Logo image" hint="Upload one JPEG, PNG, or WebP image, up to 2 MB.">
                  <ImageUploader key={`logo-${imageEditorKey}`} id="store-logo" label="Store logo image" hint="One image, up to 2 MB." value={values.logo ? [values.logo] : []} onChange={(urls) => updateImage("logo", urls)} onStatusChange={(status) => updateImagePending("logo", isImageUploadBlocked(status))} maxFiles={1} acceptMultiple={false} disabled={isSaving} error={errors.logo} />
                </Field>
                <Field id="store-banner-input" label="Banner image" hint="Upload one JPEG, PNG, or WebP image, up to 2 MB.">
                  <ImageUploader key={`banner-${imageEditorKey}`} id="store-banner" label="Store banner image" hint="One image, up to 2 MB." value={values.banner ? [values.banner] : []} onChange={(urls) => updateImage("banner", urls)} onStatusChange={(status) => updateImagePending("banner", isImageUploadBlocked(status))} maxFiles={1} acceptMultiple={false} disabled={isSaving} error={errors.banner} />
                </Field>
              </div>

              <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#d9dfd4] pt-5 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" disabled={isSaving} onClick={cancelChanges} className="border-[#cbd4c8] bg-transparent">
                  Cancel changes
                </Button>
                <Button type="submit" disabled={isSaving} aria-busy={isSaving} className="bg-[#244b36] px-5 text-white hover:bg-[#173c2a]">
                  {isSaving ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                  {isSaving ? "Saving…" : "Save profile"}
                </Button>
              </div>
            </section>
          </form>
        ) : null}
      </div>
    </main>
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
  return (
    <div className={`min-w-0 space-y-2 ${className}`}>
      <Label htmlFor={id} className="text-[#304b39]">{label}</Label>
      {children}
      {hint ? <p className="text-xs text-[#718071]">{hint}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="text-xs text-[#a64d3d]">{error}</p> : null}
    </div>
  );
}

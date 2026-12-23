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
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { isImageUploadBlocked } from "@/lib/image-upload-controller";
import { ProductImage } from "@/components/storefront/ProductImage";
import { adminApi } from "@/lib/api";
import {
  buildCreateAdminProductPayload,
  buildUpdateAdminProductPayload,
  getAdminProductFormValues,
  getAdminProductStoreOptions,
  isValidAdminProductId,
  validateAdminProductForm,
} from "@/lib/admin-product-utils";
import type {
  AdminProductFormErrors,
  AdminProductFormValues,
} from "@/lib/admin-product-utils";
import type {
  AdminProduct,
  AdminStore,
} from "@/lib/admin-types";

type ProductState =
  | { key: string; kind: "loading" }
  | {
      key: string;
      kind: "error";
      message: string;
      notFound: boolean;
    }
  | { key: string; kind: "ready"; product: AdminProduct };

type StoreState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; stores: AdminStore[] };

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "The Product could not be saved. Please try again.";
}

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as { status?: unknown }).status === 404
  );
}

export function AdminProductFormExperience({
  mode,
  productId,
}: {
  mode: "create" | "edit";
  productId?: string;
}) {
  const router = useRouter();
  const validId = mode === "create" || isValidAdminProductId(productId ?? "");
  const [productRetry, setProductRetry] = useState(0);
  const [storeRetry, setStoreRetry] = useState(0);
  const requestKey = `${productId ?? ""}:${productRetry}`;
  const [productState, setProductState] = useState<ProductState>({
    key: "",
    kind: "loading",
  });
  const [storeState, setStoreState] = useState<StoreState>({
    kind: "loading",
  });
  const [formValues, setFormValues] = useState<AdminProductFormValues>(() =>
    getAdminProductFormValues()
  );
  const [errors, setErrors] = useState<AdminProductFormErrors>({});
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadsPending, setUploadsPending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    if (mode === "create" || !validId || !productId) return;
    const controller = new AbortController();

    void adminApi
      .getProductById(productId, controller.signal)
      .then(({ product }) => {
        if (!controller.signal.aborted) {
          setProductState({ key: requestKey, kind: "ready", product });
          setFormValues(getAdminProductFormValues(product));
          setImageUrls(product.images);
          setErrors({});
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setProductState({
            key: requestKey,
            kind: "error",
            message: getErrorMessage(error),
            notFound: isNotFoundError(error),
          });
        }
      });

    return () => controller.abort();
  }, [mode, productId, requestKey, validId]);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();
    void adminApi
      .getStoresAcrossPages(controller.signal)
      .then((stores) => {
        if (!controller.signal.aborted) {
          setStoreState({ kind: "ready", stores });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setStoreState({
            kind: "error",
            message: getErrorMessage(error),
          });
        }
      });

    return () => controller.abort();
  }, [storeRetry, validId]);

  const productVisible =
    mode === "edit"
      ? productState.key === requestKey
        ? productState
        : { key: requestKey, kind: "loading" as const }
      : null;
  const product =
    mode === "edit" && productVisible?.kind === "ready"
      ? productVisible.product
      : null;
  const stores = storeState.kind === "ready" ? storeState.stores : [];
  const activeStores = stores.filter((store) => store.isActive);
  const activeStoreIds = activeStores.map((store) => store.id);
  const storeOptions = getAdminProductStoreOptions(stores, {
    mode,
    currentStoreId: product?.storeId ?? null,
  });
  const selectedStore = storeOptions.find(
    (store) => store.id === formValues.storeId
  );
  const storeSelectionChanged =
    mode === "edit" && product
      ? formValues.storeId !== (product.storeId ?? "")
      : false;
  const previewImages = imageUrls.slice(0, 4);
  const cannotSubmitForStore =
    mode === "create"
      ? storeState.kind !== "ready" || activeStores.length === 0
      : !product?.storeId && activeStores.length === 0;

  function updateField<K extends keyof AdminProductFormValues>(
    field: K,
    value: AdminProductFormValues[K]
  ) {
    setFormValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;
    if (uploadsPending) {
      const message = "Upload or remove every selected image before saving.";
      setServerError(message);
      toast.error(message);
      return;
    }

    const validation = validateAdminProductForm(formValues, {
      mode,
      activeStoreIds,
      currentStoreId: mode === "edit" ? product?.storeId ?? null : null,
    });
    setErrors(validation.errors);
    setServerError(null);
    setNotice(null);
    if (!validation.values) return;
    if (imageUrls.length > 0) validation.values.images = imageUrls;

    if (mode === "create") {
      const selected = activeStores.find(
        (store) => store.id === validation.values?.storeId
      );
      if (!selected) {
        setErrors((current) => ({
          ...current,
          storeId: "Choose an active Store.",
        }));
        return;
      }

      submitLock.current = true;
      setIsSubmitting(true);
      try {
        const payload = buildCreateAdminProductPayload(validation.values);
        const { product: created } = await adminApi.createProduct(payload);
        toast.success(`${created.name} was created.`);
        router.replace(
          `/dashboard/admin/products/${encodeURIComponent(created.id)}`
        );
        router.refresh();
      } catch (error) {
        setServerError(getErrorMessage(error));
      } finally {
        submitLock.current = false;
        setIsSubmitting(false);
      }
      return;
    }

    if (!product) return;
    const payload = buildUpdateAdminProductPayload(product, validation.values);
    if (Object.keys(payload).length === 0) {
      setNotice("No changes to save.");
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    try {
      const reassigned = payload.storeId !== undefined;
      await adminApi.updateProduct(product.id, payload);
      toast.success(
        reassigned
          ? `${product.name} was updated and reassigned.`
          : `${product.name} was updated.`
      );
      router.replace(
        `/dashboard/admin/products/${encodeURIComponent(product.id)}`
      );
      router.refresh();
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  if (!validId) {
    return (
      <FormPageShell mode={mode}>
        <ErrorPanel
          title="Invalid Product link"
          message="This Product link is invalid."
        />
      </FormPageShell>
    );
  }

  if (mode === "edit" && productVisible?.kind === "loading") {
    return (
      <FormPageShell mode={mode}>
        <LoadingPanel message="Loading Product details" />
      </FormPageShell>
    );
  }

  if (mode === "edit" && productVisible?.kind === "error") {
    return (
      <FormPageShell mode={mode}>
        <ErrorPanel
          title={
            productVisible.notFound
              ? "Product not found"
              : "Product details could not be loaded"
          }
          message={productVisible.message}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => setProductRetry((value) => value + 1)}
              className="gap-2 border-[#d7b7ae] bg-transparent"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try again
            </Button>
          }
        />
      </FormPageShell>
    );
  }

  if (storeState.kind === "loading") {
    return (
      <FormPageShell mode={mode}>
        <LoadingPanel message="Loading Stores for Product assignment" />
      </FormPageShell>
    );
  }

  if (storeState.kind === "error") {
    return (
      <FormPageShell mode={mode}>
        <ErrorPanel
          title="Stores could not be loaded"
          message={storeState.message}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setStoreState({ kind: "loading" });
                setStoreRetry((value) => value + 1);
              }}
              className="gap-2 border-[#d7b7ae] bg-transparent"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try again
            </Button>
          }
        />
      </FormPageShell>
    );
  }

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
        {notice ? (
          <p
            role="status"
            className="border-l-2 border-[#7d9278] bg-[#eef2e9] px-4 py-3 text-sm text-[#456044]"
          >
            {notice}
          </p>
        ) : null}
        {mode === "create" && activeStores.length === 0 ? (
          <p className="border-l-2 border-[#b18c53] bg-[#f7f0e3] px-4 py-3 text-sm leading-5 text-[#785b31]">
            No active Stores are available. Create or activate a Store before
            adding a Product.{" "}
            <Link
              href="/dashboard/admin/stores"
              className="font-semibold underline underline-offset-4"
            >
              Review Stores
            </Link>
            .
          </p>
        ) : null}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="space-y-8">
            <section aria-labelledby="admin-product-identity-heading">
              <h2
                id="admin-product-identity-heading"
                className="mb-5 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
              >
                Product identity
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  id="admin-product-name"
                  label="Product name"
                  error={errors.name}
                  className="sm:col-span-2"
                >
                  <Input
                    id="admin-product-name"
                    required
                    maxLength={150}
                    value={formValues.name}
                    onChange={(event) =>
                      updateField("name", event.target.value)
                    }
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={
                      errors.name ? "admin-product-name-error" : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>

                <Field
                  id="admin-product-slug"
                  label="Slug"
                  hint={
                    mode === "create"
                      ? "Optional. Leave blank to let the backend generate one from the name."
                      : "Leave unchanged to keep the current slug. Clear it to regenerate from the name."
                  }
                  error={errors.slug}
                >
                  <Input
                    id="admin-product-slug"
                    maxLength={180}
                    value={formValues.slug}
                    onChange={(event) =>
                      updateField("slug", event.target.value)
                    }
                    aria-invalid={Boolean(errors.slug)}
                    aria-describedby={
                      errors.slug ? "admin-product-slug-error" : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>

                <Field
                  id="admin-product-category"
                  label="Category"
                  hint="Lowercase category name, 2–60 characters."
                  error={errors.category}
                >
                  <Input
                    id="admin-product-category"
                    required
                    maxLength={60}
                    placeholder="e.g. fresh produce"
                    value={formValues.category}
                    onChange={(event) =>
                      updateField("category", event.target.value)
                    }
                    aria-invalid={Boolean(errors.category)}
                    aria-describedby={
                      errors.category
                        ? "admin-product-category-error"
                        : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>

                <Field
                  id="admin-product-brand"
                  label="Brand"
                  hint="Optional, up to 100 characters."
                  error={errors.brand}
                >
                  <Input
                    id="admin-product-brand"
                    maxLength={100}
                    value={formValues.brand}
                    onChange={(event) =>
                      updateField("brand", event.target.value)
                    }
                    aria-invalid={Boolean(errors.brand)}
                    aria-describedby={
                      errors.brand ? "admin-product-brand-error" : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>

                <Field
                  id="admin-product-description"
                  label="Description"
                  error={errors.description}
                  className="sm:col-span-2"
                >
                  <textarea
                    id="admin-product-description"
                    required
                    rows={6}
                    maxLength={2000}
                    value={formValues.description}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={
                      errors.description
                        ? "admin-product-description-error"
                        : undefined
                    }
                    className="min-h-36 w-full rounded-lg border border-[#d9dfd4] bg-white px-3 py-2 text-sm leading-6 text-[#304b39] outline-none focus-visible:border-[#47724f] focus-visible:ring-3 focus-visible:ring-[#47724f]/30 aria-invalid:border-[#a64d3d]"
                  />
                </Field>
              </div>
            </section>

            <section aria-labelledby="admin-product-pricing-form-heading">
              <h2
                id="admin-product-pricing-form-heading"
                className="mb-5 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
              >
                Pricing &amp; inventory
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  id="admin-product-price"
                  label="Regular price"
                  error={errors.price}
                >
                  <Input
                    id="admin-product-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={formValues.price}
                    onChange={(event) =>
                      updateField("price", event.target.value)
                    }
                    aria-invalid={Boolean(errors.price)}
                    aria-describedby={
                      errors.price ? "admin-product-price-error" : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>

                <Field
                  id="admin-product-discount-price"
                  label="Discount price"
                  hint="Optional. Leave blank to clear or omit a discount."
                  error={errors.discountPrice}
                >
                  <Input
                    id="admin-product-discount-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={formValues.discountPrice}
                    onChange={(event) =>
                      updateField("discountPrice", event.target.value)
                    }
                    aria-invalid={Boolean(errors.discountPrice)}
                    aria-describedby={
                      errors.discountPrice
                        ? "admin-product-discount-price-error"
                        : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>

                <Field
                  id="admin-product-stock"
                  label="Stock"
                  hint="Whole number, zero or more."
                  error={errors.stock}
                >
                  <Input
                    id="admin-product-stock"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={formValues.stock}
                    onChange={(event) =>
                      updateField("stock", event.target.value)
                    }
                    aria-invalid={Boolean(errors.stock)}
                    aria-describedby={
                      errors.stock ? "admin-product-stock-error" : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>

                <Field
                  id="admin-product-unit"
                  label="Unit"
                  hint="1–30 characters, e.g. 1 kg, 500 ml, or bunch."
                  error={errors.unit}
                >
                  <Input
                    id="admin-product-unit"
                    required
                    maxLength={30}
                    placeholder="e.g. 1 kg"
                    value={formValues.unit}
                    onChange={(event) =>
                      updateField("unit", event.target.value)
                    }
                    aria-invalid={Boolean(errors.unit)}
                    aria-describedby={
                      errors.unit ? "admin-product-unit-error" : undefined
                    }
                    className="h-10 border-[#d9dfd4] bg-white"
                  />
                </Field>
              </div>
            </section>

            <section aria-labelledby="admin-product-store-form-heading">
              <h2
                id="admin-product-store-form-heading"
                className="mb-5 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
              >
                Store &amp; placement
              </h2>

              {mode === "edit" && product ? (
                <div className="mb-5 border-l-2 border-[#7d9278] bg-[#eef2e9] px-4 py-3 text-sm leading-5 text-[#456044]">
                  <p className="font-semibold text-[#354a3a]">
                    Current Store association
                  </p>
                  {product.store ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span>{product.store.name}</span>
                      <Badge
                        className={
                          product.store.isActive
                            ? "border-[#cbd9c8] bg-[#eaf1e8] text-[#315c3d]"
                            : "border-[#e7d8bd] bg-[#f7f0e3] text-[#785b31]"
                        }
                      >
                        {product.store.isActive ? "Store active" : "Store inactive"}
                      </Badge>
                    </div>
                  ) : (
                    <p className="mt-1">
                      {product.storeId
                        ? "Store summary unavailable. The current storeId will be preserved unless you choose an active replacement."
                        : "No Store is currently assigned. Choose an active Store before saving."}
                    </p>
                  )}
                  <p className="mt-1">
                    Leave the Store field unchanged to retain this association,
                    even if the Store is inactive.
                  </p>
                </div>
              ) : null}

              <Field
                id="admin-product-store"
                label="Store"
                hint={
                  mode === "create"
                    ? "Required. Only active Stores are available for new Products."
                    : "Reassignments are limited to active Stores. The current inactive or unavailable Store stays selectable only as the current association."
                }
                error={errors.storeId}
              >
                <select
                  id="admin-product-store"
                  required
                  disabled={isSubmitting}
                  value={formValues.storeId}
                  onChange={(event) =>
                    updateField("storeId", event.target.value)
                  }
                  aria-invalid={Boolean(errors.storeId)}
                  aria-describedby={
                    errors.storeId ? "admin-product-store-error" : undefined
                  }
                  className="h-11 w-full rounded-lg border border-[#d9dfd4] bg-white px-3 text-sm text-[#304b39] outline-none focus-visible:ring-3 focus-visible:ring-[#47724f]/30 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">
                    {mode === "create"
                      ? "Choose an active Store"
                      : product?.storeId
                        ? "Choose an active replacement Store"
                        : "Choose an active Store"}
                  </option>
                  {storeOptions.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                      {store.isCurrent
                        ? store.isActive
                          ? " (current Store)"
                          : " (current Store — inactive or unavailable)"
                        : ""}
                    </option>
                  ))}
                </select>
              </Field>

              {storeSelectionChanged && selectedStore ? (
                <p className="mt-3 border-l-2 border-[#b18c53] bg-[#f7f0e3] px-4 py-3 text-sm leading-5 text-[#785b31]">
                  Saving will reassign this Product to {selectedStore.name}.
                </p>
              ) : null}

              <label className="mt-5 flex items-start gap-3 border-y border-[#d9dfd4] bg-white/50 px-4 py-3">
                <input
                  id="admin-product-featured"
                  type="checkbox"
                  checked={formValues.isFeatured}
                  disabled={isSubmitting}
                  onChange={(event) =>
                    updateField("isFeatured", event.target.checked)
                  }
                  className="mt-1 size-4 accent-[#244b36]"
                />
                <span>
                  <span className="block text-sm font-medium text-[#344938]">
                    Feature this Product
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-[#788377]">
                    Featured Products are prioritized in featured placements.
                    Active status is managed with the status actions on the
                    Product page and is never changed by this form.
                  </span>
                </span>
              </label>
            </section>

            <section aria-labelledby="admin-product-images-form-heading">
              <h2
                id="admin-product-images-form-heading"
                className="mb-5 border-b border-[#d9dfd4] pb-3 font-serif text-2xl text-[#244b36]"
              >
                Product imagery
              </h2>
              <Field
                id="admin-product-images"
                label="Product images"
                hint="Upload JPEG, PNG, or WebP images (2 MB each), up to 10. Existing images remain unless removed."
                error={errors.images}
              >
                <ImageUploader
                  id="admin-product-images"
                  label="Product images"
                  hint="Upload JPEG, PNG, or WebP images (2 MB each), up to 10. Existing images remain unless removed."
                  value={imageUrls}
                  onChange={(urls) => {
                    setImageUrls(urls);
                    updateField("images", urls.join("\n"));
                  }}
                  maxFiles={10}
                  disabled={isSubmitting}
                  error={errors.images}
                  onStatusChange={(status) =>
                    setUploadsPending(isImageUploadBlocked(status))
                  }
                />
              </Field>
            </section>
          </div>

          <aside className="space-y-3 lg:sticky lg:top-28 lg:self-start">
            <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-[#718071] uppercase">
              Image preview
            </p>
            {previewImages.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                {previewImages.map((src, index) => (
                  <div key={`${src}-${index}`} className="relative">
                    <ProductImage
                      src={src}
                      alt={`${formValues.name || "Product"} preview ${index + 1}`}
                      className="aspect-[4/3] w-full border border-[#d9dfd4]"
                    />
                    {index === 0 ? (
                      <span className="absolute bottom-2 left-2 bg-[#faf9f4]/95 px-2 py-1 text-[0.62rem] font-semibold tracking-wide text-[#244b36] uppercase">
                        Cover image
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 border border-dashed border-[#cbd4c8] bg-[#f5f4ed] px-4 text-center text-sm text-[#718071]">
                <X className="size-5" aria-hidden="true" />
                Upload an image to preview it.
              </div>
            )}
            {imageUrls.length > previewImages.length ? (
              <p className="text-xs text-[#718071]">
                Showing the first {previewImages.length} of {imageUrls.length}{" "}
                images.
              </p>
            ) : null}
            <p className="text-xs leading-relaxed text-[#718071]">
              Images are uploaded through GreenBasket&apos;s secure image
              upload endpoint and stored by ImageBB.
            </p>
          </aside>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#d9dfd4] pt-5 sm:flex-row sm:justify-between">
          <Link
            href={
              mode === "edit" && product
                ? `/dashboard/admin/products/${encodeURIComponent(product.id)}`
                : "/dashboard/admin/products"
            }
            className="inline-flex min-h-10 items-center justify-center border border-[#cbd4c8] bg-[#faf9f4] px-4 text-sm font-medium text-[#526657] hover:bg-[#f0f1e9]"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={isSubmitting || cannotSubmitForStore}
            aria-busy={isSubmitting}
            className="gap-2 bg-[#244b36] text-white hover:bg-[#173c2a]"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin motion-reduce:animate-none"
                />
                Saving Product
              </>
            ) : mode === "create" ? (
              "Create Product"
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </form>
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
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-11">
        <Link
          href="/dashboard/admin/products"
          className="mb-6 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-[#315b42] transition-colors hover:text-[#173c2a] motion-reduce:transition-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Products
        </Link>
        <header className="mb-8 border-b border-[#d9dfd4] pb-7">
          <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#748172] uppercase">
            GreenBasket / marketplace / catalogue
          </p>
          <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
            {mode === "create" ? "Create a Product" : "Edit Product"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            {mode === "create"
              ? "Add a Product to an active Store with accurate pricing, stock, and catalogue details."
              : "Update Product details, imagery, featured placement, or assign an active Store. Only changed fields are sent."}
          </p>
        </header>
        {children}
      </div>
    </main>
  );
}

function LoadingPanel({ message }: { message: string }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 border-y border-[#d9dfd4] py-10 text-sm text-[#718071]"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-5 motion-safe:animate-spin motion-reduce:animate-none"
      />
      {message}
    </p>
  );
}

function ErrorPanel({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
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
          <p className="font-semibold">{title}</p>
          <p className="mt-1">{message}</p>
        </div>
      </div>
      {action}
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

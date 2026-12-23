"use client";

import { useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { LoaderCircle, Plus, X } from "lucide-react";
import { ProductImage } from "@/components/storefront/ProductImage";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { isImageUploadBlocked } from "@/lib/image-upload-controller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Product, ProductWritePayload } from "@/lib/product-types";
import type {
  ProductFormErrors,
  ProductFormValues,
} from "@/lib/store-manager-utils";
import { validateProductForm } from "@/lib/store-manager-utils";

function getInitialValues(product?: Product): ProductFormValues {
  return {
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    description: product?.description ?? "",
    price: product ? String(product.price) : "",
    discountPrice:
      product?.discountPrice === null || product?.discountPrice === undefined
        ? ""
        : String(product.discountPrice),
    category: product?.category ?? "",
    brand: product?.brand ?? "",
    images: product?.images.join("\n") ?? "",
    stock: product ? String(product.stock) : "0",
    unit: product?.unit ?? "",
  };
}

export function ManagerProductForm({
  product,
  submitLabel,
  onSubmit,
}: {
  product?: Product;
  submitLabel: string;
  onSubmit: (payload: ProductWritePayload) => Promise<void>;
}) {
  const [values, setValues] = useState(() => getInitialValues(product));
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageUrls, setImageUrls] = useState<string[]>(() =>
    product?.images ?? []
  );
  const [uploadsPending, setUploadsPending] = useState(false);
  const submitLock = useRef(false);

  function updateField(field: keyof ProductFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;
    if (uploadsPending) {
      setServerError("Please wait for image uploads to complete before saving.");
      return;
    }

    const validation = validateProductForm(values);
    setErrors(validation.errors);
    setServerError(null);
    if (!validation.payload) return;

    setIsSubmitting(true);
    submitLock.current = true;
    try {
      await onSubmit({
        ...validation.payload,
        images: imageUrls,
      });
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "The product could not be saved. Please try again."
      );
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="product-name"
            label="Product name"
            error={errors.name}
            className="sm:col-span-2"
          >
            <Input
              id="product-name"
              required
              maxLength={150}
              value={values.name}
              onChange={(event) => updateField("name", event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "product-name-error" : undefined}
            />
          </Field>
          <Field
            id="product-slug"
            label="Slug"
            hint="Optional. Leave blank to let the backend generate one."
            error={errors.slug}
          >
            <Input
              id="product-slug"
              maxLength={180}
              value={values.slug}
              onChange={(event) => updateField("slug", event.target.value)}
              aria-invalid={Boolean(errors.slug)}
              aria-describedby={errors.slug ? "product-slug-error" : undefined}
            />
          </Field>
          <Field id="product-category" label="Category" error={errors.category}>
            <Input
              id="product-category"
              required
              maxLength={60}
              value={values.category}
              onChange={(event) => updateField("category", event.target.value)}
              aria-invalid={Boolean(errors.category)}
              aria-describedby={
                errors.category ? "product-category-error" : undefined
              }
            />
          </Field>
          <Field id="product-price" label="Regular price" error={errors.price}>
            <Input
              id="product-price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={values.price}
              onChange={(event) => updateField("price", event.target.value)}
              aria-invalid={Boolean(errors.price)}
              aria-describedby={errors.price ? "product-price-error" : undefined}
            />
          </Field>
          <Field
            id="product-discount-price"
            label="Discount price"
            hint="Optional; must be below the regular price."
            error={errors.discountPrice}
          >
            <Input
              id="product-discount-price"
              type="number"
              min="0.01"
              step="0.01"
              value={values.discountPrice}
              onChange={(event) =>
                updateField("discountPrice", event.target.value)
              }
              aria-invalid={Boolean(errors.discountPrice)}
              aria-describedby={
                errors.discountPrice ? "product-discount-price-error" : undefined
              }
            />
          </Field>
          <Field id="product-brand" label="Brand" hint="Optional." error={errors.brand}>
            <Input
              id="product-brand"
              maxLength={100}
              value={values.brand}
              onChange={(event) => updateField("brand", event.target.value)}
              aria-invalid={Boolean(errors.brand)}
              aria-describedby={errors.brand ? "product-brand-error" : undefined}
            />
          </Field>
          <Field id="product-unit" label="Unit" error={errors.unit}>
            <Input
              id="product-unit"
              required
              maxLength={30}
              placeholder="e.g. 1 kg"
              value={values.unit}
              onChange={(event) => updateField("unit", event.target.value)}
              aria-invalid={Boolean(errors.unit)}
              aria-describedby={errors.unit ? "product-unit-error" : undefined}
            />
          </Field>
          <Field id="product-stock" label="Stock" error={errors.stock}>
            <Input
              id="product-stock"
              type="number"
              min="0"
              step="1"
              required
              value={values.stock}
              onChange={(event) => updateField("stock", event.target.value)}
              aria-invalid={Boolean(errors.stock)}
              aria-describedby={errors.stock ? "product-stock-error" : undefined}
            />
          </Field>
          <Field
            id="product-description"
            label="Description"
            error={errors.description}
            className="sm:col-span-2"
          >
            <textarea
              id="product-description"
              required
              rows={6}
              maxLength={2000}
              value={values.description}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? "product-description-error" : undefined
              }
              className="min-h-36 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
            />
          </Field>
          <Field
            id="product-images"
            label="Product images"
            hint="Upload up to 10 images (2 MB each, JPEG/PNG/WebP)."
            error={errors.images}
            className="sm:col-span-2"
          >
            <ImageUploader
              id="product-images"
              label="Product images"
              hint="Upload up to 10 images (2 MB each, JPEG/PNG/WebP)."
              value={imageUrls}
              onChange={setImageUrls}
              onStatusChange={(status) =>
                setUploadsPending(isImageUploadBlocked(status))
              }
              error={errors.images}
              maxFiles={10}
              acceptMultiple={true}
              disabled={isSubmitting}
            />
          </Field>
        </div>

        {serverError ? (
          <p
            role="alert"
            className="border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-4 py-3 text-sm text-[#8a3f32]"
          >
            {serverError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-3 border-t border-[#d9dfd4] pt-5 sm:flex-row sm:justify-between">
          <Link
            href="/dashboard/store-manager/products"
            className="inline-flex min-h-9 items-center justify-center px-3 text-sm font-medium text-[#53675a] underline-offset-4 hover:underline"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="h-10 bg-[#244b36] px-5 text-white hover:bg-[#173c2a]"
          >
            {isSubmitting ? (
              <LoaderCircle
                className="size-4 motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Plus className="size-4" aria-hidden="true" />
            )}
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-28 lg:self-start">
        <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-[#718071] uppercase">
          Image preview
        </p>
        {imageUrls.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            {imageUrls.slice(0, 4).map((src, index) => (
              <div key={`${src}-${index}`} className="relative">
                <ProductImage
                  src={src}
                  alt={`${values.name || "Product"} preview ${index + 1}`}
                  className="aspect-[4/3] w-full"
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
        <p className="text-xs leading-relaxed text-[#718071]">
          Images are uploaded securely and stored by GreenBasket. Existing
          images remain unless you remove them.
        </p>
      </aside>
    </form>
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
      <Label htmlFor={id} className="text-[#304b39]">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-xs text-[#718071]">{hint}</p> : null}
      {error ? (
        <p id={errorId} className="text-xs text-[#a64d3d]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

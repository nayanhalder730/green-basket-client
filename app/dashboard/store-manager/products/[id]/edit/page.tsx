"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { ManagerProductForm } from "@/components/store-manager/ManagerProductForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { productApi } from "@/lib/api";
import type { Product, ProductWritePayload } from "@/lib/product-types";
import {
  fetchAllPages,
  PRODUCT_STATS_PAGE_SIZE,
} from "@/lib/store-manager-utils";

type ProductState =
  | { key: string; status: "loading" }
  | { key: string; status: "error"; message: string }
  | { key: string; status: "ready"; product: Product };

export default function StoreManagerEditProductPage() {
  const params = useParams<{ id: string }>();
  const productId = params.id;
  const router = useRouter();
  const [state, setState] = useState<ProductState>({
    key: "",
    status: "loading",
  });
  const [retry, setRetry] = useState(0);
  const requestKey = `${productId}:${retry}`;
  const isValidProductId = /^[a-f\d]{24}$/i.test(productId);

  useEffect(() => {
    const controller = new AbortController();
    if (!isValidProductId) {
      return () => controller.abort();
    }

    void fetchAllPages(
      async (page, limit, signal) => {
        const result = await productApi.getMyStoreProducts(
          { page, limit },
          signal
        );
        return { items: result.products, pagination: result.pagination };
      },
      PRODUCT_STATS_PAGE_SIZE,
      controller.signal
    )
      .then(({ items }) => {
        if (controller.signal.aborted) return;
        const product = items.find((item) => item.id === productId);
        setState(
          product
            ? { key: requestKey, status: "ready", product }
            : {
                key: requestKey,
                status: "error",
                message:
                  "This product is not available in your assigned store. It may have been removed or may belong to another store.",
              }
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          key: requestKey,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Product details could not be loaded.",
        });
      });
    return () => controller.abort();
  }, [productId, retry, isValidProductId, requestKey]);

  const currentState: ProductState = !isValidProductId
    ? {
        key: requestKey,
        status: "error",
        message: "This product could not be found in your assigned store.",
      }
    : state.key === requestKey
      ? state
      : { key: requestKey, status: "loading" };

  async function updateProduct(payload: ProductWritePayload) {
    await productApi.updateProduct(productId, payload);
    router.push("/dashboard/store-manager/products");
  }

  return (
    <main className="flex-1 bg-[#faf9f4] text-[#243c2e]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <header className="mb-8 border-b border-[#d9dfd4] pb-7">
          <p className="mb-2 text-[0.68rem] font-semibold tracking-[0.16em] text-[#748172] uppercase">
            Store manager / catalog
          </p>
          <h1 className="font-serif text-4xl tracking-[-0.04em] text-[#1e3e2d] sm:text-5xl">
            Edit product
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            Product details are loaded from the assigned-store manager list,
            including inactive products.
          </p>
        </header>

        {currentState.status === "loading" ? (
          <div role="status" className="flex min-h-40 items-center justify-center gap-3 text-sm text-[#67766a]">
            <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
            Loading your store products…
          </div>
        ) : currentState.status === "error" ? (
          <section role="alert" className="max-w-2xl border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-5 text-sm text-[#843e32]">
            <AlertTriangle className="mb-2 size-5" aria-hidden="true" />
            <p className="font-semibold">Product unavailable</p>
            <p className="mt-1 leading-relaxed">{currentState.message}</p>
            <Link
              href="/dashboard/store-manager/products"
              className="mt-4 inline-flex font-semibold text-[#843e32] underline-offset-4 hover:underline"
            >
              Return to My Products
            </Link>
          </section>
        ) : (
          <>
            {!currentState.product.isActive ? (
              <div role="status" className="mb-6 flex items-start gap-3 border-l-2 border-[#aa7841] bg-[#f7f0e3] px-5 py-4 text-sm text-[#72562e]">
                <Badge className="border-[#e7d8bd] bg-white/70 text-[#785b31]">
                  Inactive
                </Badge>
                <p className="leading-relaxed">
                  This product is inactive. You can edit its details, but the
                  manager API does not provide a reactivation action. Saving
                  changes will not make it active.
                </p>
              </div>
            ) : null}
            <ManagerProductForm
              product={currentState.product}
              submitLabel="Save changes"
              onSubmit={updateProduct}
            />
          </>
        )}

        {currentState.status === "error" && isValidProductId ? (
          <div className="mt-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRetry((value) => value + 1);
              }}
              className="border-[#cbd4c8] bg-transparent"
            >
              Try again
            </Button>
          </div>
        ) : null}
      </div>
    </main>
  );
}

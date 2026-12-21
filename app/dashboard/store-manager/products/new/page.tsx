"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { ManagerProductForm } from "@/components/store-manager/ManagerProductForm";
import { Button } from "@/components/ui/button";
import { productApi, storeApi } from "@/lib/api";
import type { Store } from "@/lib/store-types";
import type { ProductWritePayload } from "@/lib/product-types";

type StoreState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; store: Store };

export default function StoreManagerNewProductPage() {
  const router = useRouter();
  const [state, setState] = useState<StoreState>({ status: "loading" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void storeApi
      .getMyStore(controller.signal)
      .then(({ store }) => {
        if (!controller.signal.aborted) setState({ status: "ready", store });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Assigned store information is unavailable.",
        });
      });
    return () => controller.abort();
  }, [retry]);

  async function createProduct(payload: ProductWritePayload) {
    await productApi.createProduct(payload);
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
            Add a product
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#67766a]">
            Describe the product as it should appear in your store.
          </p>
        </header>

        {state.status === "loading" ? (
          <div role="status" className="flex min-h-40 items-center justify-center gap-3 text-sm text-[#67766a]">
            <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
            Checking your assigned store…
          </div>
        ) : state.status === "error" ? (
          <div role="alert" className="border-l-2 border-[#a64d3d] bg-[#fbf0eb] px-5 py-4 text-sm text-[#843e32]">
            <p className="font-semibold">Store details could not be loaded.</p>
            <p className="mt-1">{state.message}</p>
          </div>
        ) : !state.store.isActive ? (
          <div role="status" className="max-w-2xl border-l-2 border-[#aa7841] bg-[#f7f0e3] px-5 py-5 text-sm text-[#72562e]">
            <AlertTriangle className="mb-2 size-5" aria-hidden="true" />
            <p className="font-semibold">Product creation is unavailable</p>
            <p className="mt-1 leading-relaxed">
              {state.store.name} is inactive. The backend does not accept new
              products for an inactive store. Existing products remain visible
              in the catalog manager.
            </p>
            <Link
              href="/dashboard/store-manager/products"
              className="mt-4 inline-flex font-semibold text-[#72562e] underline-offset-4 hover:underline"
            >
              Return to My Products
            </Link>
          </div>
        ) : (
          <ManagerProductForm
            submitLabel="Create product"
            onSubmit={createProduct}
          />
        )}

        {state.status === "error" ? (
          <div className="mt-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setState({ status: "loading" });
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

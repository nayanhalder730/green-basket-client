"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Check, Tag } from "lucide-react";
import type { Product } from "@/lib/product-types";
import type { Store } from "@/lib/store-types";
import { QuickAddToCartButton } from "@/components/storefront/QuickAddToCartButton";
import {
  formatCategory,
  formatProductPrice,
  getProductPrice,
} from "@/lib/catalog-utils";
import { ProductImage } from "@/components/storefront/ProductImage";

export function ProductCard({
  product,
  store,
  storeUnavailable = false,
  animateOnView = false,
  entranceDelay = 0,
}: {
  product: Product;
  store: Store | undefined;
  storeUnavailable?: boolean;
  animateOnView?: boolean;
  entranceDelay?: number;
}) {
  const prefersReducedMotion = useReducedMotion();
  const discounted =
    product.discountPrice !== null &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price;
  const stockLabel =
    product.stock > 0 ? "In stock" : "Currently unavailable";
  const storeLabel = storeUnavailable
    ? "Store information unavailable"
    : store?.name ?? "Store unavailable";

  return (
    <motion.article
      className="group min-w-0"
      initial={animateOnView && !prefersReducedMotion ? { opacity: 0, y: 14 } : false}
      whileInView={animateOnView && !prefersReducedMotion ? { opacity: 1, y: 0 } : undefined}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.42, delay: entranceDelay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
    >
      <Link
        href={`/products/${product.id}`}
        className="block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f]"
        aria-label={`View details for ${product.name}`}
      >
        <div className="relative overflow-hidden">
          <ProductImage
            src={product.images[0]}
            alt={product.name}
            className="aspect-[4/4.65] w-full"
          />
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
            <span className="max-w-[70%] truncate bg-[#faf9f4]/95 px-2.5 py-1 text-[0.64rem] font-semibold tracking-[0.11em] text-[#526657] uppercase">
              {formatCategory(product.category)}
            </span>
            {product.isFeatured ? (
              <span className="inline-flex items-center gap-1 bg-[#1d4934] px-2.5 py-1 text-[0.64rem] font-semibold tracking-[0.08em] text-white uppercase">
                <Tag aria-hidden="true" className="size-3" />
                Featured
              </span>
            ) : null}
          </div>
          {product.stock <= 0 ? (
            <span className="absolute right-3 bottom-3 bg-[#f8f5ec] px-2.5 py-1 text-xs font-medium text-[#5c645c]">
              Out of stock
            </span>
          ) : null}
        </div>
      </Link>

      <div className="flex min-h-40 flex-col border-b border-[#d9dfd4] px-0.5 pt-4 pb-4">
        <div className="mb-1 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {product.brand ? (
              <p className="mb-1 truncate text-[0.65rem] font-semibold tracking-[0.13em] text-[#778274] uppercase">
                {product.brand}
              </p>
            ) : null}
            <h2 className="line-clamp-2 font-serif text-[1.25rem] leading-[1.2] tracking-[-0.025em] text-[#233b2d] transition-colors group-hover:text-[#527344]">
              <Link href={`/products/${product.id}`} className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]">
                {product.name}
              </Link>
            </h2>
          </div>
          <div className="shrink-0 pt-0.5 text-right">
            <p className="font-semibold tabular-nums text-[#1d4934]">
              {formatProductPrice(getProductPrice(product))}
            </p>
            {discounted ? (
              <p className="text-xs tabular-nums text-[#778274] line-through">
                {formatProductPrice(product.price)}
              </p>
            ) : null}
          </div>
        </div>

        <p className="mt-1 truncate text-xs text-[#6f7d70]">{storeLabel}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="min-w-0">
            <p className="text-[0.7rem] text-[#68766a]">{product.unit}</p>
            <p
              className={`mt-1 inline-flex items-center gap-1 text-xs ${
                product.stock > 0 ? "text-[#50724b]" : "text-[#98523f]"
              }`}
            >
              {product.stock > 0 ? (
                <Check aria-hidden="true" className="size-3.5" />
              ) : null}
              {stockLabel}
            </p>
          </div>
          <Link href={`/products/${product.id}`} className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-semibold text-[#1d4934] transition-[gap] group-hover:gap-2 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#47724f]">
            Details <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
        <QuickAddToCartButton product={product} className="mt-3" />
      </div>
    </motion.article>
  );
}

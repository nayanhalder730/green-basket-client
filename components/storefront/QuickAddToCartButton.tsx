"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShoppingBasket } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { useCart } from "@/components/storefront/CartProvider";
import { Button } from "@/components/ui/button";
import { cartApi } from "@/lib/api";
import { buildProductLoginUrl, getDashboardPath } from "@/lib/auth-roles";
import { getCartMutationErrorMessage } from "@/lib/catalog-utils";
import type { Product } from "@/lib/product-types";

export function QuickAddToCartButton({
  product,
  className = "",
}: {
  product: Product;
  className?: string;
}) {
  const router = useRouter();
  const { status, user } = useAuth();
  const { setCart } = useCart();
  const [isAdding, setIsAdding] = useState(false);
  const addLock = useRef(false);
  const available = product.isActive && product.stock > 0;
  const customerOnly = status === "authenticated" && user?.role !== "customer";
  const disabled =
    !available ||
    isAdding ||
    status === "loading" ||
    status === "error";

  async function handleAdd() {
    if (addLock.current || !available || disabled) return;

    if (status !== "authenticated" || !user) {
      router.push(buildProductLoginUrl(product.id) ?? "/login");
      return;
    }
    if (user.role !== "customer") {
      router.push(getDashboardPath(user.role));
      return;
    }

    addLock.current = true;
    setIsAdding(true);
    try {
      const { cart } = await cartApi.addItem({
        productId: product.id,
        quantity: 1,
      });
      setCart(cart);
      toast.success(`${product.name} added to your basket.`);
    } catch (error) {
      toast.error(getCartMutationErrorMessage(error));
    } finally {
      addLock.current = false;
      setIsAdding(false);
    }
  }

  const label = isAdding
    ? "Adding…"
    : !available
      ? "Out of stock"
      : status === "loading"
        ? "Checking account…"
        : status === "error"
          ? "Session unavailable"
          : customerOnly
            ? "Customer account required"
            : status === "unauthenticated"
              ? "Sign in to add"
              : "Add to basket";

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={() => void handleAdd()}
      aria-label={
        status === "authenticated" && user?.role === "customer"
          ? `Add ${product.name} to your basket`
          : label
      }
      className={`min-h-10 w-full rounded-sm border-[#c8d4c4] bg-transparent text-[#1d4934] hover:bg-[#e8eee5] disabled:bg-transparent ${className}`}
    >
      {isAdding ? (
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <ShoppingBasket aria-hidden="true" className="size-4" />
      )}
      <span className="truncate">{label}</span>
    </Button>
  );
}

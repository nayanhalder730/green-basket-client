"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { cartApi } from "@/lib/api";
import type { Cart } from "@/lib/cart-types";

type CartStatus = "idle" | "loading" | "ready" | "error";

interface CartSnapshot {
  ownerId: string;
  status: Exclude<CartStatus, "idle">;
  cart: Cart | null;
  error: string | null;
}

interface CartContextValue {
  cart: Cart | null;
  status: CartStatus;
  error: string | null;
  setCart: (cart: Cart) => void;
  refresh: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, status: authStatus } = useAuth();
  const customerId =
    authStatus === "authenticated" && user?.role === "customer"
      ? user.id
      : null;
  const [snapshot, setSnapshot] = useState<CartSnapshot | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!customerId) return;

    const controller = new AbortController();
    void cartApi
      .get(controller.signal)
      .then(({ cart }) => {
        setSnapshot({
          ownerId: customerId,
          status: "ready",
          cart,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setSnapshot({
          ownerId: customerId,
          status: "error",
          cart: null,
          error:
            error instanceof Error
              ? error.message
              : "Your basket could not be loaded.",
        });
      });

    return () => controller.abort();
  }, [customerId, refreshKey]);

  const setCart = useCallback(
    (cart: Cart) => {
      if (!customerId) return;
      setSnapshot({
        ownerId: customerId,
        status: "ready",
        cart,
        error: null,
      });
    },
    [customerId]
  );

  const refresh = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  const currentSnapshot =
    customerId && snapshot?.ownerId === customerId ? snapshot : null;
  const value = useMemo<CartContextValue>(
    () => ({
      cart: currentSnapshot?.cart ?? null,
      status: !customerId
        ? "idle"
        : currentSnapshot?.status ?? "loading",
      error: currentSnapshot?.error ?? null,
      setCart,
      refresh,
    }),
    [currentSnapshot, customerId, refresh, setCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside a CartProvider.");
  }
  return context;
}

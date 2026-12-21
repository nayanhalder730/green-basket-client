import type { Product } from "./product-types";
import type { PublicCartStore } from "./store-types";

export type CartUnavailableReason =
  | "PRODUCT_NOT_FOUND"
  | "PRODUCT_INACTIVE"
  | "STORE_UNAVAILABLE"
  | "PRODUCT_STORE_CHANGED"
  | "INSUFFICIENT_STOCK";

export interface CartItem {
  productId: string;
  quantity: number;
  product: Product | null;
  unitPrice: number | null;
  lineTotal: number | null;
  available: boolean;
  unavailableReason: CartUnavailableReason | null;
}

export interface Cart {
  id: string | null;
  storeId: string | null;
  store: PublicCartStore | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  hasUnavailableItems: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CartData {
  cart: Cart;
}

export interface AddCartItemPayload {
  productId: string;
  quantity: number;
}

export interface UpdateCartItemPayload {
  quantity: number;
}

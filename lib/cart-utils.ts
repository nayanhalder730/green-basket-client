import type { Cart, CartItem } from "./cart-types";
import type { CustomerOrder, DeliveryInfo } from "./order-types";

export function isValidCartQuantity(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

export function canAdjustCartItem(cart: Cart, item: CartItem): boolean {
  if (!item.product || !cart.store?.isActive) return false;
  if (item.available) return true;

  return (
    item.unavailableReason === "INSUFFICIENT_STOCK" &&
    item.product.isActive &&
    item.product.storeId === cart.storeId &&
    item.product.stock > 0
  );
}

export function canSetCartQuantity(
  cart: Cart,
  item: CartItem,
  quantity: number
): boolean {
  return (
    isValidCartQuantity(quantity) &&
    canAdjustCartItem(cart, item) &&
    item.product !== null &&
    quantity <= item.product.stock
  );
}

export function canProceedToCheckout(cart: Cart | null): boolean {
  return Boolean(
    cart &&
      cart.store?.isActive &&
      cart.items.length > 0 &&
      !cart.hasUnavailableItems &&
      cart.items.every(
        (item) =>
          item.available &&
          item.product !== null &&
          item.unitPrice !== null &&
          Number.isFinite(item.unitPrice) &&
          item.lineTotal !== null &&
          Number.isFinite(item.lineTotal)
      )
  );
}

export function getUnavailableItemMessage(item: CartItem): string {
  switch (item.unavailableReason) {
    case "PRODUCT_NOT_FOUND":
      return "This product is no longer listed. Remove it to continue.";
    case "PRODUCT_INACTIVE":
      return "This product is no longer available. Remove it to continue.";
    case "STORE_UNAVAILABLE":
      return "This store is currently unavailable. Remove this item to continue.";
    case "PRODUCT_STORE_CHANGED":
      return "This product is no longer available from this store. Remove it to continue.";
    case "INSUFFICIENT_STOCK":
      return item.product
        ? `Only ${item.product.stock} ${item.product.unit} currently available. Reduce the quantity or remove this item.`
        : "Stock availability changed. Remove this item to continue.";
    default:
      return "This item is unavailable. Remove it to continue.";
  }
}

export function cartMatchesOrderSnapshot(
  cart: Cart | null,
  order: CustomerOrder
): boolean {
  if (
    !cart?.id ||
    !cart.storeId ||
    !order.storeId ||
    cart.storeId !== order.storeId ||
    cart.items.length !== order.items.length
  ) {
    return false;
  }

  const cartItems = cart.items
    .map((item) => `${item.productId}:${item.quantity}`)
    .sort();
  const orderItems = order.items
    .map((item) => `${item.productId}:${item.quantity}`)
    .sort();

  return cartItems.every((item, index) => item === orderItems[index]);
}

export function canResumeStripeCheckout(
  cart: Cart | null,
  order: CustomerOrder
): boolean {
  return (
    order.paymentMethod === "stripe" &&
    order.paymentStatus === "unpaid" &&
    order.status === "pending" &&
    getOrderDeliveryInfo(order) !== null &&
    cartMatchesOrderSnapshot(cart, order)
  );
}

export function getOrderDeliveryInfo(
  order: CustomerOrder
): DeliveryInfo | null {
  const { name, phone, address } = order.deliveryInfo;
  if (
    typeof name !== "string" ||
    typeof phone !== "string" ||
    typeof address !== "string"
  ) {
    return null;
  }
  return { name, phone, address };
}

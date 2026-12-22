import type { CustomerOrder, OrderStatus } from "./order-types";

export const STORE_ORDER_PAGE_SIZE = 10;

const NEXT_STATUSES: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["ready_for_delivery", "cancelled"],
  ready_for_delivery: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function getAllowedStoreOrderTransitions(
  order: Pick<CustomerOrder, "status" | "paymentMethod" | "paymentStatus">
): OrderStatus[] {
  const transitions = NEXT_STATUSES[order.status];

  if (order.paymentMethod !== "stripe") {
    return [...transitions];
  }

  if (order.paymentStatus === "paid") {
    return transitions.filter((status) => status !== "cancelled");
  }

  return transitions.filter((status) => status === "cancelled");
}

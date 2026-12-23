import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

test("payment failure route verifies the Stripe session and shows safe order actions", () => {
  const route = read("app/payment/failure/page.tsx");
  const success = read("app/payment/success/page.tsx");
  const payment = read("components/payments/PaymentReturnPage.tsx");
  assert.match(route, /PaymentReturnPage kind="failure"/);
  assert.match(route, /PaymentReturnLoading/);
  assert.match(success, /PaymentReturnPage kind="success"/);
  assert.match(payment, /PAYMENT STATUS UNAVAILABLE/);
  assert.match(payment, /Check status again/);
  assert.match(payment, /PAYMENT FAILURE/);
  assert.match(payment, /paymentStatus === "failed"/);
  assert.match(payment, /payment\/failure\?session_id=/);
  assert.match(payment, /View order/);
  assert.match(payment, /isValidStripeSessionId/);
  assert.doesNotMatch(payment, /client_secret|cardNumber|paymentMethodDetails/);
});

test("the application and audited route families expose accessible loading states", () => {
  const loading = read("app/loading.tsx");
  const shop = read("app/(storefront)/shop/page.tsx");
  const product = read("app/(storefront)/products/[id]/page.tsx");
  const cart = read("app/(storefront)/cart/page.tsx");
  const checkout = read("app/(storefront)/checkout/page.tsx");
  const orders = read("components/customer/CustomerOrdersExperience.tsx");
  const dashboard = read("components/admin/AdminDashboardExperience.tsx");
  const payment = read("components/payments/PaymentReturnPage.tsx");
  assert.match(loading, /role="status"/);
  assert.match(loading, /aria-busy="true"/);
  assert.match(shop, /ShopLoading/);
  assert.match(shop, /animate-pulse/);
  assert.match(product, /ProductDetailLoading/);
  assert.match(cart, /Loading your basket/);
  assert.match(checkout, /Loading secure checkout/);
  assert.match(orders, /LoadingOrders/);
  assert.match(dashboard, /kind: "loading"/);
  assert.match(payment, /PaymentReturnLoading/);
});

test("the required catalogue, basket, order, search, and transaction empty states have actions", () => {
  const shop = read("components/storefront/ShopExperience.tsx");
  const cart = read("components/storefront/CartPageExperience.tsx");
  const checkout = read("components/storefront/CheckoutExperience.tsx");
  const orders = read("components/customer/CustomerOrdersExperience.tsx");
  const transactions = read("components/admin/AdminTransactionsExperience.tsx");
  assert.match(shop, /No products to show yet/);
  assert.match(shop, /No products match just now/);
  assert.match(shop, /Clear filters/);
  assert.match(cart, /Your basket is ready for something good/);
  assert.match(cart, /\/shop/);
  assert.match(checkout, /Your basket is empty/);
  assert.match(checkout, /Browse the shop/);
  assert.match(orders, /No orders just yet/);
  assert.match(orders, /\/shop/);
  assert.match(transactions, /No transactions match this status/);
  assert.match(transactions, /No payment records yet/);
});

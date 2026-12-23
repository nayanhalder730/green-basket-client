import test from "node:test";
import assert from "node:assert/strict";

import {
  canProceedToCheckout,
  canResumeStripeCheckout,
  canSetCartQuantity,
  cartMatchesOrderSnapshot,
  getOrderDeliveryInfo,
  isValidCartQuantity,
} from "../lib/cart-utils.ts";
import {
  acquireSingleSubmitLock,
  getOrderPaymentMessage,
  getStripeCheckoutDecision,
  isValidStripeCheckoutUrl,
  normalizeDeliveryInfo,
  releaseSingleSubmitLock,
  validateDeliveryInfo,
} from "../lib/checkout-utils.ts";

const PRODUCT_ID = "507f1f77bcf86cd799439011";
const STORE_ID = "507f1f77bcf86cd799439012";
const DELIVERY_INFO = {
  name: "Taylor Green",
  phone: "+1 (202) 555-0180",
  address: "18 Market Street, Suite 4",
};

const order = (overrides = {}) => ({
  id: "507f1f77bcf86cd799439013",
  orderNumber: "GB-20260101-ABCDEF12",
  customerId: "507f1f77bcf86cd799439014",
  storeId: STORE_ID,
  items: [
    {
      productId: PRODUCT_ID,
      name: "Green Apples",
      image: null,
      unit: "kg",
      quantity: 2,
      originalPrice: 4,
      effectiveUnitPrice: 3.5,
      discountPerUnit: 0.5,
      discountAmount: 1,
      lineSubtotal: 7,
    },
  ],
  deliveryInfo: DELIVERY_INFO,
  subtotal: 8,
  discountAmount: 1,
  deliveryFee: 2,
  totalAmount: 9,
  paymentMethod: "stripe",
  paymentStatus: "unpaid",
  transactionId: null,
  paidAt: null,
  currency: "usd",
  status: "pending",
  statusHistory: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  store: { id: STORE_ID, name: "Market One", slug: "market-one", logo: null, isActive: true },
  ...overrides,
});

const cart = (overrides = {}) => ({
  id: "507f1f77bcf86cd799439015",
  storeId: STORE_ID,
  store: {
    id: STORE_ID,
    name: "Market One",
    slug: "market-one",
    logo: null,
    isActive: true,
  },
  items: [
    {
      productId: PRODUCT_ID,
      quantity: 2,
      product: {
        id: PRODUCT_ID,
        name: "Green Apples",
        slug: "green-apples",
        description: "",
        price: 4,
        discountPrice: 3.5,
        category: "fruit",
        brand: null,
        images: [],
        stock: 6,
        unit: "kg",
        storeId: STORE_ID,
        isActive: true,
        isFeatured: false,
        createdAt: "",
        updatedAt: "",
      },
      unitPrice: 3.5,
      lineTotal: 7,
      available: true,
      unavailableReason: null,
    },
  ],
  itemCount: 2,
  subtotal: 7,
  hasUnavailableItems: false,
  createdAt: null,
  updatedAt: null,
  ...overrides,
});

test("delivery information follows backend length, trim, and phone validation", () => {
  assert.deepEqual(validateDeliveryInfo(DELIVERY_INFO), {});
  assert.deepEqual(normalizeDeliveryInfo({
    name: "  Taylor Green ",
    phone: " +1 (202) 555-0180 ",
    address: " 18 Market Street ",
  }), {
    name: "Taylor Green",
    phone: "+1 (202) 555-0180",
    address: "18 Market Street",
  });
  assert.equal(
    validateDeliveryInfo({
      name: "A",
      phone: "123",
      address: "Road",
    }).name,
    "Enter a name between 2 and 80 characters."
  );
  assert.ok(validateDeliveryInfo({
    name: "Taylor",
    phone: `${"1".repeat(21)}`,
    address: "18 Market Street",
  }).phone);
  assert.ok(validateDeliveryInfo({
    name: "N".repeat(81),
    phone: "+1 (202) 555-0180",
    address: "18 Market Street",
  }).name);
  assert.ok(validateDeliveryInfo({
    name: "Taylor",
    phone: "+1 (202) 555-0180",
    address: "x".repeat(301),
  }).address);
});

test("cart helpers enforce positive safe quantities, stock, and availability", () => {
  const currentCart = cart();
  const item = currentCart.items[0];
  assert.equal(isValidCartQuantity(1), true);
  assert.equal(isValidCartQuantity(0), false);
  assert.equal(isValidCartQuantity(Number.MAX_SAFE_INTEGER + 1), false);
  assert.equal(canSetCartQuantity(currentCart, item, 6), true);
  assert.equal(canSetCartQuantity(currentCart, item, 7), false);
  assert.equal(canProceedToCheckout(currentCart), true);
  assert.equal(
    canProceedToCheckout(
      cart({ hasUnavailableItems: true })
    ),
    false
  );
  assert.equal(
    canProceedToCheckout(
      cart({ items: [{ ...item, available: false, lineTotal: null }] })
    ),
    false
  );
});

test("pending Stripe orders resume only when the saved cart snapshot matches", () => {
  const currentOrder = order();
  assert.equal(cartMatchesOrderSnapshot(cart(), currentOrder), true);
  assert.equal(canResumeStripeCheckout(cart(), currentOrder), true);
  assert.deepEqual(getOrderDeliveryInfo(currentOrder), DELIVERY_INFO);
  assert.equal(
    canResumeStripeCheckout(
      cart({ items: [{ ...cart().items[0], quantity: 1 }] }),
      currentOrder
    ),
    false
  );
  assert.equal(
    canResumeStripeCheckout(
      cart(),
      order({ paymentStatus: "paid" })
    ),
    false
  );
  assert.equal(
    canResumeStripeCheckout(
      cart(),
      order({ deliveryInfo: { name: null, phone: null, address: null } })
    ),
    false
  );
});

test("Stripe redirects require a trusted hosted Checkout URL and usable session", () => {
  const validUrl = "https://checkout.stripe.com/c/pay/cs_test_Session123";
  assert.equal(isValidStripeCheckoutUrl(validUrl), true);
  assert.equal(isValidStripeCheckoutUrl("http://checkout.stripe.com/c/pay/x"), false);
  assert.equal(isValidStripeCheckoutUrl("https://checkout.stripe.com.evil.test/c/pay/x"), false);
  assert.equal(isValidStripeCheckoutUrl("https://user@checkout.stripe.com/c/pay/x"), false);
  assert.equal(isValidStripeCheckoutUrl("https://checkout.stripe.com:444/c/pay/x"), false);
  const stripeUrlWithFragment = `${validUrl}#stripe-checkout-context`;
  assert.equal(isValidStripeCheckoutUrl(stripeUrlWithFragment), true);

  const currentOrder = order();
  assert.equal(
    getStripeCheckoutDecision({ order: currentOrder }).kind,
    "pending"
  );
  assert.equal(
    getStripeCheckoutDecision({
      order: currentOrder,
      checkoutSession: null,
    }).kind,
    "pending"
  );
  assert.equal(
    getStripeCheckoutDecision({
      order: currentOrder,
      checkoutSession: {
        id: "cs_test_Session123",
        url: null,
        currency: "usd",
        expiresAt: null,
      },
    }).kind,
    "pending"
  );
  assert.equal(
    getStripeCheckoutDecision({
      order: currentOrder,
      checkoutSession: {
        id: "cs_test_Session123",
        url: validUrl,
        currency: "usd",
        expiresAt: null,
      },
    }).kind,
    "redirect"
  );
  assert.deepEqual(
    getStripeCheckoutDecision({
      order: currentOrder,
      checkoutSession: {
        id: "cs_test_Session123",
        url: stripeUrlWithFragment,
        currency: "usd",
        expiresAt: null,
      },
    }),
    {
      kind: "redirect",
      url: stripeUrlWithFragment,
      sessionId: "cs_test_Session123",
    }
  );
  assert.deepEqual(
    getStripeCheckoutDecision({
      order: currentOrder,
      checkoutSession: {
        id: "cs_test_Session123",
        url: "https://checkout.stripe.com.evil.test/c/pay/session",
        currency: "usd",
        expiresAt: null,
      },
    }),
    {
      kind: "pending",
      reason: "url-invalid",
      sessionId: "cs_test_Session123",
    }
  );
  assert.deepEqual(
    getStripeCheckoutDecision({
      order: currentOrder,
      checkoutSession: {
        id: "not-a-session",
        url: validUrl,
        currency: "usd",
        expiresAt: null,
      },
    }),
    { kind: "pending", reason: "session-invalid" }
  );
  assert.equal(
    getStripeCheckoutDecision({
      order: order({ paymentStatus: "paid" }),
    }).kind,
    "paid"
  );
});

test("COD remains clearly unpaid and Stripe success requires persisted paid status", () => {
  const codMessage = getOrderPaymentMessage(
    order({ paymentMethod: "cod", paymentStatus: "unpaid" })
  );
  assert.equal(codMessage.title, "Cash on Delivery");
  assert.equal(codMessage.tone, "pending");
  assert.match(codMessage.description, /unpaid/i);

  const pendingStripeMessage = getOrderPaymentMessage(order());
  assert.equal(pendingStripeMessage.tone, "pending");
  assert.notEqual(pendingStripeMessage.title, "Payment confirmed");

  const paidStripeMessage = getOrderPaymentMessage(
    order({ paymentStatus: "paid" })
  );
  assert.equal(paidStripeMessage.tone, "success");
  assert.equal(paidStripeMessage.title, "Payment confirmed");
});

test("single-submit lock rejects concurrent submissions until released", () => {
  const lock = { current: false };
  assert.equal(acquireSingleSubmitLock(lock), true);
  assert.equal(acquireSingleSubmitLock(lock), false);
  releaseSingleSubmitLock(lock);
  assert.equal(acquireSingleSubmitLock(lock), true);
});

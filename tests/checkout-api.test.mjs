import test from "node:test";
import assert from "node:assert/strict";

import { ApiRequestError, orderApi, paymentApi } from "../lib/api.ts";

const ORDER_ID = "507f1f77bcf86cd799439011";
const DELIVERY_INFO = {
  name: "Taylor Green",
  phone: "+1 (202) 555-0180",
  address: "18 Market Street, Suite 4",
};

function successfulResponse(data) {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 201,
    headers: { "Content-Type": "application/json" },
  });
}

test("COD and Stripe APIs send only the verified customer checkout payloads", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({
      path: new URL(String(url)).pathname,
      method: options.method,
      body: JSON.parse(options.body),
      credentials: options.credentials,
    });
    return successfulResponse({
      order: { id: ORDER_ID },
      checkoutSession: { id: "cs_test_Session123", url: "https://checkout.stripe.com/c/pay/example" },
    });
  };

  try {
    await orderApi.createCodOrder({
      paymentMethod: "cod",
      deliveryInfo: DELIVERY_INFO,
    });
    await paymentApi.createCheckoutSession({ deliveryInfo: DELIVERY_INFO });

    assert.deepEqual(requests, [
      {
        path: "/api/orders",
        method: "POST",
        body: {
          paymentMethod: "cod",
          deliveryInfo: DELIVERY_INFO,
        },
        credentials: "include",
      },
      {
        path: "/api/payments/checkout-session",
        method: "POST",
        body: { deliveryInfo: DELIVERY_INFO },
        credentials: "include",
      },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("customer order lookup is scoped to the documented customer route", async () => {
  const originalFetch = globalThis.fetch;
  let requestPath;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestPath = new URL(String(url)).pathname;
    requestOptions = options;
    return successfulResponse({ order: { id: ORDER_ID } });
  };

  try {
    await orderApi.getMyById(ORDER_ID);
    assert.equal(requestPath, `/api/orders/my/${ORDER_ID}`);
    assert.equal(requestOptions.method, undefined);
    assert.equal(requestOptions.credentials, "include");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Buy Now sends only the selected product and quantity through customer checkout APIs", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ path: new URL(String(url)).pathname, body: JSON.parse(options.body), credentials: options.credentials });
    return successfulResponse({ order: { id: ORDER_ID }, checkoutSession: null });
  };
  try {
    const payload = { productId: ORDER_ID, quantity: 2, deliveryInfo: DELIVERY_INFO };
    await orderApi.createBuyNowCodOrder(payload);
    await paymentApi.createBuyNowCheckoutSession(payload);
    assert.deepEqual(requests, [
      { path: "/api/orders/buy-now", body: payload, credentials: "include" },
      { path: "/api/payments/buy-now/checkout-session", body: payload, credentials: "include" },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("checkout quote and invoice APIs use authenticated customer endpoints", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ path: new URL(String(url)).pathname, method: options.method, credentials: options.credentials, body: options.body ? JSON.parse(options.body) : undefined });
    if (String(url).includes("/invoice")) return new Response(new Blob(["%PDF-1.4"], { type: "application/pdf" }), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="GreenBasket-Invoice-${ORDER_ID}.pdf"` },
    });
    return successfulResponse({ quote: {} });
  };
  try {
    await orderApi.getCheckoutQuote();
    await orderApi.getCheckoutQuote({ productId: ORDER_ID, quantity: 3 });
    const invoice = await orderApi.getMyInvoice(ORDER_ID);
    assert.equal(invoice.blob.type, "application/pdf");
    assert.equal(invoice.filename, `GreenBasket-Invoice-${ORDER_ID}.pdf`);
    assert.deepEqual(requests, [
      { path: "/api/orders/quote", method: "POST", credentials: "include", body: {} },
      { path: "/api/orders/quote", method: "POST", credentials: "include", body: { productId: ORDER_ID, quantity: 3 } },
      { path: `/api/orders/my/${ORDER_ID}/invoice`, method: undefined, credentials: "include", body: undefined },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("checkout APIs preserve backend conflict responses", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        success: false,
        message: "This Stripe order is no longer eligible for payment.",
      }),
      {
        status: 409,
        headers: { "Content-Type": "application/json" },
      }
    );

  try {
    await assert.rejects(
      paymentApi.createCheckoutSession({ deliveryInfo: DELIVERY_INFO }),
      (error) => {
        assert.ok(error instanceof ApiRequestError);
        assert.equal(error.status, 409);
        assert.match(error.message, /no longer eligible/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { ApiRequestError, paymentApi } from "../lib/api.ts";
import {
  getPaymentErrorMessage,
  getSingleQueryParam,
  isValidOrderId,
  isValidStripeSessionId,
  PAYMENT_POLL_INTERVAL_MS,
  PAYMENT_POLL_MAX_ATTEMPTS,
  PAYMENT_STATUS_COPY,
  pollPaymentResult,
} from "../lib/payment-return.ts";

function makeResult(paymentStatus, overrides = {}) {
  return {
    callback: "success",
    orderId: "507f1f77bcf86cd799439011",
    orderNumber: "GB-20261222-AB12CD34",
    orderStatus: "pending",
    paymentStatus,
    ...overrides,
  };
}

test("missing and duplicated payment return query parameters are rejected", () => {
  assert.equal(
    getSingleQueryParam(new URLSearchParams(""), "session_id"),
    null
  );
  assert.equal(
    getSingleQueryParam(new URLSearchParams("order_id="), "order_id"),
    null
  );
  assert.equal(
    getSingleQueryParam(
      new URLSearchParams("session_id=cs_test_one&session_id=cs_test_two"),
      "session_id"
    ),
    null
  );
});

test("payment identifiers follow the backend formats", () => {
  assert.equal(isValidStripeSessionId("cs_test_Abc123"), true);
  assert.equal(isValidStripeSessionId("cs_live_Abc123"), true);
  assert.equal(isValidStripeSessionId("cs_test_"), false);
  assert.equal(isValidOrderId("507f1f77bcf86cd799439011"), true);
  assert.equal(isValidOrderId("not-an-order-id"), false);
});

test("each backend payment state has a distinct customer-facing presentation", () => {
  assert.equal(PAYMENT_STATUS_COPY.paid.label, "Paid");
  assert.match(PAYMENT_STATUS_COPY.paid.title, /confirmed/i);
  assert.equal(PAYMENT_STATUS_COPY.unpaid.label, "Pending");
  assert.match(PAYMENT_STATUS_COPY.unpaid.description, /waiting/i);
  assert.equal(PAYMENT_STATUS_COPY.failed.label, "Failed");
  assert.match(PAYMENT_STATUS_COPY.failed.title, /not completed/i);
  assert.equal(PAYMENT_STATUS_COPY.refunded.label, "Refunded");
  assert.match(PAYMENT_STATUS_COPY.refunded.description, /refunded/i);
});

test("payment API errors surface their safe backend message", () => {
  const apiError = new ApiRequestError("Payment order not found.", 404);
  assert.equal(getPaymentErrorMessage(apiError), "Payment order not found.");
  assert.match(
    getPaymentErrorMessage(new Error("unexpected")),
    /couldn't retrieve/i
  );
});

test("payment API methods call the customer callback endpoints with credentials", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const result = makeResult("paid");

  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(
      JSON.stringify({ success: true, data: result }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    assert.deepEqual(
      await paymentApi.getSuccess("cs_test_Abc123"),
      result
    );
    assert.deepEqual(
      await paymentApi.getCancel("507f1f77bcf86cd799439011"),
      result
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.match(calls[0].url, /\/api\/payments\/success\?session_id=cs_test_Abc123$/);
  assert.match(calls[1].url, /\/api\/payments\/cancel\?order_id=507f1f77bcf86cd799439011$/);
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[1].options.credentials, "include");
  assert.equal(calls[0].options.cache, "no-store");
});

test("payment API errors retain the existing HTTP client error contract", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ success: false, message: "Payment order not found." }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );

  try {
    await assert.rejects(
      paymentApi.getCancel("507f1f77bcf86cd799439011"),
      (error) =>
        error instanceof ApiRequestError &&
        error.status === 404 &&
        error.message === "Payment order not found."
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("success polling continues from unpaid to paid, then stops", async () => {
  const results = [makeResult("unpaid"), makeResult("paid")];
  const delays = [];
  let calls = 0;
  const result = await pollPaymentResult(
    async () => results[calls++],
    new AbortController().signal,
    async (delay) => delays.push(delay)
  );

  assert.equal(result.paymentStatus, "paid");
  assert.equal(calls, 2);
  assert.deepEqual(delays, [PAYMENT_POLL_INTERVAL_MS]);
});

test("unpaid polling stops at the configured maximum number of attempts", async () => {
  let calls = 0;
  let delays = 0;
  const result = await pollPaymentResult(
    async () => {
      calls += 1;
      return makeResult("unpaid");
    },
    new AbortController().signal,
    async () => {
      delays += 1;
    }
  );

  assert.equal(result.paymentStatus, "unpaid");
  assert.equal(calls, PAYMENT_POLL_MAX_ATTEMPTS);
  assert.equal(delays, PAYMENT_POLL_MAX_ATTEMPTS - 1);
});

test("polling stops immediately for failed and refunded terminal states", async () => {
  for (const paymentStatus of ["failed", "refunded"]) {
    let calls = 0;
    const result = await pollPaymentResult(
      async () => {
        calls += 1;
        return makeResult(paymentStatus);
      },
      new AbortController().signal,
      async () => assert.fail("terminal states must not be polled")
    );

    assert.equal(result.paymentStatus, paymentStatus);
    assert.equal(calls, 1);
  }
});

test("polling aborts during a wait and does not issue another request", async () => {
  const controller = new AbortController();
  let calls = 0;

  await assert.rejects(
    pollPaymentResult(
      async () => {
        calls += 1;
        return makeResult("unpaid");
      },
      controller.signal,
      async () => controller.abort()
    ),
    (error) => error.name === "AbortError"
  );
  assert.equal(calls, 1);
});

test("only backend-confirmed paid success redirects to the shop and preserves pending retry", async () => {
  const source = await readFile(
    new URL("../components/payments/PaymentReturnPage.tsx", import.meta.url),
    "utf8"
  );
  assert.match(source, /result\.paymentStatus === "paid" \? <InvoiceDownloadButton/);
  assert.match(source, /retryFailed=\{result\.paymentStatus === "failed"\}/);
  assert.match(source, /retry_payment=1/);
  assert.match(source, /result\.order\.transactionId/);
  assert.match(source, /result\.order\.deliveryInfo/);
  assert.match(source, /pageState\.result\.paymentStatus !== "paid"/);
  assert.match(source, /toast\.success\("Payment confirmed\. Opening the shop\."\)/);
  assert.match(source, /router\.replace\("\/shop"\)/);
  assert.doesNotMatch(source, /router\.replace\([^\n]*\/products\//);
});

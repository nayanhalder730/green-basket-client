import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ApiRequestError, assistantApi } from "../lib/api.ts";
import {
  appendAssistantHistory,
  getAssistantErrorMessage,
  getAssistantProductHref,
  getAssistantProductPrice,
  getIngredientAvailabilityLabel,
  prepareAssistantRequest,
  validateAssistantMessage,
} from "../lib/assistant-utils.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

function success(data) {
  return Response.json({ success: true, data });
}

async function withFetch(mock, callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

const PRODUCT = {
  id: "507f1f77bcf86cd799439011",
  name: "Green beans",
  category: "vegetables",
  description: "Fresh green beans",
  price: 4,
  discountPrice: 3.5,
  unit: "kg",
  stock: 8,
  store: {
    id: "507f1f77bcf86cd799439012",
    name: "Market One",
    slug: "market-one",
  },
};

test("assistant API posts the verified public request through the shared wrapper", async () => {
  const calls = [];
  const controller = new AbortController();
  const data = {
    reply: "Green beans work well in a quick stir-fry.",
    recommendations: [{ product: PRODUCT, reason: "A fresh vegetable option." }],
    unavailableProducts: [],
    alternatives: [],
    meals: [],
    groceryList: [],
  };

  await withFetch(
    async (url, options) => {
      calls.push({ url: String(url), options });
      return success(data);
    },
    async () => {
      assert.deepEqual(
        await assistantApi.ask(
          { message: "What can I make with green beans?", history: [] },
          controller.signal
        ),
        data
      );
    }
  );

  assert.equal(new URL(calls[0].url).pathname, "/api/ai/assistant");
  assert.equal(calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    message: "What can I make with green beans?",
    history: [],
  });
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[0].options.cache, "no-store");
  assert.equal(calls[0].options.signal, controller.signal);
});

test("assistant API preserves backend validation, limit, provider, and timeout errors", async () => {
  for (const [status, message] of [
    [400, "The assistant request is invalid."],
    [429, "Too many assistant requests."],
    [503, "The assistant is temporarily unavailable."],
    [504, "The assistant request timed out."],
  ]) {
    await withFetch(
      async () =>
        Response.json(
          { success: false, message },
          { status }
        ),
      async () => {
        await assert.rejects(
          assistantApi.ask({ message: "Help with dinner" }),
          (error) => {
            assert.ok(error instanceof ApiRequestError);
            assert.equal(error.status, status);
            assert.equal(error.message, message);
            return true;
          }
        );
      }
    );
  }
});

test("assistant API reports network failures without exposing provider details", async () => {
  await withFetch(
    async () => {
      throw new Error("private provider detail");
    },
    async () => {
      await assert.rejects(
        assistantApi.ask({ message: "Plan a grocery list" }),
        (error) => {
          assert.ok(error instanceof ApiRequestError);
          assert.equal(error.status, 0);
          assert.match(error.message, /Cannot reach GreenBasket/);
          assert.doesNotMatch(error.message, /private provider detail/);
          return true;
        }
      );
    }
  );
});

test("message validation and bounded conversation history match backend limits", () => {
  assert.equal(validateAssistantMessage("  "), "Enter a grocery question to get started.");
  assert.match(validateAssistantMessage("a".repeat(801)), /800 characters/);
  assert.equal(validateAssistantMessage("Fresh meal ideas?"), null);
  assert.throws(() => prepareAssistantRequest("x".repeat(801), []), RangeError);

  const history = Array.from({ length: 6 }, (_, index) => ({
    role: index % 2 === 0 ? "user" : "assistant",
    content: `${index}: ${"a".repeat(600)}`,
  }));
  const request = prepareAssistantRequest("Plan my meals", history);
  assert.equal(request.history.length, 6);
  assert.ok(request.history.every((entry) => entry.content.length <= 800));
  assert.ok(
    request.history.reduce((total, entry) => total + entry.content.length, 0) +
      request.message.length <=
      4000
  );

  const trimmedHistory = prepareAssistantRequest(
    "Plan my meals",
    Array.from({ length: 8 }, (_, index) => ({
      role: index % 2 === 0 ? "user" : "assistant",
      content: `${index}: ${"a".repeat(800)}`,
    }))
  ).history;
  assert.equal(trimmedHistory.length, 4);
  assert.match(trimmedHistory[0].content, /^4:/);

  const appended = appendAssistantHistory([], "Help with meals", "Try seasonal vegetables.");
  assert.deepEqual(appended, [
    { role: "user", content: "Help with meals" },
    { role: "assistant", content: "Try seasonal vegetables." },
  ]);
  assert.throws(() => prepareAssistantRequest("", []), RangeError);
});

test("catalogue links and availability labels require real returned products", () => {
  assert.equal(
    getAssistantProductHref(PRODUCT),
    "/products/507f1f77bcf86cd799439011"
  );
  assert.equal(getAssistantProductHref(null), null);
  assert.equal(getAssistantProductPrice(PRODUCT), 3.5);
  assert.equal(
    getAssistantProductPrice({ ...PRODUCT, discountPrice: 5 }),
    PRODUCT.price
  );
  assert.equal(
    getIngredientAvailabilityLabel("available", PRODUCT),
    "Available"
  );
  assert.equal(
    getIngredientAvailabilityLabel("out_of_stock", PRODUCT),
    "Out of stock"
  );
  assert.equal(
    getIngredientAvailabilityLabel("available", { ...PRODUCT, stock: 0 }),
    "Out of stock"
  );
  assert.equal(
    getIngredientAvailabilityLabel("not_listed", null),
    "Not listed in the catalogue"
  );
  assert.equal(
    getIngredientAvailabilityLabel("available", null),
    "Not listed in the catalogue"
  );
});

test("assistant errors retain rate-limit messages and provide clear retry fallbacks", () => {
  assert.equal(
    getAssistantErrorMessage(
      new ApiRequestError("Try again soon.", 429)
    ),
    "Try again soon."
  );
  assert.equal(
    getAssistantErrorMessage(
      new ApiRequestError("Service unavailable.", 503)
    ),
    "I couldn't reach the grocery assistant just now. Your question is still here. Please try again shortly."
  );
  assert.equal(
    getAssistantErrorMessage(
      new ApiRequestError("Request timed out.", 504)
    ),
    "The grocery assistant took too long to respond. Your question is still here. Please try again."
  );
  assert.match(
    getAssistantErrorMessage(new Error("private provider detail")),
    /couldn't get a response/
  );
});

test("assistant UI renders structured catalogue data and supports accessible responsive retry", () => {
  const component = read("components/storefront/StorefrontAssistant.tsx");
  const layout = read("app/(storefront)/layout.tsx");
  const frame = read("components/storefront/StorefrontFrame.tsx");

  assert.ok(layout.includes("<StorefrontFrame"));
  assert.ok(frame.includes("<StorefrontAssistant />"));
  assert.ok(component.includes("content: response.reply"));
  for (const field of [
    "response.recommendations",
    "response.unavailableProducts",
    "response.alternatives",
    "response.meals",
    "response.groceryList",
  ]) {
    assert.ok(component.includes(field), `${field} should be rendered`);
  }
  assert.ok(component.includes("ingredient.quantity"));
  assert.ok(component.includes("ingredient.availability"));
  assert.ok(component.includes("ingredient.product"));
  assert.ok(component.includes("formatProductPrice"));
  assert.ok(component.includes("product.store?.name"));
  assert.ok(component.includes("max-sm:"));
  assert.ok(component.includes("h-[100dvh]"));
  assert.ok(component.includes('role="log"'));
  assert.ok(component.includes('role="alert"'));
  assert.ok(component.includes("isSubmittingRef.current"));
  assert.ok(component.includes("Retry message"));
  assert.ok(component.includes("requestControllerRef.current?.abort()"));
});

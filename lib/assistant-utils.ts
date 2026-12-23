import type {
  AssistantHistoryMessage,
  AssistantProduct,
  AssistantRequest,
} from "./assistant-types";

export const ASSISTANT_MESSAGE_LIMIT = 800;
export const ASSISTANT_HISTORY_LIMIT = 6;
export const ASSISTANT_HISTORY_ITEM_LIMIT = 800;
export const ASSISTANT_CONTEXT_LIMIT = 4000;

export function validateAssistantMessage(message: string): string | null {
  const normalized = message.trim();
  if (!normalized) return "Enter a grocery question to get started.";
  if (normalized.length > ASSISTANT_MESSAGE_LIMIT) {
    return `Keep your message to ${ASSISTANT_MESSAGE_LIMIT} characters or fewer.`;
  }
  return null;
}

export function prepareAssistantRequest(
  message: string,
  history: readonly AssistantHistoryMessage[]
): AssistantRequest {
  const normalizedMessage = message.trim();
  const validationMessage = validateAssistantMessage(normalizedMessage);
  if (validationMessage) throw new RangeError(validationMessage);

  const boundedHistory = history
    .filter(
      (entry) =>
        (entry.role === "user" || entry.role === "assistant") &&
        typeof entry.content === "string" &&
        entry.content.trim().length > 0
    )
    .slice(-ASSISTANT_HISTORY_LIMIT)
    .map((entry) => ({
      role: entry.role,
      content: entry.content.slice(0, ASSISTANT_HISTORY_ITEM_LIMIT),
    }));

  while (
    boundedHistory.length > 0 &&
    boundedHistory.reduce((total, entry) => total + entry.content.length, 0) +
      normalizedMessage.length >
      ASSISTANT_CONTEXT_LIMIT
  ) {
    boundedHistory.shift();
  }

  return {
    message: normalizedMessage,
    ...(boundedHistory.length > 0 ? { history: boundedHistory } : {}),
  };
}

export function appendAssistantHistory(
  history: readonly AssistantHistoryMessage[],
  userMessage: string,
  assistantReply: string
): AssistantHistoryMessage[] {
  const boundedHistory = [
    ...history,
    {
      role: "user" as const,
      content: userMessage.slice(0, ASSISTANT_HISTORY_ITEM_LIMIT),
    },
    {
      role: "assistant" as const,
      content: assistantReply.slice(0, ASSISTANT_HISTORY_ITEM_LIMIT),
    },
  ].slice(-ASSISTANT_HISTORY_LIMIT);

  while (
    boundedHistory.length > 0 &&
    boundedHistory.reduce((total, entry) => total + entry.content.length, 0) >
      ASSISTANT_CONTEXT_LIMIT
  ) {
    boundedHistory.shift();
  }

  return boundedHistory;
}

export function getAssistantProductHref(
  product: AssistantProduct | null
): string | null {
  return product ? `/products/${encodeURIComponent(product.id)}` : null;
}

export function getAssistantProductPrice(product: AssistantProduct): number {
  return product.discountPrice !== null &&
    Number.isFinite(product.discountPrice) &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price
    ? product.discountPrice
    : product.price;
}

export function getIngredientAvailabilityLabel(
  availability: "available" | "out_of_stock" | "not_listed",
  product: AssistantProduct | null
): string {
  if (availability === "not_listed" || !product) {
    return "Not listed in the catalogue";
  }
  if (availability === "out_of_stock" || product.stock <= 0) {
    return "Out of stock";
  }
  return "Available";
}

export function getAssistantErrorMessage(error: unknown): string {
  if (
    error instanceof Error &&
    error.name === "ApiRequestError" &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    if (error.status === 429) {
      return (
        error.message ||
        "The assistant is receiving too many requests. Please try again shortly."
      );
    }
    if (error.status === 503) {
      return "I couldn't reach the grocery assistant just now. Your question is still here. Please try again shortly.";
    }
    if (error.status === 504) {
      return "The grocery assistant took too long to respond. Your question is still here. Please try again.";
    }
    if (error.status === 0) {
      return error.message;
    }
    return error.message || "We couldn't get a response. Please try again.";
  }
  if (error instanceof Error && error.name === "AbortError") {
    return "This request was cancelled. You can retry your message.";
  }
  return "We couldn't get a response. Please try again.";
}

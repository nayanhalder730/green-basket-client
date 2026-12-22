"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { assistantApi } from "@/lib/api";
import {
  appendAssistantHistory,
  getAssistantErrorMessage,
  getAssistantProductHref,
  getAssistantProductPrice,
  getIngredientAvailabilityLabel,
  prepareAssistantRequest,
  validateAssistantMessage,
} from "@/lib/assistant-utils";
import type {
  AssistantHistoryMessage,
  AssistantIngredient,
  AssistantProduct,
  AssistantResponseData,
} from "@/lib/assistant-types";
import { formatCategory, formatProductPrice } from "@/lib/catalog-utils";

type ChatMessage =
  | {
      id: string;
      role: "user";
      content: string;
      status: "pending" | "sent" | "failed";
    }
  | {
      id: string;
      role: "assistant";
      content: string;
      data?: AssistantResponseData;
    };

interface FailedMessage {
  id: string;
  content: string;
  error: string;
}

const SUGGESTED_QUESTIONS = [
  "What vegetables are good for a quick dinner?",
  "Suggest alternatives to an out-of-stock staple",
  "Help me plan a balanced weekly grocery list",
];

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello. I can help with grocery questions, meal ideas, and products from the GreenBasket catalogue. Product details and availability below come from the catalogue; please check the product page for the latest information.",
};

export function StorefrontAssistant() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedMessage, setFailedMessage] = useState<FailedMessage | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<AssistantHistoryMessage[]>([]);
  const requestControllerRef = useRef<AbortController | null>(null);
  const isSubmittingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (conversation) conversation.scrollTop = conversation.scrollHeight;
  }, [failedMessage, isSubmitting, messages]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) requestControllerRef.current?.abort();
    setOpen(nextOpen);
  }

  async function submitMessage(content: string, existingMessageId?: string) {
    if (isSubmittingRef.current) return;
    const normalized = content.trim();
    const validationMessage = validateAssistantMessage(normalized);
    if (validationMessage) {
      setInputError(validationMessage);
      return;
    }

    const messageId = existingMessageId ?? crypto.randomUUID();
    if (existingMessageId) {
      setMessages((current) =>
        current.map((message) =>
          message.id === existingMessageId && message.role === "user"
            ? { ...message, status: "pending" as const }
            : message
        )
      );
    } else {
      setMessages((current) => [
        ...current,
        { id: messageId, role: "user", content: normalized, status: "pending" },
      ]);
    }

    setDraft("");
    setInputError(null);
    setFailedMessage(null);
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    const controller = new AbortController();
    requestControllerRef.current = controller;
    try {
      const request = prepareAssistantRequest(normalized, historyRef.current);
      const response = await assistantApi.ask(request, controller.signal);
      if (!isMountedRef.current) return;

      setMessages((current) => [
        ...current.map((message) =>
          message.id === messageId && message.role === "user"
            ? { ...message, status: "sent" as const }
            : message
        ),
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response.reply,
          data: response,
        },
      ]);
      historyRef.current = appendAssistantHistory(
        historyRef.current,
        normalized,
        response.reply
      );
    } catch (error) {
      if (!isMountedRef.current) return;
      const errorMessage = controller.signal.aborted
        ? "This request was cancelled. You can retry your message."
        : getAssistantErrorMessage(error);
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId && message.role === "user"
            ? { ...message, status: "failed" as const }
            : message
        )
      );
      setFailedMessage({ id: messageId, content: normalized, error: errorMessage });
    } finally {
      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null;
      }
      isSubmittingRef.current = false;
      if (isMountedRef.current) setIsSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage(draft);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage(draft);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        aria-label="Ask the GreenBasket grocery assistant"
        className="fixed right-4 bottom-4 z-40 inline-flex min-h-12 items-center gap-2 border border-[#44694c] bg-[#1d4934] px-4 text-sm font-medium text-[#fbfaf6] shadow-lg transition-colors hover:bg-[#153a29] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#47724f] max-sm:right-3 max-sm:bottom-3 max-sm:min-h-11 max-sm:px-3"
      >
        <MessageCircle aria-hidden="true" className="size-4" />
        <span>Ask GreenBasket</span>
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton
        className="h-[100dvh] w-full max-w-full gap-0 rounded-none border-l border-[#d9dfd4] bg-[#faf9f4] p-0 text-[#183b2b] sm:max-w-[460px]"
      >
        <SheetHeader className="shrink-0 border-b border-[#d9dfd4] bg-[#faf9f4] px-5 py-5 pr-16">
          <div className="mb-2 flex items-center gap-2 text-[0.65rem] font-semibold tracking-[0.15em] text-[#718460] uppercase">
            <Sparkles aria-hidden="true" className="size-3.5" />
            Your grocery companion
          </div>
          <SheetTitle className="font-serif text-2xl font-semibold tracking-[-0.035em] text-[#1b3c2a]">
            Ask GreenBasket
          </SheetTitle>
          <SheetDescription className="mt-1 max-w-sm text-xs leading-5 text-[#68766a]">
            Grocery ideas grounded in the GreenBasket catalogue.
          </SheetDescription>
        </SheetHeader>

        <div
          ref={conversationRef}
          role="log"
          aria-label="Assistant conversation"
          aria-live="polite"
          aria-relevant="additions text"
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-5"
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={
                message.role === "user"
                  ? "ml-8 border border-[#d9dfd4] bg-[#eef0e8] px-3.5 py-3 text-sm leading-6 text-[#274331] sm:ml-12"
                  : "mr-3 border-l-2 border-[#8d9d7d] bg-white/70 px-3.5 py-3 text-sm leading-6 text-[#394f40]"
              }
            >
              <p className="whitespace-pre-wrap">{message.content}</p>
              {message.role === "user" && message.status === "pending" ? (
                <p className="mt-2 text-xs text-[#71806e]" aria-live="polite">
                  Waiting for a response...
                </p>
              ) : null}
              {message.role === "user" && message.status === "failed" ? (
                <p className="mt-2 text-xs text-[#98523f]">Not sent. Use retry below.</p>
              ) : null}
              {message.role === "assistant" && message.data ? (
                <AssistantResponseSections response={message.data} />
              ) : null}
            </div>
          ))}

          {messages.length === 1 ? (
            <div className="space-y-2" aria-label="Suggested grocery questions">
              <p className="text-[0.65rem] font-semibold tracking-[0.13em] text-[#788676] uppercase">
                A few things to ask
              </p>
              {SUGGESTED_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => void submitMessage(question)}
                  disabled={isSubmitting}
                  className="block w-full border border-[#d9dfd4] bg-white/70 px-3 py-2.5 text-left text-xs leading-5 text-[#395340] transition-colors hover:border-[#9aaa8e] hover:bg-[#f1f2eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f] disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>
          ) : null}

          {isSubmitting ? (
            <p
              className="flex items-center gap-2 text-xs text-[#71806e]"
              role="status"
              aria-live="polite"
            >
              <Sparkles aria-hidden="true" className="size-3.5 animate-pulse" />
              Thinking through your grocery question...
            </p>
          ) : null}

          {failedMessage ? (
            <div
              className="border border-[#ddc7b9] bg-[#f7eee8] px-3.5 py-3 text-sm text-[#784a39]"
              role="alert"
            >
              <p>{failedMessage.error}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  void submitMessage(failedMessage.content, failedMessage.id)
                }
                disabled={isSubmitting}
                className="mt-2 h-8 rounded-sm border-[#c9ad9d] bg-transparent text-xs text-[#784a39] hover:bg-[#f0e2d9]"
              >
                <RefreshCw aria-hidden="true" className="size-3.5" />
                Retry message
              </Button>
            </div>
          ) : null}
        </div>

        <form
          onSubmit={handleSubmit}
          className="shrink-0 border-t border-[#d9dfd4] bg-[#faf9f4] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5"
        >
          <label
            htmlFor="greenbasket-assistant-message"
            className="mb-2 block text-[0.65rem] font-semibold tracking-[0.12em] text-[#71806e] uppercase"
          >
            Your grocery question
          </label>
          <textarea
            id="greenbasket-assistant-message"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (inputError) setInputError(null);
            }}
            onKeyDown={handleInputKeyDown}
            maxLength={800}
            rows={2}
            disabled={isSubmitting}
            aria-invalid={inputError ? true : undefined}
            aria-describedby={
              inputError
                ? "greenbasket-assistant-hint greenbasket-assistant-error"
                : "greenbasket-assistant-hint"
            }
            placeholder="Ask about ingredients, meals, or products..."
            className="block max-h-32 min-h-16 w-full resize-y border border-[#cfd7cb] bg-white px-3 py-2.5 text-sm leading-5 text-[#243d2d] outline-none placeholder:text-[#8a9688] focus-visible:border-[#53744f] focus-visible:ring-2 focus-visible:ring-[#53744f]/20 disabled:cursor-not-allowed disabled:bg-[#f1f1eb]"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p id="greenbasket-assistant-hint" className="text-[0.65rem] text-[#788676]">
              {draft.trim().length}/800 | Enter to send, Shift+Enter for a new line
            </p>
            <Button
              type="submit"
              disabled={isSubmitting || !draft.trim()}
              className="h-9 rounded-sm bg-[#1d4934] px-3 text-white hover:bg-[#153a29]"
            >
              {isSubmitting ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-white/50 border-t-white" />
                  Sending
                </>
              ) : (
                <>
                  <Send aria-hidden="true" className="size-3.5" />
                  Send
                </>
              )}
            </Button>
          </div>
          {inputError ? (
            <p
              id="greenbasket-assistant-error"
              className="mt-2 text-xs text-[#98523f]"
              role="alert"
            >
              {inputError}
            </p>
          ) : null}
        </form>
      </SheetContent>
    </Sheet>
  );
}

function AssistantResponseSections({
  response,
}: {
  response: AssistantResponseData;
}) {
  return (
    <div className="mt-4 space-y-4">
      {response.recommendations.length > 0 ? (
        <section aria-label="Product recommendations">
          <h3 className="mb-2 text-[0.65rem] font-semibold tracking-[0.12em] text-[#71806e] uppercase">
            From the catalogue
          </h3>
          <div className="space-y-2">
            {response.recommendations.map(({ product, reason }) => (
              <AssistantProductCard
                key={product.id}
                product={product}
                note={reason}
              />
            ))}
          </div>
        </section>
      ) : null}

      {response.unavailableProducts.length > 0 ? (
        <section aria-label="Unavailable products">
          <h3 className="mb-2 text-[0.65rem] font-semibold tracking-[0.12em] text-[#98523f] uppercase">
            Currently unavailable
          </h3>
          <div className="space-y-2">
            {response.unavailableProducts.map((product) => (
              <AssistantProductCard
                key={product.id}
                product={product}
                unavailable
              />
            ))}
          </div>
        </section>
      ) : null}

      {response.alternatives.length > 0 ? (
        <section aria-label="Available alternatives">
          <h3 className="mb-2 text-[0.65rem] font-semibold tracking-[0.12em] text-[#71806e] uppercase">
            Alternatives to try
          </h3>
          <div className="space-y-2">
            {response.alternatives.map((alternative) => (
              <article
                key={`${alternative.unavailableProduct.id}-${alternative.product.id}`}
                className="border border-[#d9dfd4] bg-[#f4f5ef] px-3 py-3"
              >
                <p className="text-xs text-[#6f7d70]">
                  Instead of {alternative.unavailableProduct.name}
                </p>
                <AssistantProductCard
                  product={alternative.product}
                  note={alternative.reason}
                />
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {response.meals.length > 0 ? (
        <section aria-label="Meal suggestions">
          <h3 className="mb-2 text-[0.65rem] font-semibold tracking-[0.12em] text-[#71806e] uppercase">
            Meal ideas
          </h3>
          <div className="space-y-3">
            {response.meals.map((meal, index) => (
              <article
                key={`${meal.name}-${index}`}
                className="border-t border-[#d9dfd4] pt-2"
              >
                <h4 className="font-serif text-base font-semibold text-[#274331]">
                  {meal.name}
                </h4>
                <p className="mt-1 text-xs leading-5 text-[#68766a]">
                  {meal.description}
                </p>
                <IngredientList ingredients={meal.ingredients} />
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {response.groceryList.length > 0 ? (
        <section aria-label="Grocery list">
          <h3 className="mb-2 text-[0.65rem] font-semibold tracking-[0.12em] text-[#71806e] uppercase">
            Grocery list
          </h3>
          <IngredientList ingredients={response.groceryList} />
        </section>
      ) : null}
    </div>
  );
}

function AssistantProductCard({
  product,
  note,
  unavailable = false,
}: {
  product: AssistantProduct;
  note?: string;
  unavailable?: boolean;
}) {
  const href = getAssistantProductHref(product);
  const discounted =
    product.discountPrice !== null &&
    Number.isFinite(product.discountPrice) &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price;
  const isAvailable = !unavailable && product.stock > 0;

  return (
    <article className="border border-[#d9dfd4] bg-[#fbfaf6] px-3 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.63rem] font-semibold tracking-[0.1em] text-[#778274] uppercase">
            {formatCategory(product.category)}
          </p>
          <h4 className="mt-1 font-serif text-base font-semibold leading-5 text-[#233b2d]">
            {href ? (
              <Link
                href={href}
                className="underline decoration-[#aab8a2] underline-offset-2 hover:text-[#527344] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
              >
                {product.name}
              </Link>
            ) : (
              product.name
            )}
          </h4>
          <p className="mt-1 text-xs text-[#6f7d70]">
            {product.store?.name || "Store information unavailable"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums text-[#1d4934]">
            {formatProductPrice(getAssistantProductPrice(product))}
          </p>
          {discounted ? (
            <p className="text-[0.68rem] tabular-nums text-[#788676] line-through">
              {formatProductPrice(product.price)}
            </p>
          ) : null}
          <p className="mt-1 text-[0.68rem] text-[#68766a]">per {product.unit}</p>
        </div>
      </div>
      <p
        className={`mt-2 text-xs ${
          isAvailable ? "text-[#50724b]" : "text-[#98523f]"
        }`}
      >
        {isAvailable
          ? `In stock (${product.stock} ${product.unit})`
          : "Currently unavailable"}
      </p>
      {note ? <p className="mt-2 text-xs leading-5 text-[#68766a]">{note}</p> : null}
      {href ? (
        <Link
          href={href}
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#1d4934] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
        >
          View product details <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      ) : null}
    </article>
  );
}

function IngredientList({
  ingredients,
}: {
  ingredients: AssistantIngredient[];
}) {
  return (
    <ul className="mt-2 divide-y divide-[#e2e5dc]">
      {ingredients.map((ingredient, index) => {
        const href = getAssistantProductHref(ingredient.product);
        const status = getIngredientAvailabilityLabel(
          ingredient.availability,
          ingredient.product
        );
        return (
          <li
            key={`${ingredient.name}-${index}`}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-xs"
          >
            <div className="min-w-0">
              <span className="font-medium text-[#394f40]">{ingredient.name}</span>
              {ingredient.quantity ? (
                <span className="ml-1.5 text-[#68766a]">{ingredient.quantity}</span>
              ) : null}
              {ingredient.product ? (
                <p className="mt-0.5 text-[0.68rem] text-[#788676]">
                  {href ? (
                    <Link href={href} className="underline underline-offset-2">
                      {ingredient.product.name}
                    </Link>
                  ) : (
                    ingredient.product.name
                  )}
                </p>
              ) : null}
            </div>
            <span
              className={
                status === "Available"
                  ? "shrink-0 text-[#50724b]"
                  : "shrink-0 text-[#98523f]"
              }
            >
              {status}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

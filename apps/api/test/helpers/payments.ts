import { createHmac } from "node:crypto";
import { TEST_WEBHOOK_SECRET } from "./app.js";

/**
 * Hand-written fake events in the shape of the provider's order webhooks. Only the fields the API
 * reads, plus a few unrelated ones to show they are ignored. No real provider payloads.
 */
export function fakeOrderEvent(input: {
  eventName?: string;
  orderId: string | number;
  status?: string;
  variantId?: string | number;
  intentId?: string;
  total?: number;
  testMode?: boolean;
}): Record<string, unknown> {
  return {
    meta: {
      event_name: input.eventName ?? "order_created",
      test_mode: input.testMode ?? true,
      ...(input.intentId === undefined ? {} : { custom_data: { intent_id: input.intentId } }),
    },
    data: {
      type: "orders",
      id: String(input.orderId),
      attributes: {
        status: input.status ?? "paid",
        currency: "USD",
        total: input.total ?? 1999,
        user_name: "Fake Buyer Person",
        user_email: "fake.buyer@example.invalid",
        first_order_item: { variant_id: input.variantId ?? 900001, product_name: "Fake product" },
      },
    },
  };
}

/** Every string or number in a payload (4+ characters), to prove none of it reaches a log. */
export function payloadValues(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") {
    const text = String(value);
    return text.length >= 4 ? [text] : [];
  }
  if (value && typeof value === "object") return Object.values(value).flatMap(payloadValues);
  return [];
}

export function signBody(body: string, secret = TEST_WEBHOOK_SECRET): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

/** Builds a signed webhook request for `app.request`. */
export function signedWebhook(event: unknown, options: { signature?: string | null; rawBody?: string } = {}) {
  const body = options.rawBody ?? JSON.stringify(event);
  const signature = options.signature === undefined ? signBody(body) : options.signature;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (signature !== null) headers["X-Signature"] = signature;
  return { method: "POST", body, headers };
}

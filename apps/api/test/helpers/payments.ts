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
}): Record<string, unknown> {
  return {
    meta: {
      event_name: input.eventName ?? "order_created",
      test_mode: true,
      ...(input.intentId === undefined ? {} : { custom_data: { intent_id: input.intentId } }),
    },
    data: {
      type: "orders",
      id: String(input.orderId),
      attributes: {
        status: input.status ?? "paid",
        currency: "USD",
        total: 1000,
        first_order_item: { variant_id: input.variantId ?? 900001, product_name: "Fake product" },
      },
    },
  };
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

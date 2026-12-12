import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { CheckoutIntentRef, CheckoutProductRef, ParseResult, PaymentProvider } from "./provider.js";

export const SIGNATURE_HEADER = "X-Signature";
const HEX_SHA256 = /^[0-9a-f]{64}$/;

const id = z.union([z.string().min(1).max(128), z.number().int().nonnegative()]).transform(String);

/** Only the fields we use. Unknown fields are allowed and dropped. */
const orderEventSchema = z.object({
  meta: z.object({
    event_name: z.enum(["order_created", "order_refunded"]),
    custom_data: z
      .object({ intent_id: z.string().max(128).optional() })
      .nullish(),
  }),
  data: z.object({
    type: z.literal("orders"),
    id,
    attributes: z.object({
      status: z.string().min(1).max(32),
      first_order_item: z.object({ variant_id: id }).nullish(),
    }),
  }),
});

const envelopeSchema = z.object({
  meta: z.object({ event_name: z.string().min(1).max(64), test_mode: z.boolean().optional() }),
  // Where the provider puts test_mode is unverified, so both locations count.
  data: z.object({ attributes: z.object({ test_mode: z.boolean().optional() }).nullish() }).nullish(),
});

export interface LemonSqueezyOptions {
  webhookSecret: string;
  /** e.g. https://<store>.lemonsqueezy.com/checkout/buy */
  checkoutBaseUrl: string;
}

/**
 * Lemon Squeezy webhook scheme: `X-Signature` is the lowercase hex HMAC-SHA256 of the raw body,
 * keyed with the webhook signing secret. There is no timestamp in the signature, so replay
 * protection relies on unique event records (see webhook_events.event_key).
 */
export class LemonSqueezyProvider implements PaymentProvider {
  readonly name = "lemonsqueezy";
  readonly #secret: Buffer;
  readonly #checkoutBaseUrl: string;

  constructor(options: LemonSqueezyOptions) {
    this.#secret = Buffer.from(options.webhookSecret, "utf8");
    this.#checkoutBaseUrl = options.checkoutBaseUrl.replace(/\/+$/, "");
  }

  verifySignature(rawBody: Uint8Array, headers: Headers): boolean {
    const given = headers.get(SIGNATURE_HEADER);
    if (!given || !HEX_SHA256.test(given)) {
      return false;
    }
    const expected = createHmac("sha256", this.#secret).update(rawBody).digest();
    const provided = Buffer.from(given, "hex");
    // Both are 32 bytes after the format check; the length test keeps timingSafeEqual from throwing.
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  }

  parseEvent(rawBody: Uint8Array): ParseResult {
    let json: unknown;
    try {
      json = JSON.parse(Buffer.from(rawBody).toString("utf8"));
    } catch {
      return { ok: false };
    }
    const envelope = envelopeSchema.safeParse(json);
    if (!envelope.success) {
      return { ok: false };
    }
    const eventName = envelope.data.meta.event_name;
    const testMode = envelope.data.meta.test_mode === true || envelope.data.data?.attributes?.test_mode === true;
    if (eventName !== "order_created" && eventName !== "order_refunded") {
      return { ok: true, event: { kind: "ignored", eventName, testMode } };
    }
    const parsed = orderEventSchema.safeParse(json);
    if (!parsed.success) {
      return { ok: false };
    }
    const { meta, data } = parsed.data;
    if (meta.event_name === "order_refunded") {
      return {
        ok: true,
        event: { kind: "order_refunded", eventName, testMode, providerOrderId: data.id, status: data.attributes.status },
      };
    }
    const variantId = data.attributes.first_order_item?.variant_id;
    if (variantId === undefined) {
      return { ok: false };
    }
    return {
      ok: true,
      event: {
        kind: "order_created",
        eventName,
        testMode,
        providerOrderId: data.id,
        status: data.attributes.status,
        variantId,
        intentId: meta.custom_data?.intent_id,
      },
    };
  }

  buildCheckoutUrl(intent: CheckoutIntentRef, product: CheckoutProductRef): string {
    const url = new URL(`${this.#checkoutBaseUrl}/${encodeURIComponent(product.providerVariantId)}`);
    url.searchParams.set("checkout[custom][intent_id]", intent.id);
    return url.toString();
  }
}

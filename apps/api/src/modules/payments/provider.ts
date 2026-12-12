/** The parts of a provider event the API acts on. Everything else in the payload is ignored. */
/** Fields every event carries. */
interface EventBase {
  eventName: string;
  /** True when the provider marks the event as a test-mode (sandbox) event. */
  testMode: boolean;
}

export type PaymentEvent =
  | (EventBase & {
      kind: "order_created";
      providerOrderId: string;
      /** Provider order status, e.g. "paid". Only "paid" grants ownership. */
      status: string;
      variantId: string;
      /** The checkout intent ID passed through as custom data, if any. Not trusted until looked up. */
      intentId: string | undefined;
    })
  | (EventBase & {
      kind: "order_refunded";
      providerOrderId: string;
      status: string;
    })
  | (EventBase & { kind: "ignored" });

export type ParseResult = { ok: true; event: PaymentEvent } | { ok: false };

export interface CheckoutIntentRef {
  id: string;
}

export interface CheckoutProductRef {
  providerVariantId: string;
}

/**
 * A payment provider adapter. The webhook route calls `verifySignature` on the exact raw bytes
 * before anything parses them, then `parseEvent`.
 */
export interface PaymentProvider {
  /** Stable short name stored on orders and in event keys, e.g. "lemonsqueezy". */
  readonly name: string;
  verifySignature(rawBody: Uint8Array, headers: Headers): boolean;
  parseEvent(rawBody: Uint8Array): ParseResult;
  /** Checkout URL that carries only the intent ID as custom data. */
  buildCheckoutUrl(intent: CheckoutIntentRef, product: CheckoutProductRef): string;
}

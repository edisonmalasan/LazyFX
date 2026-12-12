import { describe, expect, it } from "vitest";
import { LemonSqueezyProvider } from "../../src/modules/payments/lemonsqueezy.js";
import { TEST_WEBHOOK_SECRET } from "../helpers/app.js";
import { fakeOrderEvent, signBody } from "../helpers/payments.js";

const provider = new LemonSqueezyProvider({ webhookSecret: TEST_WEBHOOK_SECRET, checkoutBaseUrl: "https://checkout.test.invalid/buy/" });
const bytes = (s: string) => new TextEncoder().encode(s);
const headers = (signature?: string) => new Headers(signature === undefined ? {} : { "X-Signature": signature });

const body = JSON.stringify(fakeOrderEvent({ orderId: 1001, intentId: "6f1c2b9e-1111-4222-8333-944455556666" }));

describe("Lemon Squeezy signature check", () => {
  it("accepts the HMAC-SHA256 of the exact raw body", () => {
    expect(provider.verifySignature(bytes(body), headers(signBody(body)))).toBe(true);
  });

  it("AC9: rejects a missing signature", () => {
    expect(provider.verifySignature(bytes(body), headers())).toBe(false);
  });

  it("AC9: rejects a signature made with another secret", () => {
    expect(provider.verifySignature(bytes(body), headers(signBody(body, "another-fake-secret-000000")))).toBe(false);
  });

  it("rejects a signature of the wrong length without throwing", () => {
    const sig = signBody(body);
    expect(provider.verifySignature(bytes(body), headers(sig.slice(0, 62)))).toBe(false);
    expect(provider.verifySignature(bytes(body), headers(`${sig}00`))).toBe(false);
    expect(provider.verifySignature(bytes(body), headers(""))).toBe(false);
  });

  it("rejects a non-hex signature without throwing", () => {
    expect(provider.verifySignature(bytes(body), headers("z".repeat(64)))).toBe(false);
    expect(provider.verifySignature(bytes(body), headers(Buffer.from(signBody(body), "hex").toString("base64")))).toBe(false);
    expect(provider.verifySignature(bytes(body), headers(signBody(body).toUpperCase()))).toBe(false);
  });

  it("rejects a signature over a re-serialized body", () => {
    const pretty = JSON.stringify(JSON.parse(body), null, 2);
    expect(provider.verifySignature(bytes(pretty), headers(signBody(body)))).toBe(false);
  });
});

describe("Lemon Squeezy event parsing", () => {
  it("maps a paid order to the fields we use", () => {
    expect(provider.parseEvent(bytes(body))).toEqual({
      ok: true,
      event: {
        kind: "order_created",
        eventName: "order_created",
        testMode: true,
        providerOrderId: "1001",
        status: "paid",
        variantId: "900001",
        intentId: "6f1c2b9e-1111-4222-8333-944455556666",
      },
    });
  });

  it("maps a refund", () => {
    const refund = JSON.stringify(fakeOrderEvent({ eventName: "order_refunded", orderId: "1001", status: "refunded" }));
    expect(provider.parseEvent(bytes(refund))).toEqual({
      ok: true,
      event: { kind: "order_refunded", eventName: "order_refunded", testMode: true, providerOrderId: "1001", status: "refunded" },
    });
  });

  it("reads test_mode, defaulting to false", () => {
    const live = JSON.stringify(fakeOrderEvent({ orderId: 1, testMode: false }));
    const parsed = provider.parseEvent(bytes(live));
    expect(parsed.ok && parsed.event.testMode).toBe(false);
  });

  it("treats data.attributes.test_mode as test mode too", () => {
    const event = fakeOrderEvent({ orderId: 1, testMode: false });
    (event.data as { attributes: Record<string, unknown> }).attributes.test_mode = true;
    const parsed = provider.parseEvent(bytes(JSON.stringify(event)));
    expect(parsed.ok && parsed.event.testMode).toBe(true);
  });

  it("acknowledges other events as ignored", () => {
    const other = JSON.stringify({ meta: { event_name: "subscription_created" }, data: {} });
    expect(provider.parseEvent(bytes(other))).toEqual({ ok: true, event: { kind: "ignored", eventName: "subscription_created", testMode: false } });
  });

  it.each([
    ["not JSON", "{nope"],
    ["no meta", JSON.stringify({ data: {} })],
    ["order without id", JSON.stringify({ meta: { event_name: "order_created" }, data: { type: "orders", attributes: { status: "paid" } } })],
    ["order without variant", JSON.stringify({ meta: { event_name: "order_created" }, data: { type: "orders", id: "1", attributes: { status: "paid" } } })],
    ["wrong data type", JSON.stringify({ ...fakeOrderEvent({ orderId: 1 }), data: { type: "subscriptions", id: "1", attributes: { status: "paid" } } })],
  ])("AC9: schema failure (%s) → not ok", (_name, raw) => {
    expect(provider.parseEvent(bytes(raw)).ok).toBe(false);
  });
});

describe("Lemon Squeezy checkout URL", () => {
  it("AC8: carries only the intent ID as custom data", () => {
    const url = new URL(provider.buildCheckoutUrl({ id: "6f1c2b9e-1111-4222-8333-944455556666" }, { providerVariantId: "900001" }));
    expect(url.origin + url.pathname).toBe("https://checkout.test.invalid/buy/900001");
    expect([...url.searchParams.entries()]).toEqual([["checkout[custom][intent_id]", "6f1c2b9e-1111-4222-8333-944455556666"]]);
  });
});

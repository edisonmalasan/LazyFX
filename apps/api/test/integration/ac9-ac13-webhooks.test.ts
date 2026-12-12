import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedProducts } from "../../src/db/seed.js";
import { buildTestApp, testConfig, TEST_WEBHOOK_SECRET } from "../helpers/app.js";
import { FakeKeygen } from "../helpers/fake-keygen.js";
import { fakeOrderEvent, signBody, signedWebhook } from "../helpers/payments.js";
import { integrationDb, resetTables } from "./db.js";

const { db, url } = integrationDb();
afterAll(() => db.destroy());

const WEBHOOK = "/v1/webhooks/payments";
const TABLES = ["webhook_events", "orders", "entitlements", "audit_events"] as const;

let keygen: FakeKeygen;
let built: ReturnType<typeof buildTestApp>;
let accountId: string;
let productId: string;

beforeEach(async () => {
  await resetTables(db);
  await seedProducts(db);
  keygen = new FakeKeygen();
  built = buildTestApp({ db, config: testConfig({}, url), licenses: keygen });
  accountId = (await db.insertInto("accounts").values({ issuer: "https://auth.test.invalid", subject: "subject-webhooks" }).returning("id").executeTakeFirstOrThrow()).id;
  productId = (await db.selectFrom("products").select("id").where("slug", "=", "sample-plugin-alpha").executeTakeFirstOrThrow()).id;
});

async function newIntent(expiresAt = new Date(Date.now() + 3600_000)): Promise<string> {
  const row = await db
    .insertInto("checkout_intents")
    .values({ account_id: accountId, product_id: productId, expires_at: expiresAt })
    .returning("id")
    .executeTakeFirstOrThrow();
  return row.id;
}

const send = async (event: unknown, options?: Parameters<typeof signedWebhook>[1]) => built.app.request(WEBHOOK, signedWebhook(event, options));

async function counts() {
  const result: Record<string, number> = {};
  for (const table of TABLES) {
    result[table] = Number((await db.selectFrom(table).select((eb) => eb.fn.countAll().as("n")).executeTakeFirstOrThrow()).n);
  }
  return result;
}

const empty = { webhook_events: 0, orders: 0, entitlements: 0, audit_events: 0 };

describe("AC9 rejects unverified or malformed webhooks", () => {
  const event = () => fakeOrderEvent({ orderId: 5001, intentId: "6f1c2b9e-1111-4222-8333-944455556666" });

  it.each([
    ["missing signature", null],
    ["wrong signature", signBody("something else")],
    ["signature made with another secret", undefined],
    ["signature of wrong length", "abcd"],
    ["non-hex signature", "g".repeat(64)],
  ])("AC9: %s → 401, nothing changes, security event logged without payload", async (name, signature) => {
    const body = JSON.stringify(event());
    const sig = name === "signature made with another secret" ? signBody(body, `${TEST_WEBHOOK_SECRET}-other`) : signature;
    const res = await send(event(), { signature: sig ?? null, rawBody: body });
    expect(res.status).toBe(401);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    expect(await counts()).toEqual(empty);
    expect(keygen.calls).toEqual({ find: 0, create: 0, suspend: 0 });
    const log = built.logs.text();
    expect(log).toContain('"event":"webhook.rejected"');
    expect(log).toContain('"reason":"bad_signature"');
    expect(log).not.toContain("5001");
    expect(log).not.toContain(TEST_WEBHOOK_SECRET);
  });

  it("AC9: a signature over a re-serialized body → 401", async () => {
    const compact = JSON.stringify(event());
    const pretty = JSON.stringify(event(), null, 2);
    const res = await send(undefined, { rawBody: pretty, signature: signBody(compact) });
    expect(res.status).toBe(401);
    expect(await counts()).toEqual(empty);
  });

  it.each([
    ["not JSON", "{not json"],
    ["order without variant", JSON.stringify({ meta: { event_name: "order_created" }, data: { type: "orders", id: "5001", attributes: { status: "paid" } } })],
    ["missing meta", JSON.stringify({ data: { type: "orders", id: "5001" } })],
  ])("AC9: correctly signed body that fails the schema (%s) → 422, nothing changes, security event logged", async (_name, raw) => {
    const res = await send(undefined, { rawBody: raw });
    expect(res.status).toBe(422);
    expect(await counts()).toEqual(empty);
    const log = built.logs.text();
    expect(log).toContain('"reason":"invalid_payload"');
    expect(log).not.toContain("5001");
  });

  it("AC9: a body over 256 KB → 413 before the signature is checked", async () => {
    const raw = JSON.stringify({ ...event(), padding: "x".repeat(256 * 1024) });
    const res = await built.app.request(WEBHOOK, {
      method: "POST",
      body: raw,
      headers: { "Content-Type": "application/json", "Content-Length": String(raw.length), "X-Signature": signBody(raw) },
    });
    expect(res.status).toBe(413);
    expect(await counts()).toEqual(empty);
  });
});

describe("AC10 provisions a paid order once", () => {
  it("AC10: a paid order for a known intent records the order, one entitlement keyed by account, and one Keygen license", async () => {
    const intentId = await newIntent();
    const res = await send(fakeOrderEvent({ orderId: 6001, intentId }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true });

    const order = await db.selectFrom("orders").selectAll().executeTakeFirstOrThrow();
    expect(order).toMatchObject({ provider: "lemonsqueezy", provider_order_id: "6001", intent_id: intentId, account_id: accountId, status: "paid" });
    const entitlements = await db.selectFrom("entitlements").selectAll().execute();
    expect(entitlements).toHaveLength(1);
    expect(entitlements[0]).toMatchObject({ account_id: accountId, order_id: order.id, product_id: productId, status: "active" });

    expect(keygen.licenses.size).toBe(1);
    const license = [...keygen.licenses.values()][0];
    expect(license).toMatchObject({ entitlementId: entitlements[0]?.id, policyId: "00000000-0000-4000-8000-00000000a001" });
    expect(entitlements[0]?.keygen_license_id).toBe(license?.id);
    expect(keygen.calls.find).toBe(1);

    const event = await db.selectFrom("webhook_events").selectAll().executeTakeFirstOrThrow();
    expect(event).toMatchObject({ event_key: "lemonsqueezy:6001:order_created", outcome: "granted" });
    const audit = await db.selectFrom("audit_events").select("kind").orderBy("created_at").execute();
    expect(audit.map((a) => a.kind).sort()).toEqual(["entitlement.license_provisioned", "order.granted"]);
    expect(built.logs.text()).toContain('"event":"license.provisioned"');
  });

  it("AC10: an expired intent still grants, because the payment already happened", async () => {
    const intentId = await newIntent(new Date(Date.now() - 3600_000));
    expect((await send(fakeOrderEvent({ orderId: 6002, intentId }))).status).toBe(200);
    expect(await db.selectFrom("entitlements").select("status").executeTakeFirstOrThrow()).toEqual({ status: "active" });
  });

  it("AC10: an unpaid order event is acknowledged and grants nothing", async () => {
    const intentId = await newIntent();
    expect((await send(fakeOrderEvent({ orderId: 6003, intentId, status: "pending" }))).status).toBe(200);
    expect(await counts()).toEqual({ ...empty, webhook_events: 1 });
    expect(keygen.calls.create).toBe(0);
  });

  it("AC10: when Keygen fails the webhook answers 503 and the provider's retry finishes provisioning without duplicates", async () => {
    const intentId = await newIntent();
    keygen.failCreates = 1;
    const first = await send(fakeOrderEvent({ orderId: 6004, intentId }));
    expect(first.status).toBe(503);
    expect(await db.selectFrom("entitlements").select(["status", "keygen_license_id"]).executeTakeFirstOrThrow()).toEqual({
      status: "pending_license",
      keygen_license_id: null,
    });
    expect(keygen.licenses.size).toBe(0);

    const retry = await send(fakeOrderEvent({ orderId: 6004, intentId }));
    expect(retry.status).toBe(200);
    expect(await counts()).toMatchObject({ webhook_events: 1, orders: 1, entitlements: 1 });
    expect(await db.selectFrom("entitlements").select("status").executeTakeFirstOrThrow()).toEqual({ status: "active" });
    expect(keygen.licenses.size).toBe(1);
  });

  it("AC10: a license created before a lost response is found by its entitlement metadata on retry, not created again", async () => {
    const intentId = await newIntent();
    keygen.failAfterCreate = 1;
    expect((await send(fakeOrderEvent({ orderId: 6005, intentId }))).status).toBe(503);
    expect(keygen.licenses.size).toBe(1);

    expect((await send(fakeOrderEvent({ orderId: 6005, intentId }))).status).toBe(200);
    expect(keygen.licenses.size).toBe(1);
    expect(keygen.calls.create).toBe(1);
    const ent = await db.selectFrom("entitlements").select(["status", "keygen_license_id"]).executeTakeFirstOrThrow();
    expect(ent).toEqual({ status: "active", keygen_license_id: [...keygen.licenses.keys()][0] });
  });
});

describe("AC11 duplicate deliveries", () => {
  it("AC11: the same paid-order event delivered again → one order, one entitlement, one license", async () => {
    const intentId = await newIntent();
    const event = fakeOrderEvent({ orderId: 7001, intentId });
    expect((await send(event)).status).toBe(200);
    expect((await send(event)).status).toBe(200);
    expect((await send(event)).status).toBe(200);
    expect(await counts()).toMatchObject({ webhook_events: 1, orders: 1, entitlements: 1 });
    expect(keygen.licenses.size).toBe(1);
    expect(keygen.calls.create).toBe(1);
  });

  it("AC11: the same paid-order event delivered concurrently → one order, one entitlement, one license", async () => {
    const intentId = await newIntent();
    keygen.createDelayMs = 50;
    const event = fakeOrderEvent({ orderId: 7002, intentId });
    const responses = await Promise.all(Array.from({ length: 6 }, () => send(event)));
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    expect(await counts()).toMatchObject({ webhook_events: 1, orders: 1, entitlements: 1 });
    expect(keygen.licenses.size).toBe(1);
    expect(keygen.calls.create).toBe(1);
    expect(await db.selectFrom("entitlements").select("status").executeTakeFirstOrThrow()).toEqual({ status: "active" });
  });

  it("AC11: concurrent deliveries after a Keygen failure still converge on one license", async () => {
    const intentId = await newIntent();
    keygen.failAfterCreate = 1;
    const event = fakeOrderEvent({ orderId: 7003, intentId });
    expect((await send(event)).status).toBe(503);
    const responses = await Promise.all(Array.from({ length: 4 }, () => send(event)));
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(keygen.licenses.size).toBe(1);
    expect(await counts()).toMatchObject({ orders: 1, entitlements: 1 });
  });
});

describe("AC12 refunds", () => {
  async function provisioned(orderId: number) {
    const intentId = await newIntent();
    expect((await send(fakeOrderEvent({ orderId, intentId }))).status).toBe(200);
    return db.selectFrom("entitlements").selectAll().executeTakeFirstOrThrow();
  }
  const refund = (orderId: number, status = "refunded") => fakeOrderEvent({ eventName: "order_refunded", orderId, status });

  it("AC12: a refund revokes ownership, suspends the license and is audited", async () => {
    const ent = await provisioned(8001);
    const res = await send(refund(8001));
    expect(res.status).toBe(200);

    const after = await db.selectFrom("entitlements").selectAll().where("id", "=", ent.id).executeTakeFirstOrThrow();
    expect(after.status).toBe("revoked");
    expect(after.license_suspended_at).not.toBeNull();
    expect(keygen.licenses.get(ent.keygen_license_id ?? "")?.suspended).toBe(true);
    expect(await db.selectFrom("orders").select("status").executeTakeFirstOrThrow()).toEqual({ status: "refunded" });
    const kinds = (await db.selectFrom("audit_events").select("kind").where("order_id", "=", ent.order_id).execute()).map((a) => a.kind);
    expect(kinds).toEqual(expect.arrayContaining(["order.refunded", "entitlement.revoked", "entitlement.license_suspended"]));
    expect(built.logs.text()).toContain('"event":"license.suspended"');

    // Redelivery changes nothing and suspends nothing again.
    expect((await send(refund(8001))).status).toBe(200);
    expect(keygen.calls.suspend).toBe(1);
    expect((await counts()).webhook_events).toBe(2);
  });

  it("AC12: if suspension fails, ownership is already revoked and the retry suspends the license", async () => {
    const ent = await provisioned(8002);
    keygen.failSuspends = 1;
    expect((await send(refund(8002))).status).toBe(503);
    const mid = await db.selectFrom("entitlements").select(["status", "license_suspended_at"]).where("id", "=", ent.id).executeTakeFirstOrThrow();
    expect(mid).toEqual({ status: "revoked", license_suspended_at: null });

    expect((await send(refund(8002))).status).toBe(200);
    expect(keygen.licenses.get(ent.keygen_license_id ?? "")?.suspended).toBe(true);
  });

  it("AC12: a refund before the order is known → 503 so the provider retries; nothing is recorded", async () => {
    expect((await send(refund(8003))).status).toBe(503);
    expect(await counts()).toEqual(empty);
  });

  it("AC12: a partial refund keeps ownership and is held for review", async () => {
    const ent = await provisioned(8004);
    expect((await send(refund(8004, "partial_refund"))).status).toBe(200);
    expect(await db.selectFrom("entitlements").select("status").where("id", "=", ent.id).executeTakeFirstOrThrow()).toEqual({ status: "active" });
    expect(await db.selectFrom("webhook_events").select("outcome").where("event_name", "=", "order_refunded").executeTakeFirstOrThrow()).toEqual({
      outcome: "needs_review",
    });
    expect(keygen.calls.suspend).toBe(0);
  });
});

describe("AC13 unknown intents", () => {
  it.each([
    ["an intent ID that does not exist", "6f1c2b9e-1111-4222-8333-944455556666"],
    ["no intent ID", undefined],
    ["a malformed intent ID", "not-a-uuid"],
  ])("AC13: a paid order with %s is recorded for review and grants nothing", async (_name, intentId) => {
    const res = await send(fakeOrderEvent({ orderId: 9001, ...(intentId === undefined ? {} : { intentId }) }));
    expect(res.status).toBe(200);
    const order = await db.selectFrom("orders").selectAll().executeTakeFirstOrThrow();
    expect(order).toMatchObject({ provider_order_id: "9001", status: "needs_review", account_id: null, intent_id: null });
    expect(await counts()).toEqual({ webhook_events: 1, orders: 1, entitlements: 0, audit_events: 1 });
    expect(await db.selectFrom("audit_events").select("kind").executeTakeFirstOrThrow()).toEqual({ kind: "order.needs_review" });
    expect(keygen.calls).toEqual({ find: 0, create: 0, suspend: 0 });

    // A redelivery stays a single review record.
    expect((await send(fakeOrderEvent({ orderId: 9001, ...(intentId === undefined ? {} : { intentId }) }))).status).toBe(200);
    expect(await counts()).toEqual({ webhook_events: 1, orders: 1, entitlements: 0, audit_events: 1 });
  });

  it("AC13: a known intent with a different product's variant is held for review", async () => {
    const intentId = await newIntent();
    expect((await send(fakeOrderEvent({ orderId: 9002, intentId, variantId: 900002 }))).status).toBe(200);
    expect(await db.selectFrom("orders").select(["status", "account_id"]).executeTakeFirstOrThrow()).toEqual({ status: "needs_review", account_id: accountId });
    expect((await counts()).entitlements).toBe(0);
    expect(keygen.calls.create).toBe(0);
  });
});

describe("other events", () => {
  it("acknowledges an unhandled event type without recording anything", async () => {
    expect((await send({ meta: { event_name: "subscription_created" }, data: {} })).status).toBe(200);
    expect(await counts()).toEqual(empty);
  });
});

import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedProducts } from "../../src/db/seed.js";
import { buildTestApp, testConfig } from "../helpers/app.js";
import { createTestIssuer } from "../helpers/tokens.js";
import { integrationDb, resetTables } from "./db.js";

const { db, url } = integrationDb();
const issuer = await createTestIssuer();
const now = new Date(Date.UTC(2026, 5, 1, 12, 0, 0));
const { app } = buildTestApp({ db, config: testConfig({}, url), jwks: issuer.jwks, clock: () => now });

beforeEach(async () => {
  await resetTables(db);
  await seedProducts(db);
});
afterAll(() => db.destroy());

const checkout = async (body: unknown, subject: string | null = "subject-ac8") =>
  app.request("/v1/checkouts", {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      ...(subject === null ? {} : { Authorization: `Bearer ${await issuer.token(subject)}` }),
    },
  });

const count = async (table: "checkout_intents" | "accounts") =>
  Number((await db.selectFrom(table).select((eb) => eb.fn.countAll().as("n")).executeTakeFirstOrThrow()).n);

describe("AC8 checkout", () => {
  it("AC8: a signed-in customer starting a checkout for an active product gets an intent for their account and a URL carrying only the intent ID", async () => {
    const res = await checkout({ productSlug: "sample-plugin-alpha" });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { intentId: string; checkoutUrl: string; expiresAt: string };
    expect(Object.keys(body).sort()).toEqual(["checkoutUrl", "expiresAt", "intentId"]);

    const intent = await db.selectFrom("checkout_intents").selectAll().where("id", "=", body.intentId).executeTakeFirstOrThrow();
    const account = await db.selectFrom("accounts").select("id").where("subject", "=", "subject-ac8").executeTakeFirstOrThrow();
    const product = await db.selectFrom("products").select("id").where("slug", "=", "sample-plugin-alpha").executeTakeFirstOrThrow();
    expect(intent.account_id).toBe(account.id);
    expect(intent.product_id).toBe(product.id);
    expect(intent.expires_at.toISOString()).toBe(new Date(now.getTime() + 24 * 3600_000).toISOString());
    expect(body.expiresAt).toBe(intent.expires_at.toISOString());

    const checkoutUrl = new URL(body.checkoutUrl);
    expect(checkoutUrl.origin + checkoutUrl.pathname).toBe("https://checkout.test.invalid/buy/900001");
    expect([...checkoutUrl.searchParams.entries()]).toEqual([["checkout[custom][intent_id]", body.intentId]]);
    expect(body.checkoutUrl).not.toContain(account.id);
  });

  it("AC8: checkout without a token → 401 and no intent", async () => {
    const res = await checkout({ productSlug: "sample-plugin-alpha" }, null);
    expect(res.status).toBe(401);
    expect(await count("checkout_intents")).toBe(0);
  });

  it("AC8: an inactive product → 404 and no intent", async () => {
    const res = await checkout({ productSlug: "sample-plugin-beta" });
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    expect(await count("checkout_intents")).toBe(0);
  });

  it("AC8: an unknown product → 404 and no intent", async () => {
    expect((await checkout({ productSlug: "no-such-plugin" })).status).toBe(404);
    expect(await count("checkout_intents")).toBe(0);
  });

  it.each([
    ["missing slug", {}],
    ["bad slug", { productSlug: "../Etc" }],
    ["client-supplied account ID", { productSlug: "sample-plugin-alpha", accountId: "6f1c2b9e-1111-4222-8333-944455556666" }],
  ])("AC8: %s → 422 and no intent", async (_name, body) => {
    const res = await checkout(body);
    expect(res.status).toBe(422);
    expect(await count("checkout_intents")).toBe(0);
  });

  it("AC8: checkouts are rate limited per account", async () => {
    const limited = buildTestApp({ db, config: testConfig({ RATE_LIMIT_CHECKOUT_MAX: "2" }, url), jwks: issuer.jwks, clock: () => now }).app;
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${await issuer.token("subject-ac8-limit")}` };
    const send = () => limited.request("/v1/checkouts", { method: "POST", headers, body: JSON.stringify({ productSlug: "sample-plugin-alpha" }) });
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).not.toBeNull();
  });
});

import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PostgresRateLimitStore } from "../../src/http/rate-limit.js";
import { buildTestApp, testConfig } from "../helpers/app.js";
import { createTestIssuer } from "../helpers/tokens.js";
import { integrationDb, resetTables } from "./db.js";

const { db, url } = integrationDb();
const issuer = await createTestIssuer();
beforeEach(() => resetTables(db));
afterAll(() => db.destroy());

// 10 seconds into a 60 second window.
const fixedClock = () => new Date(Date.UTC(2026, 0, 1, 12, 0, 10));
const config = testConfig({ RATE_LIMIT_ACCOUNT_MAX: "3", RATE_LIMIT_PUBLIC_MAX: "2", RATE_LIMIT_WINDOW_SECONDS: "60" }, url);

describe("AC6 rate limits", () => {
  it("AC6: an account over the /v1/me limit gets 429 with Retry-After", async () => {
    const { app } = buildTestApp({ db, config, jwks: issuer.jwks, clock: fixedClock });
    const headers = { Authorization: `Bearer ${await issuer.token("subject-ac6")}` };
    for (let i = 0; i < 3; i++) {
      expect((await app.request("/v1/me", { headers })).status).toBe(200);
    }
    const res = await app.request("/v1/me", { headers });
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("50");
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");

    // Another account is counted separately.
    const other = await app.request("/v1/me", { headers: { Authorization: `Bearer ${await issuer.token("subject-ac6-b")}` } });
    expect(other.status).toBe(200);
  });

  it("AC6: an IP over the sign-in limit gets 429 on /v1/me before any token check", async () => {
    const ipConfig = testConfig({ RATE_LIMIT_SIGNIN_IP_MAX: "2", RATE_LIMIT_WINDOW_SECONDS: "60" }, url);
    const { app } = buildTestApp({ db, config: ipConfig, jwks: issuer.jwks, clock: fixedClock });
    expect((await app.request("/v1/me")).status).toBe(401);
    expect((await app.request("/v1/me", { headers: { Authorization: "Bearer not.a.token" } })).status).toBe(401);
    const res = await app.request("/v1/me");
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("50");
    // A valid token from the same IP is limited too, and no account is created.
    const valid = await app.request("/v1/me", { headers: { Authorization: `Bearer ${await issuer.token("subject-ip")}` } });
    expect(valid.status).toBe(429);
    expect(await db.selectFrom("accounts").selectAll().execute()).toHaveLength(0);
  });

  it("AC6: an IP over the public limit gets 429 with Retry-After on /v1/health", async () => {
    const { app } = buildTestApp({ db, config, clock: fixedClock });
    expect((await app.request("/v1/health")).status).toBe(200);
    expect((await app.request("/v1/health")).status).toBe(200);
    const res = await app.request("/v1/health");
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("AC6: the Postgres counter is atomic under concurrency and stores no raw identity", async () => {
    const store = new PostgresRateLimitStore(db);
    const window = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));
    const counts = await Promise.all(Array.from({ length: 20 }, () => store.hit("account:hash", window)));
    expect(counts.sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));

    const { app } = buildTestApp({ db, config, clock: fixedClock });
    await app.request("/v1/health");
    const keys = await db.selectFrom("rate_limits").select("key").execute();
    expect(keys.map((k) => k.key).join(" ")).not.toContain("192.0.2.10");
  });
});

import { createRemoteJWKSet } from "jose";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { startFailingJwksServer, UNREACHABLE_JWKS_URL } from "../helpers/jwks-server.js";
import { PROBLEM_CONTENT_TYPE } from "../../src/http/problem.js";
import { buildTestApp, testConfig } from "../helpers/app.js";
import { createTestIssuer } from "../helpers/tokens.js";
import { integrationDb, resetTables } from "./db.js";

const { db, url } = integrationDb();
const issuer = await createTestIssuer();
const { app, logs } = buildTestApp({ db, config: testConfig({}, url), jwks: issuer.jwks });

const countAccounts = async () =>
  Number((await db.selectFrom("accounts").select((eb) => eb.fn.countAll().as("n")).executeTakeFirstOrThrow()).n);

const me = (token?: string) => app.request("/v1/me", token === undefined ? {} : { headers: { Authorization: `Bearer ${token}` } });

beforeEach(() => resetTables(db));
afterAll(() => db.destroy());

describe("AC1 rejects bad tokens", () => {
  const cases: [string, () => Promise<string | undefined>][] = [
    ["missing token", () => Promise.resolve(undefined)],
    ["expired token", () => issuer.expired("subject-ac1")],
    ["wrong signature", () => issuer.wrongSignature("subject-ac1")],
    ["wrong issuer", () => issuer.wrongIssuer("subject-ac1")],
    ["wrong audience", () => issuer.wrongAudience("subject-ac1")],
    ["HS256 token", () => issuer.hs256("subject-ac1")],
    ["alg none token", () => Promise.resolve(issuer.algNone("subject-ac1"))],
  ];

  it.each(cases)("AC1: %s → 401 problem details and no account row", async (_name, makeToken) => {
    const token = await makeToken();
    const res = await me(token);
    expect(res.status).toBe(401);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(res.headers.get("WWW-Authenticate")).toMatch(/^Bearer/);
    expect(await res.json()).toMatchObject({ type: "about:blank", title: "Unauthorized", status: 401 });
    expect(await countAccounts()).toBe(0);

    const log = logs.text();
    expect(log).toContain('"event":"auth.rejected"');
    if (token) {
      for (const part of token.split(".").filter((p) => p.length > 8)) {
        expect(log).not.toContain(part);
      }
    }
  });
});

describe("AC1 key source failures", () => {
  const callWith = async (jwksUrl: string) => {
    const remote = createRemoteJWKSet(new URL(jwksUrl), { timeoutDuration: 2000 });
    const built = buildTestApp({ db, config: testConfig({}, url), jwks: remote });
    const res = await built.app.request("/v1/me", { headers: { Authorization: `Bearer ${await issuer.token("subject-jwks")}` } });
    return { res, logs: built.logs };
  };

  it("AC1: JWKS endpoint returning 500 -> 503 problem details and no account row", async () => {
    const server = await startFailingJwksServer(500);
    try {
      const { res, logs } = await callWith(server.url);
      expect(res.status).toBe(503);
      expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
      expect(await res.json()).toMatchObject({ title: "Service Unavailable", status: 503 });
      expect(logs.text()).toContain('"event":"auth.unavailable"');
      expect(await countAccounts()).toBe(0);
    } finally {
      await server.close();
    }
  });

  it("AC1: unreachable JWKS endpoint -> 503 problem details and no account row", async () => {
    const { res } = await callWith(UNREACHABLE_JWKS_URL);
    expect(res.status).toBe(503);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(await countAccounts()).toBe(0);
  });
});

describe("AC2 creates one account per subject", () => {
  it("AC2: two calls with a valid token for a new subject return the same account and store one row", async () => {
    const token = await issuer.token("subject-ac2-sequential");
    const first = await me(token);
    const second = await me(token);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const a = (await first.json()) as { id: string; createdAt: string };
    const b = (await second.json()) as { id: string; createdAt: string };
    expect(a).toEqual(b);
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Object.keys(a).sort()).toEqual(["createdAt", "id"]);
    expect(await countAccounts()).toBe(1);
  });

  it("AC2: concurrent first calls for a new subject create exactly one row", async () => {
    const token = await issuer.token("subject-ac2-concurrent");
    const responses = await Promise.all(Array.from({ length: 8 }, async () => me(token)));
    const bodies = await Promise.all(responses.map(async (r) => ({ status: r.status, body: (await r.json()) as { id: string } })));
    expect(bodies.every((r) => r.status === 200)).toBe(true);
    expect(new Set(bodies.map((r) => r.body.id)).size).toBe(1);
    expect(await countAccounts()).toBe(1);
  });

  it("AC2: different subjects get different accounts", async () => {
    const a = (await (await me(await issuer.token("subject-a"))).json()) as { id: string };
    const b = (await (await me(await issuer.token("subject-b"))).json()) as { id: string };
    expect(a.id).not.toBe(b.id);
    expect(await countAccounts()).toBe(2);
  });
});

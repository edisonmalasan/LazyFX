import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedProducts } from "../../src/db/seed.js";
import { buildTestApp, testConfig } from "../helpers/app.js";
import { FakeKeygen } from "../helpers/fake-keygen.js";
import { createTestIssuer } from "../helpers/tokens.js";
import { integrationDb, resetTables } from "./db.js";
import { FP_A, FP_B, ownProduct, type Owned } from "./devices-fixture.js";

const { db, url } = integrationDb();
const issuer = await createTestIssuer();
const now = new Date(Date.UTC(2026, 5, 1, 12, 0, 0));
let keygen = new FakeKeygen();
let app = buildTestApp({ db, config: testConfig({}, url), jwks: issuer.jwks, clock: () => now, licenses: keygen.client }).app;

beforeEach(async () => {
  await resetTables(db);
  await seedProducts(db);
  keygen = new FakeKeygen();
  keygen.now = () => now;
  app = buildTestApp({ db, config: testConfig({}, url), jwks: issuer.jwks, clock: () => now, licenses: keygen.client }).app;
});
afterAll(() => db.destroy());

async function call(method: string, path: string, subject: string, body?: unknown) {
  const headers: Record<string, string> = { Authorization: `Bearer ${await issuer.token(subject)}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return app.request(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

const routes = [
  ["activate", "POST", "activation", { fingerprint: FP_B, platform: "macos-arm64", name: "Intruder Mac" }],
  ["deactivate", "DELETE", "activation", undefined],
  ["offline file", "POST", "machine-file", { fingerprint: FP_A }],
] as const;

/** Everything a device route could change, to prove a refused call changed nothing. */
async function snapshot() {
  const rows = await db.selectFrom("device_activations").selectAll().orderBy("id").execute();
  const auditCount = (await db.selectFrom("audit_events").select((eb) => eb.fn.countAll().as("n")).executeTakeFirstOrThrow()).n;
  const ents = await db.selectFrom("entitlements").select(["id", "status", "updated_at"]).orderBy("id").execute();
  return JSON.stringify({ rows, auditCount: Number(auditCount), ents, machines: [...keygen.machines.values()] });
}

describe("AC19 object-level authorization", () => {
  let victim: Owned;

  beforeEach(async () => {
    victim = await ownProduct(db, keygen, "subject-ac19-victim");
    expect((await call("POST", `/v1/entitlements/${victim.entitlementId}/activation`, "subject-ac19-victim", { fingerprint: FP_A, platform: "windows-x64", name: "Victim PC" })).status).toBe(201);
    await ownProduct(db, keygen, "subject-ac19-attacker");
  });

  it.each(routes)("AC19: %s with another customer's ownership ID → 404, no Keygen call, no database change", async (_name, method, suffix, body) => {
    const before = await snapshot();
    const callsBefore = keygen.totalCalls();
    const res = await call(method, `/v1/entitlements/${victim.entitlementId}/${suffix}`, "subject-ac19-attacker", body);
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    expect(keygen.totalCalls()).toBe(callsBefore);
    expect(await snapshot()).toBe(before);
  });

  it.each(routes)("AC19: %s with an unknown ownership ID → the same 404", async (_name, method, suffix, body) => {
    const res = await call(method, `/v1/entitlements/6f1c2b9e-1111-4222-8333-944455556666/${suffix}`, "subject-ac19-attacker", body);
    expect(res.status).toBe(404);
    expect(((await res.json()) as { detail: string }).detail).toBe("No owned product with that ID.");
  });

  it.each(routes)("AC19: %s with a non-UUID ID → 422 without database error details", async (_name, method, suffix, body) => {
    const before = await snapshot();
    const res = await call(method, `/v1/entitlements/1%27%20or%201=1/${suffix}`, "subject-ac19-attacker", body);
    expect(res.status).toBe(422);
    const text = await res.text();
    expect(text).not.toMatch(/syntax|uuid_in|postgres|select|stack/i);
    expect(await snapshot()).toBe(before);
  });

  it("AC19: the list never includes another customer's ownership", async () => {
    const res = await call("GET", "/v1/entitlements", "subject-ac19-attacker");
    const body = (await res.json()) as { data: { id: string }[] };
    expect(body.data).toHaveLength(1);
    expect(body.data.map((d) => d.id)).not.toContain(victim.entitlementId);
  });

  it("AC19: device routes without a token → 401 and nothing changes", async () => {
    const before = await snapshot();
    for (const [, method, suffix, body] of routes) {
      const res = await app.request(`/v1/entitlements/${victim.entitlementId}/${suffix}`, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      expect(res.status).toBe(401);
    }
    expect(await snapshot()).toBe(before);
  });
});

describe("AC20 revoked ownership", () => {
  it("AC20: activation of a revoked ownership is refused (403) without a Keygen call", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac20", { status: "revoked" });
    const res = await call("POST", `/v1/entitlements/${owned.entitlementId}/activation`, "subject-ac20", { fingerprint: FP_A, platform: "windows-x64", name: "PC" });
    expect(res.status).toBe(403);
    expect(keygen.totalCalls()).toBe(0);
    expect(await db.selectFrom("device_activations").selectAll().execute()).toHaveLength(0);
  });

  it("AC20: an offline file for an ownership revoked after activation is refused (403) without a Keygen call", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac20-after");
    const s = "subject-ac20-after";
    expect((await call("POST", `/v1/entitlements/${owned.entitlementId}/activation`, s, { fingerprint: FP_A, platform: "windows-x64", name: "PC" })).status).toBe(201);
    await db.updateTable("entitlements").set({ status: "revoked" }).where("id", "=", owned.entitlementId).execute();
    const before = keygen.totalCalls();
    expect((await call("POST", `/v1/entitlements/${owned.entitlementId}/machine-file`, s, { fingerprint: FP_A })).status).toBe(403);
    expect((await call("POST", `/v1/entitlements/${owned.entitlementId}/activation`, s, { fingerprint: FP_A, platform: "windows-x64", name: "PC" })).status).toBe(403);
    expect(keygen.totalCalls()).toBe(before);
    expect(await db.selectFrom("audit_events").selectAll().where("kind", "=", "device.offline_file_issued").execute()).toHaveLength(0);
  });

  it("AC20: deactivating a revoked ownership is refused (403); nothing removed, no Keygen call", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac20-deact");
    const s = "subject-ac20-deact";
    expect((await call("POST", `/v1/entitlements/${owned.entitlementId}/activation`, s, { fingerprint: FP_A, platform: "windows-x64", name: "PC" })).status).toBe(201);
    await db.updateTable("entitlements").set({ status: "revoked" }).where("id", "=", owned.entitlementId).execute();
    const before = await snapshot();
    const callsBefore = keygen.totalCalls();
    const res = await call("DELETE", `/v1/entitlements/${owned.entitlementId}/activation`, s);
    expect(res.status).toBe(403);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    expect(keygen.totalCalls()).toBe(callsBefore);
    expect(keygen.machines.size).toBe(1);
    expect(await snapshot()).toBe(before);
  });
});

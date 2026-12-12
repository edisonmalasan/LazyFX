import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedProducts } from "../../src/db/seed.js";
import { hashFingerprint } from "../../src/modules/devices/fingerprint.js";
import { buildTestApp, TEST_FINGERPRINT_PEPPER, testConfig } from "../helpers/app.js";
import type { LicenseService } from "../../src/modules/licensing/keygen.js";
import { FakeKeygen } from "../helpers/fake-keygen.js";
import { verifyMachineFile } from "../helpers/machine-file.js";
import { createTestIssuer } from "../helpers/tokens.js";
import { integrationDb, resetTables } from "./db.js";
import { FP_A, FP_B, FP_C, ownProduct } from "./devices-fixture.js";

const { db, url } = integrationDb();
const issuer = await createTestIssuer();
const DAY = 86_400_000;
const start = new Date(Date.UTC(2026, 5, 1, 12, 0, 0));
let now = start;
let keygen = new FakeKeygen();

const build = (overrides: Record<string, string> = {}) =>
  buildTestApp({
    db,
    config: testConfig({ RATE_LIMIT_DEVICE_MAX: "1000", ...overrides }, url),
    jwks: issuer.jwks,
    clock: () => now,
    licenses: currentKeygen,
  });

// Delegates to the current test's FakeKeygen, so apps built once keep working after beforeEach replaces it.
const currentKeygen: LicenseService = {
  findLicenseByEntitlement: (i) => keygen.client.findLicenseByEntitlement(i),
  createLicense: (i) => keygen.client.createLicense(i),
  suspendLicense: (id) => keygen.client.suspendLicense(id),
  findMachines: (id) => keygen.client.findMachines(id),
  createMachine: (i) => keygen.client.createMachine(i),
  deleteMachine: (id) => keygen.client.deleteMachine(id),
  checkoutMachineFile: (i) => keygen.client.checkoutMachineFile(i),
};

let { app, logs } = build();

beforeEach(async () => {
  await resetTables(db);
  await seedProducts(db);
  now = start;
  keygen = new FakeKeygen();
  keygen.now = () => now;
  ({ app, logs } = build());
});
afterAll(() => db.destroy());

const auth = async (subject: string) => ({ Authorization: `Bearer ${await issuer.token(subject)}` });

async function call(method: string, path: string, subject: string, body?: unknown, target = app) {
  const headers: Record<string, string> = { ...(await auth(subject)) };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return target.request(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
const device = (fingerprint: string, name = "Studio PC") => ({ fingerprint, platform: "windows-x64", name });
const activate = (id: string, subject: string, fp = FP_A, target = app) => call("POST", `/v1/entitlements/${id}/activation`, subject, device(fp), target);
const deactivate = (id: string, subject: string, target = app) => call("DELETE", `/v1/entitlements/${id}/activation`, subject, undefined, target);
const machineFile = (id: string, subject: string, fp = FP_A, target = app) =>
  call("POST", `/v1/entitlements/${id}/machine-file`, subject, { fingerprint: fp }, target);

const activations = (entitlementId: string) =>
  db.selectFrom("device_activations").selectAll().where("entitlement_id", "=", entitlementId).orderBy("activated_at").execute();
const audits = (kind: string) => db.selectFrom("audit_events").selectAll().where("kind", "=", kind).execute();

describe("AC14 list owned products", () => {
  it("AC14: a customer sees only their own non-revoked ownership rows, with product and active device but no fingerprint", async () => {
    const mine = await ownProduct(db, keygen, "subject-ac14");
    const revoked = await ownProduct(db, keygen, "subject-ac14", { status: "revoked" });
    const pending = await ownProduct(db, keygen, "subject-ac14", { status: "pending_license" });
    const other = await ownProduct(db, keygen, "subject-ac14-other");
    expect((await activate(mine.entitlementId, "subject-ac14")).status).toBe(201);
    expect((await activate(other.entitlementId, "subject-ac14-other", FP_B)).status).toBe(201);

    const res = await call("GET", "/v1/entitlements", "subject-ac14");
    expect(res.status).toBe(200);
    const text = await res.text();
    const body = JSON.parse(text) as { data: { id: string; status: string; product: { slug: string; name: string }; device: unknown }[] };
    const ids = body.data.map((d) => d.id).sort();
    expect(ids).toEqual([mine.entitlementId, pending.entitlementId].sort());
    expect(ids).not.toContain(revoked.entitlementId);
    expect(ids).not.toContain(other.entitlementId);

    const active = body.data.find((d) => d.id === mine.entitlementId);
    expect(active).toMatchObject({
      status: "active",
      product: { slug: "sample-plugin-alpha", name: "Sample Plugin Alpha (fake)" },
      device: { activatedAt: start.toISOString(), platform: "windows-x64", name: "Studio PC" },
    });
    expect(body.data.find((d) => d.id === pending.entitlementId)).toMatchObject({ status: "pending_license", device: null });
    expect(text).not.toContain(FP_A);
    expect(text).not.toContain(hashFingerprint(TEST_FINGERPRINT_PEPPER, FP_A));
    expect(text).not.toContain(mine.licenseId);
  });

  it("AC14: a customer with nothing owned gets an empty list; no token gets 401", async () => {
    await ownProduct(db, keygen, "subject-ac14-owner");
    const res = await call("GET", "/v1/entitlements", "subject-ac14-empty");
    expect(await res.json()).toEqual({ data: [] });
    expect((await app.request("/v1/entitlements")).status).toBe(401);
  });
});

describe("AC15 activation", () => {
  it("AC15: activating an owned product with no device creates one Keygen machine bound to the license and audits it", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac15");
    const res = await activate(owned.entitlementId, "subject-ac15");
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ activatedAt: start.toISOString(), platform: "windows-x64", name: "Studio PC" });

    const machines = keygen.machinesFor(owned.licenseId ?? "");
    expect(machines).toHaveLength(1);
    expect(machines[0]).toMatchObject({ fingerprint: FP_A, platform: "windows-x64", name: "Studio PC" });
    expect(keygen.machines.size).toBe(1);

    const rows = await activations(owned.entitlementId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      account_id: owned.accountId,
      keygen_machine_id: machines[0]?.id,
      fingerprint_hash: hashFingerprint(TEST_FINGERPRINT_PEPPER, FP_A),
      deactivated_at: null,
    });
    expect(rows[0]?.fingerprint_hash).not.toContain(FP_A);

    const audit = await audits("device.activated");
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ account_id: owned.accountId, entitlement_id: owned.entitlementId });
    expect(audit[0]?.details).toEqual({ licenseId: owned.licenseId, machineId: machines[0]?.id });
    expect(JSON.stringify(audit[0]?.details)).not.toContain(FP_A);
    expect(logs.text()).not.toContain(FP_A);
  });

  it("AC15: repeating the activation with the same fingerprint is idempotent (200, no second machine, no second audit)", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac15-idem");
    expect((await activate(owned.entitlementId, "subject-ac15-idem")).status).toBe(201);
    const callsBefore = keygen.totalCalls();
    const again = await activate(owned.entitlementId, "subject-ac15-idem");
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ activatedAt: start.toISOString() });
    expect(keygen.totalCalls()).toBe(callsBefore);
    expect(keygen.machines.size).toBe(1);
    expect(await activations(owned.entitlementId)).toHaveLength(1);
    expect(await audits("device.activated")).toHaveLength(1);
  });

  it("AC15: a Keygen failure during activation leaves no active row, and the retry works", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac15-fail");
    keygen.failMachineCreates = 1;
    const failed = await activate(owned.entitlementId, "subject-ac15-fail");
    expect(failed.status).toBe(503);
    expect(failed.headers.get("Content-Type")).toBe("application/problem+json");
    expect(await activations(owned.entitlementId)).toHaveLength(0);
    expect(await audits("device.activated")).toHaveLength(0);

    expect((await activate(owned.entitlementId, "subject-ac15-fail")).status).toBe(201);
    expect(keygen.machinesFor(owned.licenseId ?? "")).toHaveLength(1);
  });

  it("AC15: a machine Keygen created before the response was lost is adopted on retry with the same fingerprint", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac15-lost");
    keygen.failAfterMachineCreate = 1;
    expect((await activate(owned.entitlementId, "subject-ac15-lost")).status).toBe(503);
    expect(keygen.machines.size).toBe(1);
    expect(await activations(owned.entitlementId)).toHaveLength(0);

    const createsBefore = keygen.calls.createMachine;
    expect((await activate(owned.entitlementId, "subject-ac15-lost")).status).toBe(201);
    expect(keygen.calls.createMachine).toBe(createsBefore);
    const [machine] = keygen.machinesFor(owned.licenseId ?? "");
    expect((await activations(owned.entitlementId))[0]?.keygen_machine_id).toBe(machine?.id);
  });

  it("AC15: an unrecorded machine with another fingerprint is removed before the new device is activated", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac15-orphan");
    keygen.failAfterMachineCreate = 1;
    expect((await activate(owned.entitlementId, "subject-ac15-orphan", FP_A)).status).toBe(503);
    expect((await activate(owned.entitlementId, "subject-ac15-orphan", FP_B)).status).toBe(201);
    const machines = keygen.machinesFor(owned.licenseId ?? "");
    expect(machines.map((m) => m.fingerprint)).toEqual([FP_B]);
  });

  it("AC15: two concurrent activations with different fingerprints produce exactly one machine and one active row", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac15-race");
    keygen.machineCreateDelayMs = 150;
    keygen.maxMachines = 10; // Prove our lock, not Keygen's limit, prevents the second machine.
    const results = await Promise.all([
      activate(owned.entitlementId, "subject-ac15-race", FP_A),
      activate(owned.entitlementId, "subject-ac15-race", FP_B),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(keygen.machinesFor(owned.licenseId ?? "")).toHaveLength(1);
    expect(keygen.calls.createMachine).toBe(1);
    expect((await activations(owned.entitlementId)).filter((r) => r.deactivated_at === null)).toHaveLength(1);
  });

  it.each([
    ["missing fingerprint", { platform: "windows-x64", name: "PC" }],
    ["short fingerprint", device("abc")],
    ["fingerprint with unsafe characters", device("fa00000000000000<script>0000000a")],
    ["overlong fingerprint", device("a".repeat(129))],
    ["bad platform", { ...device(FP_A), platform: "Windows XP; drop" }],
    ["overlong name", device(FP_A, "n".repeat(65))],
    ["name with control characters", device(FP_A, "PC\u0000")],
    ["extra field", { ...device(FP_A), accountId: "6f1c2b9e-1111-4222-8333-944455556666" }],
  ])("AC15: %s → 422 and nothing created", async (_name, body) => {
    const owned = await ownProduct(db, keygen, "subject-ac15-422");
    const res = await call("POST", `/v1/entitlements/${owned.entitlementId}/activation`, "subject-ac15-422", body);
    expect(res.status).toBe(422);
    expect(keygen.totalCalls()).toBe(0);
    expect(await activations(owned.entitlementId)).toHaveLength(0);
  });

  it("AC15: a product whose license is not provisioned yet → 409 and no Keygen call", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac15-pending", { status: "pending_license" });
    expect((await activate(owned.entitlementId, "subject-ac15-pending")).status).toBe(409);
    expect(keygen.totalCalls()).toBe(0);
  });
});

describe("AC16 second device", () => {
  it("AC16: activating a second fingerprint while a device is active → 409 and no machine created", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac16");
    expect((await activate(owned.entitlementId, "subject-ac16", FP_A)).status).toBe(201);
    const createsBefore = keygen.calls.createMachine;
    const res = await activate(owned.entitlementId, "subject-ac16", FP_B);
    expect(res.status).toBe(409);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    expect(keygen.calls.createMachine).toBe(createsBefore);
    expect(keygen.machinesFor(owned.licenseId ?? "").map((m) => m.fingerprint)).toEqual([FP_A]);
    expect(await activations(owned.entitlementId)).toHaveLength(1);
  });
});

describe("AC17 transfers", () => {
  it("AC17: under the limit, deactivation removes the machine, counts the transfer and audits it; the new device can then activate", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac17");
    expect((await activate(owned.entitlementId, "subject-ac17", FP_A)).status).toBe(201);
    const [machine] = keygen.machinesFor(owned.licenseId ?? "");
    now = new Date(start.getTime() + 3600_000);

    const res = await deactivate(owned.entitlementId, "subject-ac17");
    expect(res.status).toBe(204);
    expect(keygen.machines.size).toBe(0);
    const [row] = await activations(owned.entitlementId);
    expect(row?.deactivated_at?.toISOString()).toBe(now.toISOString());
    const audit = await audits("device.transferred");
    expect(audit).toHaveLength(1);
    expect(audit[0]?.details).toEqual({ machineId: machine?.id });

    expect((await activate(owned.entitlementId, "subject-ac17", FP_B)).status).toBe(201);
    expect(keygen.machinesFor(owned.licenseId ?? "").map((m) => m.fingerprint)).toEqual([FP_B]);
  });

  it("AC17: at the limit (2 per 30 days) → 429 with Retry-After until the oldest transfer leaves the window, and nothing is removed", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac17-limit");
    const id = owned.entitlementId;
    const s = "subject-ac17-limit";
    expect((await activate(id, s, FP_A)).status).toBe(201);
    now = new Date(start.getTime() + 1 * DAY);
    const firstTransfer = now;
    expect((await deactivate(id, s)).status).toBe(204);
    expect((await activate(id, s, FP_B)).status).toBe(201);
    now = new Date(start.getTime() + 2 * DAY);
    expect((await deactivate(id, s)).status).toBe(204);
    expect((await activate(id, s, FP_C)).status).toBe(201);

    now = new Date(start.getTime() + 3 * DAY);
    const deletesBefore = keygen.calls.deleteMachine;
    const limited = await deactivate(id, s);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Content-Type")).toBe("application/problem+json");
    const expected = (firstTransfer.getTime() + 30 * DAY - now.getTime()) / 1000;
    expect(Number(limited.headers.get("Retry-After"))).toBe(expected);
    expect(keygen.calls.deleteMachine).toBe(deletesBefore);
    expect(keygen.machinesFor(owned.licenseId ?? "").map((m) => m.fingerprint)).toEqual([FP_C]);
    expect((await activations(id)).filter((r) => r.deactivated_at === null)).toHaveLength(1);
    expect(await audits("device.transferred")).toHaveLength(2);
  });

  it("AC17: window boundary: one millisecond before the oldest transfer leaves the window is refused (Retry-After 1); at the boundary it succeeds", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac17-edge");
    const id = owned.entitlementId;
    const s = "subject-ac17-edge";
    await activate(id, s, FP_A);
    await deactivate(id, s); // transfer 1 at `start`
    await activate(id, s, FP_B);
    now = new Date(start.getTime() + 10 * DAY);
    await deactivate(id, s); // transfer 2
    await activate(id, s, FP_C);

    now = new Date(start.getTime() + 30 * DAY - 1);
    const early = await deactivate(id, s);
    expect(early.status).toBe(429);
    expect(early.headers.get("Retry-After")).toBe("1");

    now = new Date(start.getTime() + 30 * DAY);
    expect((await deactivate(id, s)).status).toBe(204);
    expect(await audits("device.transferred")).toHaveLength(3);
  });

  it("AC17: the limit and window follow TRANSFER_LIMIT_COUNT and TRANSFER_LIMIT_WINDOW_DAYS", async () => {
    const custom = build({ TRANSFER_LIMIT_COUNT: "1", TRANSFER_LIMIT_WINDOW_DAYS: "7" }).app;
    const owned = await ownProduct(db, keygen, "subject-ac17-config");
    const id = owned.entitlementId;
    const s = "subject-ac17-config";
    await activate(id, s, FP_A, custom);
    expect((await deactivate(id, s, custom)).status).toBe(204);
    await activate(id, s, FP_B, custom);
    const limited = await deactivate(id, s, custom);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe(String(7 * 86_400));
    now = new Date(start.getTime() + 7 * DAY);
    expect((await deactivate(id, s, custom)).status).toBe(204);
  });

  it("AC17: deactivating with no active device → 409; a Keygen failure keeps the device active and uncounted", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac17-none");
    expect((await deactivate(owned.entitlementId, "subject-ac17-none")).status).toBe(409);
    await activate(owned.entitlementId, "subject-ac17-none");
    keygen.failMachineDeletes = 1;
    expect((await deactivate(owned.entitlementId, "subject-ac17-none")).status).toBe(503);
    expect((await activations(owned.entitlementId))[0]?.deactivated_at).toBeNull();
    expect(await audits("device.transferred")).toHaveLength(0);
    expect((await deactivate(owned.entitlementId, "subject-ac17-none")).status).toBe(204);
  });

  it("AC17: a deactivating instance whose clock is behind the activation time records deactivated_at = activated_at instead of failing", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac17-skew");
    await activate(owned.entitlementId, "subject-ac17-skew");
    now = new Date(start.getTime() - 5 * 60_000);
    expect((await deactivate(owned.entitlementId, "subject-ac17-skew")).status).toBe(204);
    const [row] = await activations(owned.entitlementId);
    expect(row?.deactivated_at?.toISOString()).toBe(start.toISOString());
    expect(row?.activated_at.toISOString()).toBe(start.toISOString());
  });

  it("AC17: concurrent deactivations never exceed TRANSFER_LIMIT_COUNT and delete each active machine at most once", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac17-race");
    const id = owned.entitlementId;
    const s = "subject-ac17-race";
    keygen.machineDeleteDelayMs = 150;
    await activate(id, s, FP_A);
    expect((await deactivate(id, s)).status).toBe(204); // count = limit - 1
    await activate(id, s, FP_B);

    // Two concurrent DELETEs at limit - 1: one transfer, one 409, one Keygen delete.
    let deletesBefore = keygen.calls.deleteMachine;
    const first = await Promise.all([deactivate(id, s), deactivate(id, s)]);
    expect(first.map((r) => r.status).sort()).toEqual([204, 409]);
    expect(keygen.calls.deleteMachine - deletesBefore).toBe(1);

    // After re-activation at the limit: both refused, nothing deleted.
    await activate(id, s, FP_C);
    deletesBefore = keygen.calls.deleteMachine;
    const second = await Promise.all([deactivate(id, s), deactivate(id, s), deactivate(id, s)]);
    expect(second.map((r) => r.status)).toEqual([429, 429, 429]);
    expect(keygen.calls.deleteMachine).toBe(deletesBefore);
    expect(keygen.machinesFor(owned.licenseId ?? "").map((m) => m.fingerprint)).toEqual([FP_C]);

    const transfers = (await activations(id)).filter((r) => r.deactivated_at !== null);
    expect(transfers).toHaveLength(2);
    expect(await audits("device.transferred")).toHaveLength(2);
  });

  it("AC17: a machine already deleted in Keygen still deactivates cleanly", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac17-gone");
    await activate(owned.entitlementId, "subject-ac17-gone");
    keygen.machines.clear();
    expect((await deactivate(owned.entitlementId, "subject-ac17-gone")).status).toBe(204);
  });
});

describe("AC18 offline machine file", () => {
  it("AC18: the active device gets a signed machine file that includes the license, expires in 30 days and is bound to its fingerprint", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac18");
    await activate(owned.entitlementId, "subject-ac18", FP_A);
    const res = await machineFile(owned.entitlementId, "subject-ac18", FP_A);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { certificate: string; expiresAt: string };
    const expected = new Date(start.getTime() + 30 * DAY);
    expect(body.expiresAt).toBe(expected.toISOString());

    const verified = verifyMachineFile(body.certificate, keygen.signingKey.publicKey, { fingerprint: FP_A, now });
    expect(verified).toMatchObject({ valid: true, licenseId: owned.licenseId, licensePolicyId: owned.policyId, fingerprint: FP_A });
    expect(verified.expiry?.toISOString()).toBe(expected.toISOString());
    expect(verifyMachineFile(body.certificate, keygen.signingKey.publicKey, { fingerprint: FP_B, now }).reason).toBe("fingerprint");
    expect(
      verifyMachineFile(body.certificate, keygen.signingKey.publicKey, { fingerprint: FP_A, now: new Date(expected.getTime() + 1) }).reason,
    ).toBe("expired");

    const audit = await audits("device.offline_file_issued");
    expect(audit).toHaveLength(1);
    expect(audit[0]?.details).toMatchObject({ licenseId: owned.licenseId, expiresAt: expected.toISOString() });
    expect(logs.text()).not.toContain(body.certificate.slice(30, 90));
  });

  it("AC18: OFFLINE_FILE_TTL_DAYS sets the file lifetime", async () => {
    const custom = build({ OFFLINE_FILE_TTL_DAYS: "7" }).app;
    const owned = await ownProduct(db, keygen, "subject-ac18-ttl");
    await activate(owned.entitlementId, "subject-ac18-ttl", FP_A, custom);
    const res = await machineFile(owned.entitlementId, "subject-ac18-ttl", FP_A, custom);
    expect(((await res.json()) as { expiresAt: string }).expiresAt).toBe(new Date(start.getTime() + 7 * DAY).toISOString());
  });

  it("AC18: a fingerprint that is not the active device's → 403; no active device → 409; neither calls Keygen", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac18-fp");
    expect((await machineFile(owned.entitlementId, "subject-ac18-fp", FP_A)).status).toBe(409);
    await activate(owned.entitlementId, "subject-ac18-fp", FP_A);
    const before = keygen.calls.checkout;
    expect((await machineFile(owned.entitlementId, "subject-ac18-fp", FP_B)).status).toBe(403);
    expect(keygen.calls.checkout).toBe(before);
    expect(await audits("device.offline_file_issued")).toHaveLength(0);
  });

  it("AC18: a Keygen failure → 503 and no audit row", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac18-fail");
    await activate(owned.entitlementId, "subject-ac18-fail", FP_A);
    keygen.failCheckouts = 1;
    expect((await machineFile(owned.entitlementId, "subject-ac18-fail", FP_A)).status).toBe(503);
    expect(await audits("device.offline_file_issued")).toHaveLength(0);
  });
});

describe("device route rate limits", () => {
  it("activation, deactivation and offline files share a per-account device limit", async () => {
    const limited = build({ RATE_LIMIT_DEVICE_MAX: "2" }).app;
    const owned = await ownProduct(db, keygen, "subject-rl");
    expect((await activate(owned.entitlementId, "subject-rl", FP_A, limited)).status).toBe(201);
    expect((await activate(owned.entitlementId, "subject-rl", FP_A, limited)).status).toBe(200);
    const res = await deactivate(owned.entitlementId, "subject-rl", limited);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).not.toBeNull();
    expect((await activations(owned.entitlementId))[0]?.deactivated_at).toBeNull();
  });
});

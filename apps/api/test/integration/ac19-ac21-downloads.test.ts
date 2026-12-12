import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedProducts } from "../../src/db/seed.js";
import { buildTestApp, testConfig } from "../helpers/app.js";
import { FakeKeygen } from "../helpers/fake-keygen.js";
import { createTestIssuer } from "../helpers/tokens.js";
import { integrationDb, resetTables } from "./db.js";
import { ownProduct } from "./devices-fixture.js";

const { db, url } = integrationDb();
const issuer = await createTestIssuer();
const now = new Date(Date.UTC(2026, 5, 1, 12, 0, 0));
const keygen = new FakeKeygen();
const HOUR = 3_600_000;
const sha = (c: string) => c.repeat(64);

function appWith(overrides: Record<string, string> = {}) {
  return buildTestApp({ db, config: testConfig(overrides, url), jwks: issuer.jwks, clock: () => now, licenses: keygen.client }).app;
}
let app = appWith();

/** Fake releases for sample-plugin-alpha: an older one, the latest, an unpublished and a future one. */
async function seedReleases() {
  const product = await db.selectFrom("products").select("id").where("slug", "=", "sample-plugin-alpha").executeTakeFirstOrThrow();
  const row = (version: string, platform: string, publishedAt: Date | null, c: string) => ({
    product_id: product.id,
    version,
    platform,
    object_key: `sample-plugin-alpha/${version}/${platform}/SamplePluginAlpha-${version}-${platform}.zip`,
    sha256: sha(c),
    published_at: publishedAt,
  });
  await db
    .insertInto("releases")
    .values([
      row("1.0.0", "windows-x64", new Date(now.getTime() - 48 * HOUR), "a"),
      row("1.1.0", "windows-x64", new Date(now.getTime() - 24 * HOUR), "b"),
      row("2.0.0-draft", "windows-x64", null, "c"),
      row("3.0.0-scheduled", "windows-x64", new Date(now.getTime() + 24 * HOUR), "d"),
      row("1.1.0", "macos-arm64", new Date(now.getTime() - 24 * HOUR), "e"),
    ])
    .execute();
}

beforeEach(async () => {
  await resetTables(db);
  await seedProducts(db);
  await seedReleases();
  app = appWith();
});
afterAll(() => db.destroy());

async function download(entitlementId: string, subject: string, body: unknown = { platform: "windows-x64" }, target = app) {
  return target.request(`/v1/entitlements/${entitlementId}/downloads`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await issuer.token(subject)}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const downloadAudits = () => db.selectFrom("audit_events").selectAll().where("kind", "=", "download.issued").execute();

interface DownloadBody {
  url: string;
  expiresAt: string;
  sha256: string;
  version: string;
  platform: string;
}

describe("AC21 download links", () => {
  it("AC21: an owned product with a published release gets a signed URL that expires within 5 minutes, plus its SHA-256", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac21");
    const res = await download(owned.entitlementId, "subject-ac21");
    expect(res.status).toBe(200);
    const body = (await res.json()) as DownloadBody;
    expect(body.version).toBe("1.1.0");
    expect(body.platform).toBe("windows-x64");
    expect(body.sha256).toBe(sha("b"));
    const ttl = new Date(body.expiresAt).getTime() - now.getTime();
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(300_000);

    const signed = new URL(body.url);
    expect(signed.origin).toBe("https://storage.test.invalid");
    expect(signed.pathname).toBe("/fake-downloads/sample-plugin-alpha/1.1.0/windows-x64/SamplePluginAlpha-1.1.0-windows-x64.zip");
    expect(signed.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(signed.searchParams.get("X-Amz-Date")).toBe("20260601T120000Z");
    expect(signed.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    expect(signed.searchParams.get("response-content-disposition")).toBe('attachment; filename="SamplePluginAlpha-1.1.0-windows-x64.zip"');
    // The secret key never appears in the link.
    expect(body.url).not.toContain("fake-secret-access-key-not-real");

    const audits = await downloadAudits();
    expect(audits).toHaveLength(1);
    const release = await db.selectFrom("releases").select("id").where("version", "=", "1.1.0").where("platform", "=", "windows-x64").executeTakeFirstOrThrow();
    expect(audits[0]?.details).toEqual({ releaseId: release.id });
    expect(audits[0]?.entitlement_id).toBe(owned.entitlementId);
  });

  it("AC21: the per-platform release is chosen", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac21-mac");
    const res = await download(owned.entitlementId, "subject-ac21-mac", { platform: "macos-arm64" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as DownloadBody;
    expect(body.sha256).toBe(sha("e"));
    expect(body.platform).toBe("macos-arm64");
  });

  it("AC21: DOWNLOAD_URL_TTL_SECONDS sets a shorter link lifetime", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac21-ttl");
    const res = await download(owned.entitlementId, "subject-ac21-ttl", { platform: "windows-x64" }, appWith({ DOWNLOAD_URL_TTL_SECONDS: "60" }));
    const body = (await res.json()) as DownloadBody;
    expect(new URL(body.url).searchParams.get("X-Amz-Expires")).toBe("60");
    expect(new Date(body.expiresAt).getTime() - now.getTime()).toBe(60_000);
  });

  it("AC21: a platform with no published release → 404 problem, nothing audited", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac21-none");
    const res = await download(owned.entitlementId, "subject-ac21-none", { platform: "macos-x64" });
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    expect(((await res.json()) as { detail: string }).detail).toBe("No published release for this platform.");
    expect(await downloadAudits()).toHaveLength(0);
  });

  it("AC21: an unknown platform or an extra field → 422", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac21-422");
    expect((await download(owned.entitlementId, "subject-ac21-422", { platform: "linux-x64" })).status).toBe(422);
    expect((await download(owned.entitlementId, "subject-ac21-422", { platform: "windows-x64", objectKey: "../other" })).status).toBe(422);
    expect((await download(owned.entitlementId, "subject-ac21-422", {})).status).toBe(422);
    expect(await downloadAudits()).toHaveLength(0);
  });

  it("AC21: ownership whose license is still being provisioned can download", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac21-pending", { status: "pending_license" });
    expect((await download(owned.entitlementId, "subject-ac21-pending")).status).toBe(200);
  });

  it("AC21: download links are rate limited per account", async () => {
    const owned = await ownProduct(db, keygen, "subject-ac21-rl");
    const limited = appWith({ RATE_LIMIT_DOWNLOAD_MAX: "2" });
    expect((await download(owned.entitlementId, "subject-ac21-rl", undefined, limited)).status).toBe(200);
    expect((await download(owned.entitlementId, "subject-ac21-rl", undefined, limited)).status).toBe(200);
    const res = await download(owned.entitlementId, "subject-ac21-rl", undefined, limited);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});

describe("AC19 and AC20 on the download route", () => {
  it("AC19: another customer's ownership ID → 404 and nothing is audited", async () => {
    const victim = await ownProduct(db, keygen, "subject-dl-victim");
    await ownProduct(db, keygen, "subject-dl-attacker");
    const res = await download(victim.entitlementId, "subject-dl-attacker");
    expect(res.status).toBe(404);
    expect(((await res.json()) as { detail: string }).detail).toBe("No owned product with that ID.");
    expect(await downloadAudits()).toHaveLength(0);
  });

  it("AC19: an unknown ID gets the same 404; a non-UUID ID gets 422; no token gets 401", async () => {
    await ownProduct(db, keygen, "subject-dl-unknown");
    const unknown = await download("6f1c2b9e-1111-4222-8333-944455556666", "subject-dl-unknown");
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as { detail: string }).detail).toBe("No owned product with that ID.");
    const bad = await download("1%27%20or%201=1", "subject-dl-unknown");
    expect(bad.status).toBe(422);
    expect(await bad.text()).not.toMatch(/syntax|uuid_in|postgres|select|stack/i);
    const anonymous = await app.request("/v1/entitlements/6f1c2b9e-1111-4222-8333-944455556666/downloads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform: "windows-x64" }),
    });
    expect(anonymous.status).toBe(401);
    expect(await downloadAudits()).toHaveLength(0);
  });

  it("AC20: a revoked ownership is refused (403) and nothing is audited", async () => {
    const owned = await ownProduct(db, keygen, "subject-dl-revoked", { status: "revoked" });
    const res = await download(owned.entitlementId, "subject-dl-revoked");
    expect(res.status).toBe(403);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    expect(await downloadAudits()).toHaveLength(0);
  });
});

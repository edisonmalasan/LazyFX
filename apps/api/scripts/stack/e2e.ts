// api:e2e — the whole customer journey against the local stack (run stack:setup first). Starts the API
// in-process on a loopback port with real Postgres, Keygen CE and MinIO. Access tokens are signed by a
// throwaway key whose JWKS this script serves on 127.0.0.1 (development only). Prints PASS or FAIL per
// step and exits non-zero on any FAIL. Never prints tokens, signed URLs or secrets.
import { createHash, createHmac, createPublicKey, randomBytes, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { CreateBucketCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { serve } from "@hono/node-server";
import { createRemoteJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { createApp } from "../../src/app.js";
import { loadConfig } from "../../src/config.js";
import { createDb } from "../../src/db/client.js";
import { createLogger } from "../../src/logger.js";
import { KeygenClient } from "../../src/modules/licensing/keygen.js";
import { verifyMachineFile } from "../../test/helpers/machine-file.js";
import { env, keygen, loadState, requireLocalStack } from "./lib.js";

const DAY_MS = 86_400_000;
const PRODUCT_SLUG = "sample-plugin-alpha";
const VARIANT_ID = "900001";

class StepFailed extends Error {}
function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new StepFailed(reason);
}

const results: { name: string; ok: boolean }[] = [];
let failed = false;
async function step(name: string, run: () => Promise<void>): Promise<void> {
  if (failed) {
    process.stdout.write(`SKIP ${name}\n`);
    results.push({ name, ok: false });
    return;
  }
  try {
    await run();
    process.stdout.write(`PASS ${name}\n`);
    results.push({ name, ok: true });
  } catch (error) {
    failed = true;
    const reason = error instanceof StepFailed ? error.message : `unexpected error: ${error instanceof Error ? error.message : "unknown"}`;
    process.stdout.write(`FAIL ${name}: ${reason}\n`);
    results.push({ name, ok: false });
  }
}

/** Local issuer: a throwaway ES256 key and a JWKS endpoint on 127.0.0.1. */
async function startIssuer() {
  const { privateKey, publicKey } = await generateKeyPair("ES256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "e2e-key", alg: "ES256", use: "sig" };
  const server: Server = createServer((req, res) => {
    if (req.url === "/.well-known/jwks.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ keys: [jwk] }));
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const issuer = `http://127.0.0.1:${port}`;
  const audience = "lazyfx-api-e2e";
  const token = (subject: string) =>
    new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: "e2e-key", typ: "JWT" }).setIssuer(issuer).setAudience(audience).setSubject(subject).setIssuedAt().setExpirationTime("10m").sign(privateKey);
  return { issuer, audience, jwksUrl: `${issuer}/.well-known/jwks.json`, token, close: () => new Promise<void>((r) => server.close(() => { r(); })) };
}

async function main(): Promise<number> {
  requireLocalStack("api:e2e");
  const state = loadState();
  if (!state.keygenProductId || !state.policies?.[PRODUCT_SLUG] || !state.publicKeyHex) {
    process.stderr.write("the local stack is not set up; run `npm run api:stack:setup` first\n");
    return 1;
  }
  const policyId = state.policies[PRODUCT_SLUG];
  const keygenPublicKey = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(state.publicKeyHex, "hex").toString("base64url") }, format: "jwk" });

  const issuer = await startIssuer();
  const config = loadConfig({
    ...process.env,
    NODE_ENV: "development",
    LOG_LEVEL: process.env.E2E_LOG_LEVEL ?? "silent",
    HOST: "127.0.0.1",
    AUTH_ISSUER: issuer.issuer,
    AUTH_AUDIENCE: issuer.audience,
    AUTH_JWKS_URL: issuer.jwksUrl,
  });
  const db = createDb(config.DATABASE_URL, 5);
  const app = createApp({
    config,
    db,
    logger: createLogger(config.LOG_LEVEL),
    jwks: createRemoteJWKSet(new URL(config.AUTH_JWKS_URL)),
    clock: () => new Date(),
  });
  const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 });
  await new Promise<void>((resolve) => server.once("listening", () => { resolve(); }));
  const api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const keygenClient = new KeygenClient({ baseUrl: config.KEYGEN_URL, accountId: config.KEYGEN_ACCOUNT_ID, productToken: config.KEYGEN_PRODUCT_TOKEN, timeoutMs: 10_000 });

  const subject = `e2e-${randomUUID()}`;
  let accessToken = "";
  const call = async (method: string, path: string, body?: unknown) => {
    const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${api}${path}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: (text ? JSON.parse(text) : null) as Record<string, unknown> | null };
  };
  const webhook = async (event: unknown) => {
    const raw = JSON.stringify(event);
    const signature = createHmac("sha256", config.PAYMENT_WEBHOOK_SECRET).update(raw).digest("hex");
    const res = await fetch(`${api}/v1/webhooks/payments`, { method: "POST", headers: { "Content-Type": "application/json", "X-Signature": signature }, body: raw });
    await res.arrayBuffer();
    return res.status;
  };
  const orderEvent = (eventName: string, status: string, orderId: string, intentId: string) => ({
    meta: { event_name: eventName, test_mode: true, custom_data: { intent_id: intentId } },
    data: { type: "orders", id: orderId, attributes: { status, currency: "USD", total: 1999, user_email: "e2e.buyer@example.invalid", first_order_item: { variant_id: Number(VARIANT_ID) } } },
  });
  const fp = (tag: string) => `e2e${tag}${randomBytes(14).toString("hex")}`;
  const device = (fingerprint: string, name: string) => ({ fingerprint, platform: "windows-x64", name });

  let intentId = "";
  const orderId = `e2e-${randomUUID()}`;
  let entitlementId = "";
  let licenseId = "";
  const fpA = fp("a");
  const fpB = fp("b");
  const fpC = fp("c");

  try {
    await step("sign in (local JWKS token accepted by GET /v1/me)", async () => {
      accessToken = await issuer.token(subject);
      const res = await call("GET", "/v1/me");
      check(res.status === 200, `GET /v1/me returned ${res.status}`);
    });

    await step("checkout (POST /v1/checkouts creates an intent)", async () => {
      const res = await call("POST", "/v1/checkouts", { productSlug: PRODUCT_SLUG });
      check(res.status === 201, `returned ${res.status}`);
      intentId = String(res.json?.intentId);
      check(/^[0-9a-f-]{36}$/.test(intentId), "no intent ID");
    });

    await step("signed paid-order webhook grants ownership and a Keygen license", async () => {
      const status = await webhook(orderEvent("order_created", "paid", orderId, intentId));
      check(status === 200, `webhook returned ${status}`);
      const ent = await db.selectFrom("entitlements").select(["id", "status", "keygen_license_id"]).where("order_id", "=", db.selectFrom("orders").select("id").where("provider_order_id", "=", orderId)).executeTakeFirst();
      check(ent?.status === "active" && ent.keygen_license_id, `entitlement is ${ent?.status ?? "missing"}`);
      entitlementId = ent.id;
      licenseId = ent.keygen_license_id;
    });

    await step("webhook redelivery changes nothing (one license)", async () => {
      const status = await webhook(orderEvent("order_created", "paid", orderId, intentId));
      check(status === 200, `redelivery returned ${status}`);
      const rows = await db.selectFrom("entitlements").select("id").where("account_id", "=", db.selectFrom("accounts").select("id").where("subject", "=", subject)).execute();
      check(rows.length === 1, `${rows.length} entitlements`);
    });

    await step("real Keygen: license list includes relationships.policy.data.id", async () => {
      const res = await keygen(`/licenses?${new URLSearchParams({ "metadata[entitlementId]": entitlementId, limit: "10" }).toString()}`, { token: config.KEYGEN_PRODUCT_TOKEN });
      const data = res.json?.data as { id: string; relationships?: { policy?: { data?: { id?: string } } } }[] | undefined;
      check(res.ok && data?.length === 1, `expected 1 license, got ${data?.length ?? res.status}`);
      check(data[0]?.relationships?.policy?.data?.id === policyId, "policy relationship ID missing or different");
    });

    await step("real Keygen: metadata filter filters (unknown entitlement → no licenses)", async () => {
      const res = await keygen(`/licenses?${new URLSearchParams({ "metadata[entitlementId]": randomUUID(), limit: "10" }).toString()}`, { token: config.KEYGEN_PRODUCT_TOKEN });
      const data = res.json?.data as unknown[] | undefined;
      check(res.ok && Array.isArray(data) && data.length === 0, `expected 0 licenses, got ${data?.length ?? res.status}`);
    });

    await step("real Keygen: client adoption lookup finds the license by metadata and policy", async () => {
      const found = await keygenClient.findLicenseByEntitlement({ entitlementId, policyId });
      check(found === licenseId, "lookup did not return the provisioned license");
      const none = await keygenClient.findLicenseByEntitlement({ entitlementId, policyId: state.policies?.["sample-plugin-beta"] ?? "x" });
      check(none === null, "a license under another policy was adopted");
    });

    await step("list entitlements shows the owned product, no device", async () => {
      const res = await call("GET", "/v1/entitlements");
      const data = res.json?.data as { id: string; status: string; product: { slug: string }; device: unknown }[] | undefined;
      check(res.status === 200 && data?.length === 1, `returned ${res.status} with ${data?.length ?? 0} rows`);
      check(data[0]?.id === entitlementId && data[0].status === "active" && data[0].product.slug === PRODUCT_SLUG && data[0].device === null, "unexpected row");
    });

    await step("activate device A (one Keygen machine on the license)", async () => {
      const res = await call("POST", `/v1/entitlements/${entitlementId}/activation`, device(fpA, "E2E Device A"));
      check(res.status === 201, `returned ${res.status}`);
      const machines = await keygenClient.findMachines(licenseId);
      check(machines.length === 1 && machines[0]?.fingerprint === fpA, `Keygen has ${machines.length} machines`);
    });

    await step("second fingerprint while A is active → 409, no machine created", async () => {
      const res = await call("POST", `/v1/entitlements/${entitlementId}/activation`, device(fpB, "E2E Device B"));
      check(res.status === 409, `returned ${res.status}`);
      check((await keygenClient.findMachines(licenseId)).length === 1, "machine count changed");
    });

    await step("offline machine file: Ed25519 signature, ~30-day expiry, fingerprint, included license (ttl + include=license)", async () => {
      const res = await call("POST", `/v1/entitlements/${entitlementId}/machine-file`, { fingerprint: fpA });
      check(res.status === 200, `returned ${res.status}`);
      const certificate = String(res.json?.certificate);
      const now = new Date();
      const verified = verifyMachineFile(certificate, keygenPublicKey, { fingerprint: fpA, now });
      check(verified.valid, `verification failed: ${verified.reason}`);
      check(verified.licenseId === licenseId, "included license is not this license");
      check(verified.licensePolicyId === policyId, "included license policy missing or different");
      const days = ((verified.expiry?.getTime() ?? 0) - now.getTime()) / DAY_MS;
      check(days > 29.9 && days <= 30.01, `expiry is ${days.toFixed(3)} days away`);
      check(Math.abs(new Date(String(res.json?.expiresAt)).getTime() - (verified.expiry?.getTime() ?? 0)) < 1000, "expiresAt does not match the file");
      check(!verifyMachineFile(certificate, keygenPublicKey, { fingerprint: fpB, now }).valid, "file accepted for another fingerprint");
    });

    await step("transfer 1: deactivate A (machine removed), activate new device B", async () => {
      const del = await call("DELETE", `/v1/entitlements/${entitlementId}/activation`);
      check(del.status === 204, `deactivate returned ${del.status}`);
      check((await keygenClient.findMachines(licenseId)).length === 0, "machine still in Keygen");
      const res = await call("POST", `/v1/entitlements/${entitlementId}/activation`, device(fpB, "E2E Device B"));
      check(res.status === 201, `activate B returned ${res.status}`);
    });

    await step("transfer 2: deactivate B, activate device C", async () => {
      const del = await call("DELETE", `/v1/entitlements/${entitlementId}/activation`);
      check(del.status === 204, `deactivate returned ${del.status}`);
      const res = await call("POST", `/v1/entitlements/${entitlementId}/activation`, device(fpC, "E2E Device C"));
      check(res.status === 201, `activate C returned ${res.status}`);
    });

    await step("transfer limit hit → 429 with Retry-After, device C kept", async () => {
      const del = await call("DELETE", `/v1/entitlements/${entitlementId}/activation`);
      check(del.status === 429, `returned ${del.status}`);
      const retryAfter = Number(del.headers.get("Retry-After"));
      check(retryAfter > 29 * 86_400 && retryAfter <= 30 * 86_400, `Retry-After is ${String(retryAfter)}`);
      const machines = await keygenClient.findMachines(licenseId);
      check(machines.length === 1 && machines[0]?.fingerprint === fpC, "device C was removed");
    });

    await step("download: signed URL (≤ 5 min) fetched from MinIO, SHA-256 matches", async () => {
      const res = await call("POST", `/v1/entitlements/${entitlementId}/downloads`, { platform: "windows-x64" });
      check(res.status === 200, `returned ${res.status}`);
      const ttl = new Date(String(res.json?.expiresAt)).getTime() - Date.now();
      check(ttl > 0 && ttl <= 300_000, `link lifetime ${String(ttl)} ms`);
      const signedFor = Number(new URL(String(res.json?.url)).searchParams.get("X-Amz-Expires"));
      check(signedFor > 0 && signedFor <= 300, `X-Amz-Expires is ${String(signedFor)}`);
      const file = await fetch(String(res.json?.url));
      check(file.status === 200, `storage returned ${file.status}`);
      check((file.headers.get("content-disposition") ?? "").startsWith("attachment;"), "no attachment disposition");
      const sha256 = createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex");
      check(sha256 === res.json?.sha256, "downloaded bytes do not match the SHA-256");
      const audit = await db.selectFrom("audit_events").select("id").where("kind", "=", "download.issued").where("entitlement_id", "=", entitlementId).execute();
      check(audit.length === 1, "download not audited");
    });

    await step("download: bucket is private and the API key is read-only", async () => {
      const url = new URL(`${config.S3_ENDPOINT.replace(/\/+$/, "")}/${config.S3_BUCKET}/${PRODUCT_SLUG}/1.0.0/windows-x64/SamplePluginAlpha-1.0.0-windows-x64.zip`);
      const anonymous = await fetch(url);
      await anonymous.arrayBuffer();
      check(anonymous.status === 403, `unsigned GET returned ${anonymous.status}`);
      const s3 = new S3Client({ endpoint: config.S3_ENDPOINT, region: config.S3_REGION, forcePathStyle: true, credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY } });
      try {
        await s3.send(new PutObjectCommand({ Bucket: config.S3_BUCKET, Key: "e2e-write-attempt.txt", Body: "fake" }));
        throw new StepFailed("the API key could write to the bucket");
      } catch (error) {
        if (error instanceof StepFailed) throw error;
        check((error as { name?: string }).name === "AccessDenied", `write failed with ${(error as { name?: string }).name ?? "unknown"} instead of AccessDenied`);
      } finally {
        s3.destroy();
      }
    });

    await step("download: the API key cannot read another bucket", async () => {
      const otherBucket = `${config.S3_BUCKET}-e2e-other`;
      const root = new S3Client({ endpoint: config.S3_ENDPOINT, region: config.S3_REGION, forcePathStyle: true, credentials: { accessKeyId: env("MINIO_ROOT_USER"), secretAccessKey: env("MINIO_ROOT_PASSWORD") } });
      const apiKey = new S3Client({ endpoint: config.S3_ENDPOINT, region: config.S3_REGION, forcePathStyle: true, credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY } });
      try {
        try {
          await root.send(new CreateBucketCommand({ Bucket: otherBucket }));
        } catch (error) {
          if ((error as { name?: string }).name !== "BucketAlreadyOwnedByYou") throw error;
        }
        await root.send(new PutObjectCommand({ Bucket: otherBucket, Key: "fake.txt", Body: "fake" }));
        try {
          const got = await apiKey.send(new GetObjectCommand({ Bucket: otherBucket, Key: "fake.txt" }));
          await got.Body?.transformToString();
          throw new StepFailed("the API key could read another bucket");
        } catch (error) {
          if (error instanceof StepFailed) throw error;
          check((error as { name?: string }).name === "AccessDenied", `read failed with ${(error as { name?: string }).name ?? "unknown"} instead of AccessDenied`);
        }
      } finally {
        root.destroy();
        apiKey.destroy();
      }
    });

    await step("refund webhook → ownership revoked and license suspended in Keygen", async () => {
      const status = await webhook(orderEvent("order_refunded", "refunded", orderId, intentId));
      check(status === 200, `webhook returned ${status}`);
      const ent = await db.selectFrom("entitlements").select(["status", "license_suspended_at"]).where("id", "=", entitlementId).executeTakeFirstOrThrow();
      check(ent.status === "revoked" && ent.license_suspended_at !== null, `entitlement is ${ent.status}`);
      const license = await keygen(`/licenses/${licenseId}`, { token: config.KEYGEN_PRODUCT_TOKEN });
      const attributes = (license.json?.data as { attributes?: { suspended?: boolean; status?: string } } | undefined)?.attributes;
      check(license.ok && attributes?.suspended === true, `Keygen license suspended=${String(attributes?.suspended)}`);
    });

    await step("after refund: activation, offline file and download refused (403)", async () => {
      const act = await call("POST", `/v1/entitlements/${entitlementId}/activation`, device(fpC, "E2E Device C"));
      check(act.status === 403, `activation returned ${act.status}`);
      const file = await call("POST", `/v1/entitlements/${entitlementId}/machine-file`, { fingerprint: fpC });
      check(file.status === 403, `offline file returned ${file.status}`);
      const dl = await call("POST", `/v1/entitlements/${entitlementId}/downloads`, { platform: "windows-x64" });
      check(dl.status === 403, `download returned ${dl.status}`);
      const list = await call("GET", "/v1/entitlements");
      check((list.json?.data as unknown[] | undefined)?.length === 0, "revoked ownership still listed");
    });
  } finally {
    server.close();
    await issuer.close();
    await db.destroy();
  }

  const passed = results.filter((r) => r.ok).length;
  process.stdout.write(`\n${passed}/${results.length} steps passed${failed ? " - FAIL" : " - PASS"}\n`);
  return failed ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    process.stderr.write(`e2e crashed: ${error instanceof Error ? error.message : "unknown error"}\n`);
    process.exit(1);
  },
);

// stack:setup — brings up the local stack (docker-compose.yml) and prepares it for the API and the e2e journey:
// MinIO bucket and read-only user, Keygen CE account (once per volume), one Keygen product for all LazyFX
// plugins with one node-locked policy per catalog product, a product-scoped token for the API (written to
// .env, never printed), fake installers in MinIO and matching products and releases in the API database.
// Safe to run more than once. Prints IDs only, never tokens or passwords.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createDb } from "../../src/db/client.js";
import { migrateToLatest } from "../../src/db/migrator.js";
import { FAKE_PRODUCTS } from "../../src/db/seed.js";
import {
  API_ROOT,
  FAKE_RELEASE_VERSION,
  PLATFORMS,
  adminToken,
  compose,
  env,
  errorCodes,
  fakeInstaller,
  keygen,
  loadState,
  objectKey,
  requireLocalStack,
  saveState,
  waitForKeygen,
  writeEnvValue,
} from "./lib.js";

const KEYGEN_PRODUCT_CODE = "lazyfx-plugins";

/** Production policy settings (audit M3, spec Part B Licensing): one machine, fingerprint-scoped, Ed25519 machine files. */
const POLICY_ATTRIBUTES = {
  scheme: "ED25519_SIGN",
  floating: false,
  strict: true,
  maxMachines: 1,
  overageStrategy: "NO_OVERAGE",
  authenticationStrategy: "TOKEN",
  requireFingerprintScope: true,
  requireHeartbeat: false,
  requireCheckIn: false,
};

const step = (text: string) => {
  process.stdout.write(`- ${text}\n`);
};

async function main(): Promise<void> {
  requireLocalStack("stack:setup");
  let state = loadState();

  step("starting Postgres, Keygen database, Redis and MinIO");
  compose(["up", "-d", "--wait", "postgres", "keygen-postgres", "keygen-redis", "minio"], { quiet: true });

  step("creating the downloads bucket and the read-only API user in MinIO");
  compose(["--profile", "setup", "run", "--rm", "minio-init"], { quiet: true });

  if (!state.keygenInitialized) {
    // Destructive schema load; once per volume. Its output names the admin login, so it is not shown.
    step("initializing Keygen CE (schema and account, first run only)");
    compose(["--profile", "setup", "run", "--rm", "keygen-setup"], { quiet: true });
    state = saveState({ keygenInitialized: true });
  }

  step("starting Keygen web, worker and local proxy");
  compose(["up", "-d", "keygen-web", "keygen-worker", "keygen-proxy"], { quiet: true });
  await waitForKeygen();

  const admin = await adminToken();
  try {
    const productId = await ensureKeygenProduct(admin.token, state.keygenProductId);
    const policies: Record<string, string> = {};
    for (const product of FAKE_PRODUCTS) {
      policies[product.slug] = await ensurePolicy(admin.token, productId, product.slug, product.name);
    }
    state = saveState({ keygenProductId: productId, policies });
    await ensureProductToken(admin.token, productId);
  } finally {
    // The admin token was only for setup; revoke it.
    await keygen(`/tokens/${admin.id}`, { method: "DELETE", token: admin.token });
  }

  if (!state.publicKeyHex) {
    const out = execFileSync(
      "docker",
      ["compose", "exec", "-T", "keygen-web", "bundle", "exec", "rails", "runner", "print Account.sole.ed25519_public_key"],
      { cwd: API_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    const hex = out.trim().split(/\r?\n/).pop() ?? "";
    if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error("unexpected Keygen Ed25519 public key format");
    state = saveState({ publicKeyHex: hex });
  }

  const releases = await uploadFakeInstallers();
  await seedDatabase(state.policies ?? {}, releases);

  process.stdout.write(
    `stack ready: keygen product ${state.keygenProductId ?? "?"}, policies ${Object.entries(state.policies ?? {})
      .map(([slug, id]) => `${slug}=${id}`)
      .join(" ")}\n` +
      `KEYGEN_PRODUCT_TOKEN is in apps/api/.env (not printed). State: apps/api/.stack/state.json\n`,
  );
}

async function ensureKeygenProduct(token: string, known: string | undefined): Promise<string> {
  if (known) {
    const res = await keygen(`/products/${known}`, { token });
    if (res.ok) return known;
  }
  const list = await keygen("/products?limit=100", { token });
  const existing = (list.json?.data as { id: string; attributes: { code?: string } }[] | undefined)?.find(
    (p) => p.attributes.code === KEYGEN_PRODUCT_CODE,
  );
  if (existing) return existing.id;
  const res = await keygen("/products", {
    method: "POST",
    token,
    body: { data: { type: "products", attributes: { name: "LazyFX plugins (local, fake)", code: KEYGEN_PRODUCT_CODE } } },
  });
  if (!res.ok) throw new Error(`create Keygen product: ${res.status} ${errorCodes(res)}`);
  step("created the Keygen product");
  return (res.json?.data as { id: string }).id;
}

async function ensurePolicy(token: string, productId: string, slug: string, productName: string): Promise<string> {
  const name = `${slug} node-locked`;
  const list = await keygen(`/policies?product=${productId}&limit=100`, { token });
  const existing = (list.json?.data as { id: string; attributes: Record<string, unknown> }[] | undefined)?.find(
    (p) => p.attributes.name === name,
  );
  let policy = existing;
  if (!policy) {
    const res = await keygen("/policies", {
      method: "POST",
      token,
      body: {
        data: {
          type: "policies",
          attributes: { name, metadata: { catalogSlug: slug, catalogName: productName }, ...POLICY_ATTRIBUTES },
          relationships: { product: { data: { type: "products", id: productId } } },
        },
      },
    });
    if (!res.ok) throw new Error(`create Keygen policy for ${slug}: ${res.status} ${errorCodes(res)}`);
    policy = res.json?.data as { id: string; attributes: Record<string, unknown> };
    step(`created the Keygen policy for ${slug}`);
  }
  for (const key of ["maxMachines", "requireFingerprintScope", "scheme", "floating"] as const) {
    if (policy.attributes[key] !== POLICY_ATTRIBUTES[key]) {
      throw new Error(`Keygen policy for ${slug} has ${key}=${String(policy.attributes[key])}, expected ${String(POLICY_ATTRIBUTES[key])}`);
    }
  }
  return policy.id;
}

/** Keeps a working product token in .env, or creates a new one. The value is never printed. */
async function ensureProductToken(adminTokenValue: string, productId: string): Promise<void> {
  const current = process.env.KEYGEN_PRODUCT_TOKEN;
  if (current && !current.startsWith("change-me")) {
    const check = await keygen("/tokens/me", { token: current });
    const bearer = (check.json?.data as { relationships?: { bearer?: { data?: { type?: string; id?: string } } } } | undefined)
      ?.relationships?.bearer?.data;
    if (check.ok && bearer?.type === "products" && bearer.id === productId) return;
  }
  const res = await keygen(`/products/${productId}/tokens`, {
    method: "POST",
    token: adminTokenValue,
    body: { data: { type: "tokens", attributes: { name: "lazyfx-api (local)" } } },
  });
  const token = (res.json?.data as { attributes?: { token?: string } } | undefined)?.attributes?.token;
  if (!res.ok || !token) throw new Error(`create Keygen product token: ${res.status} ${errorCodes(res)}`);
  writeEnvValue("KEYGEN_PRODUCT_TOKEN", token);
  step("created a product-scoped Keygen token and wrote it to .env");
}

interface FakeRelease {
  slug: string;
  platform: string;
  key: string;
  sha256: string;
}

/** Uploads one fake installer per platform for each active fake product, with the MinIO root login. */
async function uploadFakeInstallers(): Promise<FakeRelease[]> {
  const s3 = new S3Client({
    endpoint: env("S3_ENDPOINT"),
    region: env("S3_REGION"),
    forcePathStyle: true,
    credentials: { accessKeyId: env("MINIO_ROOT_USER"), secretAccessKey: env("MINIO_ROOT_PASSWORD") },
  });
  const releases: FakeRelease[] = [];
  for (const product of FAKE_PRODUCTS.filter((p) => p.status === "active")) {
    for (const platform of PLATFORMS) {
      const body = fakeInstaller(product.slug, FAKE_RELEASE_VERSION, platform);
      const key = objectKey(product.slug, FAKE_RELEASE_VERSION, platform);
      await s3.send(new PutObjectCommand({ Bucket: env("S3_BUCKET"), Key: key, Body: body, ContentType: "application/zip" }));
      releases.push({ slug: product.slug, platform, key, sha256: createHash("sha256").update(body).digest("hex") });
    }
  }
  s3.destroy();
  step(`uploaded ${releases.length} fake installers to MinIO`);
  return releases;
}

async function seedDatabase(policies: Record<string, string>, releases: FakeRelease[]): Promise<void> {
  const db = createDb(env("DATABASE_URL"), 1);
  try {
    await migrateToLatest(db);
    for (const product of FAKE_PRODUCTS) {
      const policyId = policies[product.slug];
      if (!policyId) throw new Error(`no Keygen policy for ${product.slug}`);
      const row = { ...product, keygen_policy_id: policyId };
      await db
        .insertInto("products")
        .values(row)
        .onConflict((oc) =>
          oc.column("slug").doUpdateSet({ name: row.name, status: row.status, keygen_policy_id: policyId, provider_variant_id: row.provider_variant_id }),
        )
        .execute();
    }
    for (const release of releases) {
      const product = await db.selectFrom("products").select("id").where("slug", "=", release.slug).executeTakeFirstOrThrow();
      await db
        .insertInto("releases")
        .values({
          product_id: product.id,
          version: FAKE_RELEASE_VERSION,
          platform: release.platform,
          object_key: release.key,
          sha256: release.sha256,
          published_at: new Date(),
        })
        .onConflict((oc) => oc.columns(["product_id", "version", "platform"]).doUpdateSet({ object_key: release.key, sha256: release.sha256 }))
        .execute();
    }
  } finally {
    await db.destroy();
  }
  step(`seeded ${FAKE_PRODUCTS.length} fake products and ${releases.length} releases in the API database`);
}

main().catch((error: unknown) => {
  process.stderr.write(`stack:setup failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exit(1);
});

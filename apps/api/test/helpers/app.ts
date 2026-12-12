import { Writable } from "node:stream";
import type { JWTVerifyGetKey } from "jose";
import { createApp } from "../../src/app.js";
import { loadConfig, type Config } from "../../src/config.js";
import { createDb, type Db } from "../../src/db/client.js";
import type { RateLimitStore } from "../../src/http/rate-limit.js";
import type { LicenseService } from "../../src/modules/licensing/keygen.js";
import type { DownloadStorage } from "../../src/modules/downloads/storage.js";
import { createLogger } from "../../src/logger.js";
import type { AppDeps } from "../../src/types.js";
import { TEST_AUDIENCE, TEST_ISSUER } from "./tokens.js";

export const ALLOWED_ORIGIN = "https://store.test.invalid";
/** Fake HMAC key for locally signed webhook fixtures. Not a real secret. */
export const TEST_WEBHOOK_SECRET = "fake-webhook-secret-for-tests-only-0000";

/** Fake pepper for fingerprint hashes in tests. Not a real secret. */
export const TEST_FINGERPRINT_PEPPER = "fake-fingerprint-pepper-for-tests-only-0000";

export function testConfig(overrides: Record<string, string> = {}, databaseUrl = "postgres://unused:unused@127.0.0.1:1/unused"): Config {
  return loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: databaseUrl,
    AUTH_ISSUER: TEST_ISSUER,
    AUTH_AUDIENCE: TEST_AUDIENCE,
    AUTH_JWKS_URL: "https://auth.test.invalid/jwks",
    CORS_ORIGINS: ALLOWED_ORIGIN,
    LOG_LEVEL: "debug",
    PAYMENT_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
    PAYMENT_CHECKOUT_BASE_URL: "https://checkout.test.invalid/buy",
    KEYGEN_URL: "https://keygen.test.invalid",
    KEYGEN_ACCOUNT_ID: "fake-keygen-account",
    KEYGEN_PRODUCT_TOKEN: "fake-product-token-not-real-000000",
    FINGERPRINT_PEPPER: TEST_FINGERPRINT_PEPPER,
    S3_ENDPOINT: "https://storage.test.invalid",
    S3_REGION: "us-east-1",
    S3_BUCKET: "fake-downloads",
    S3_ACCESS_KEY_ID: "fake-access-key-id",
    S3_SECRET_ACCESS_KEY: "fake-secret-access-key-not-real",
    ...overrides,
  });
}

/** In-memory store for unit tests that must not touch Postgres. */
export class MemoryRateLimitStore implements RateLimitStore {
  readonly counts = new Map<string, number>();
  hit(key: string, windowStart: Date): Promise<number> {
    const k = `${key}@${windowStart.toISOString()}`;
    const next = (this.counts.get(k) ?? 0) + 1;
    this.counts.set(k, next);
    return Promise.resolve(next);
  }
}

/** Captures log lines so tests can check what was (and was not) logged. */
export function captureLogs() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _enc, cb) {
      lines.push(...chunk.toString("utf8").split("\n").filter(Boolean));
      cb();
    },
  });
  return { lines, stream, text: () => lines.join("\n") };
}

export interface TestAppOptions {
  db?: Db;
  config?: Config;
  jwks?: JWTVerifyGetKey;
  clock?: () => Date;
  rateLimitStore?: RateLimitStore;
  bodyLimitOverrides?: Record<string, number>;
  licenses?: LicenseService;
  storage?: DownloadStorage;
}

export function buildTestApp(options: TestAppOptions = {}) {
  const config = options.config ?? testConfig();
  const logs = captureLogs();
  const deps: AppDeps = {
    config,
    db: options.db ?? createDb(config.DATABASE_URL, 1),
    logger: createLogger("debug", logs.stream),
    jwks: options.jwks ?? (() => Promise.reject(new Error("no keys in this test"))),
    clock: options.clock ?? (() => new Date()),
    clientIp: () => "192.0.2.10",
    ...(options.rateLimitStore ? { rateLimitStore: options.rateLimitStore } : {}),
    ...(options.bodyLimitOverrides ? { bodyLimitOverrides: options.bodyLimitOverrides } : {}),
    // Tests never reach a real Keygen: default to a service that refuses every call.
    licenses: options.licenses ?? unreachableLicenses,
    ...(options.storage ? { storage: options.storage } : {}),
  };
  return { app: createApp(deps), logs, deps };
}

const refuse = () => Promise.reject(new Error("no license service in this test"));
const unreachableLicenses: LicenseService = {
  findLicenseByEntitlement: refuse,
  createLicense: refuse,
  suspendLicense: refuse,
  findMachines: refuse,
  createMachine: refuse,
  deleteMachine: refuse,
  checkoutMachineFile: refuse,
};

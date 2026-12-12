import { z } from "zod";

const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const originList = z
  .string()
  .transform((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  )
  .pipe(
    z.array(
      z
        .string()
        .refine((origin) => {
          try {
            const url = new URL(origin);
            return (url.protocol === "https:" || url.protocol === "http:") && url.origin === origin;
          } catch {
            return false;
          }
        }, "must be a list of origins such as https://example.com"),
    ),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("production"),
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((value) => /^postgres(ql)?:\/\//.test(value), "must be a postgres:// connection URL"),
  DATABASE_POOL_MAX: positiveInt(10),
  AUTH_ISSUER: z.string().min(1),
  AUTH_AUDIENCE: z.string().min(1),
  AUTH_JWKS_URL: z.url({ protocol: /^https?$/ }),
  CORS_ORIGINS: originList.default([]),
  LOG_LEVEL: z.enum(LOG_LEVELS).default("info"),
  BODY_LIMIT_BYTES: positiveInt(32 * 1024),
  RATE_LIMIT_WINDOW_SECONDS: positiveInt(60),
  RATE_LIMIT_PUBLIC_MAX: positiveInt(120),
  RATE_LIMIT_ACCOUNT_MAX: positiveInt(60),
  RATE_LIMIT_SIGNIN_IP_MAX: positiveInt(120),
  RATE_LIMIT_CHECKOUT_MAX: positiveInt(10),
  RATE_LIMIT_WEBHOOK_MAX: positiveInt(300),
  WEBHOOK_BODY_LIMIT_BYTES: positiveInt(256 * 1024),
  CHECKOUT_INTENT_TTL_HOURS: positiveInt(24),
  // Payment provider (Lemon Squeezy webhook scheme). The secret signs webhooks; never log it.
  PAYMENT_WEBHOOK_SECRET: z.string().min(16, "must be at least 16 characters"),
  PAYMENT_CHECKOUT_BASE_URL: z.url({ protocol: /^https?$/ }),
  // Keygen CE, reached with a product-scoped token only. Admin credentials never reach the API.
  KEYGEN_URL: z.url({ protocol: /^https?$/ }),
  KEYGEN_ACCOUNT_ID: z.string().regex(/^[A-Za-z0-9-]{1,64}$/, "must be a Keygen account ID"),
  KEYGEN_PRODUCT_TOKEN: z.string().min(16, "must be at least 16 characters"),
  KEYGEN_TIMEOUT_MS: positiveInt(10_000),
  // Devices. The pepper keys the HMAC that stores fingerprints; changing it orphans stored hashes.
  FINGERPRINT_PEPPER: z.string().min(32, "must be at least 32 characters"),
  RATE_LIMIT_DEVICE_MAX: positiveInt(10),
  TRANSFER_LIMIT_COUNT: positiveInt(2),
  TRANSFER_LIMIT_WINDOW_DAYS: positiveInt(30),
  OFFLINE_FILE_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  // Downloads: S3-compatible storage (Cloudflare R2 planned, MinIO locally). Use a read-only key in production.
  S3_ENDPOINT: z.url({ protocol: /^https?$/ }),
  S3_REGION: z.string().regex(/^[a-z0-9-]{1,32}$/, "must be a region name such as auto or us-east-1").default("auto"),
  S3_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "must be a bucket name"),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  DOWNLOAD_URL_TTL_SECONDS: z.coerce.number().int().min(1).max(300).default(300),
  RATE_LIMIT_DOWNLOAD_MAX: positiveInt(30),
}).superRefine((env, ctx) => {
  // Outside development and test, issuer, key, checkout, Keygen and storage URLs must be HTTPS. NODE_ENV defaults to production.
  if (env.NODE_ENV === "development" || env.NODE_ENV === "test") return;
  for (const name of ["AUTH_ISSUER", "AUTH_JWKS_URL", "PAYMENT_CHECKOUT_BASE_URL", "KEYGEN_URL", "S3_ENDPOINT"] as const) {
    if (!env[name].startsWith("https://")) {
      ctx.addIssue({ code: "custom", path: [name], message: "must be an https:// URL unless NODE_ENV is development or test" });
    }
  }
});

export type Config = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  override readonly name = "ConfigError";
  constructor(readonly problems: readonly string[]) {
    super(`Invalid configuration: ${problems.join("; ")}`);
  }
}

/**
 * Validates environment variables. Error text names the variables and the rule they broke,
 * never their values, so it is safe to print at startup.
 */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  const problems = result.error.issues.map((issue) => {
    const name = String(issue.path[0] ?? "environment");
    const missing = env[name] === undefined || env[name] === "";
    return missing ? `${name} is required` : `${name} is invalid${describe(issue)}`;
  });
  throw new ConfigError([...new Set(problems)]);
}

function describe(issue: z.core.$ZodIssue): string {
  // Only messages we wrote ourselves are safe to repeat; library messages may quote input.
  if (issue.code === "custom" && issue.message.startsWith("must be")) {
    return ` (${issue.message})`;
  }
  return "";
}

/** Placeholder values for the variables a database-only script or the contract app does not use. */
export const INERT_SERVICE_ENV = {
  PAYMENT_WEBHOOK_SECRET: "inert-placeholder-not-a-secret",
  PAYMENT_CHECKOUT_BASE_URL: "https://checkout.invalid/buy",
  KEYGEN_URL: "https://keygen.invalid",
  KEYGEN_ACCOUNT_ID: "inert-account",
  KEYGEN_PRODUCT_TOKEN: "inert-placeholder-not-a-token",
  FINGERPRINT_PEPPER: "inert-placeholder-not-a-pepper-0000000000",
  S3_ENDPOINT: "https://storage.invalid",
  S3_BUCKET: "inert-bucket",
  S3_ACCESS_KEY_ID: "inert-placeholder-key-id",
  S3_SECRET_ACCESS_KEY: "inert-placeholder-not-a-secret",
} as const;

/** Narrow loader for scripts that only need the database (migrations). */
export function loadDatabaseUrl(env: Record<string, string | undefined>): string {
  const result = envSchema.shape.DATABASE_URL.safeParse(env.DATABASE_URL);
  if (!result.success) {
    throw new ConfigError([
      env.DATABASE_URL ? "DATABASE_URL is invalid (must be a postgres:// connection URL)" : "DATABASE_URL is required",
    ]);
  }
  return result.data;
}

import { OpenAPIHono } from "@hono/zod-openapi";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { requireAccount } from "./auth/middleware.js";
import { accessLog } from "./http/access-log.js";
import { bodyLimits } from "./http/body-limit.js";
import { corsAllowlist } from "./http/cors.js";
import { ApiError, problemResponse } from "./http/problem.js";
import { PostgresRateLimitStore, rateLimit } from "./http/rate-limit.js";
import { requestId } from "./http/request-id.js";
import { securityHeaders } from "./http/security-headers.js";
import { registerAccountRoutes } from "./modules/accounts/routes.js";
import { registerDeviceRoutes } from "./modules/devices/routes.js";
import { registerDownloadRoutes } from "./modules/downloads/routes.js";
import { S3DownloadStorage } from "./modules/downloads/storage.js";
import { registerHealthRoutes } from "./modules/health/routes.js";
import { KeygenClient } from "./modules/licensing/keygen.js";
import { LemonSqueezyProvider } from "./modules/payments/lemonsqueezy.js";
import { registerPurchaseRoutes, WEBHOOK_PATH } from "./modules/purchases/routes.js";
import type { Logger } from "./logger.js";
import type { AppDeps, AppEnv } from "./types.js";

export type App = OpenAPIHono<AppEnv>;

function socketIp(c: Context): string {
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** Builds the HTTP app. Does not listen; see server.ts. */
export function createApp(deps: AppDeps): App {
  const { config } = deps;
  const app = new OpenAPIHono<AppEnv>({
    defaultHook: (result, c) => {
      if (!result.success) {
        const errors = result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }));
        return problemResponse(c, 422, { detail: "The request failed validation.", errors });
      }
      return undefined;
    },
  });

  // Order matters: logging and IDs wrap everything; CORS and the body cap run before routing reads a body.
  app.use("*", async (c, next) => {
    c.set("baseLogger", deps.logger);
    await next();
  });
  app.use("*", requestId());
  app.use("*", securityHeaders());
  app.use("*", accessLog());
  app.use("*", corsAllowlist(config.CORS_ORIGINS));
  app.use(
    "*",
    bodyLimits(config.BODY_LIMIT_BYTES, { [WEBHOOK_PATH]: config.WEBHOOK_BODY_LIMIT_BYTES, ...deps.bodyLimitOverrides }),
  );

  const store = deps.rateLimitStore ?? new PostgresRateLimitStore(deps.db);
  const clientIp = deps.clientIp ?? socketIp;
  const limit = (routeClass: string, max: number, identify: (c: Context<AppEnv>) => string) =>
    rateLimit({ routeClass, max, windowSeconds: config.RATE_LIMIT_WINDOW_SECONDS, store, clock: deps.clock, identify });

  const publicLimit = limit("public", config.RATE_LIMIT_PUBLIC_MAX, (c) => `ip:${clientIp(c)}`);
  const signinIpLimit = limit("signin-ip", config.RATE_LIMIT_SIGNIN_IP_MAX, (c) => `ip:${clientIp(c)}`);
  const accountLimit = limit("account", config.RATE_LIMIT_ACCOUNT_MAX, (c) => `account:${c.var.account.id}`);
  const checkoutLimit = limit("checkout", config.RATE_LIMIT_CHECKOUT_MAX, (c) => `account:${c.var.account.id}`);
  const deviceLimit = limit("device", config.RATE_LIMIT_DEVICE_MAX, (c) => `account:${c.var.account.id}`);
  const downloadLimit = limit("download", config.RATE_LIMIT_DOWNLOAD_MAX, (c) => `account:${c.var.account.id}`);
  const webhookLimit = limit("webhook", config.RATE_LIMIT_WEBHOOK_MAX, (c) => `ip:${clientIp(c)}`);

  const paymentProvider =
    deps.paymentProvider ??
    new LemonSqueezyProvider({ webhookSecret: config.PAYMENT_WEBHOOK_SECRET, checkoutBaseUrl: config.PAYMENT_CHECKOUT_BASE_URL });
  const licenses =
    deps.licenses ??
    new KeygenClient({
      baseUrl: config.KEYGEN_URL,
      accountId: config.KEYGEN_ACCOUNT_ID,
      productToken: config.KEYGEN_PRODUCT_TOKEN,
      timeoutMs: config.KEYGEN_TIMEOUT_MS,
    });

  const storage =
    deps.storage ??
    new S3DownloadStorage({
      endpoint: config.S3_ENDPOINT,
      region: config.S3_REGION,
      bucket: config.S3_BUCKET,
      accessKeyId: config.S3_ACCESS_KEY_ID,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY,
    });

  app.openAPIRegistry.registerComponent("securitySchemes", "bearerAuth", {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
    description: "Access token from the configured identity provider (asymmetric JWT).",
  });

  registerHealthRoutes(app, deps, publicLimit);
  const auth = requireAccount(deps);
  registerAccountRoutes(app, { ipLimit: signinIpLimit, auth, accountLimit });
  registerPurchaseRoutes(app, { deps, provider: paymentProvider, licenses, ipLimit: signinIpLimit, auth, checkoutLimit, webhookLimit });
  registerDeviceRoutes(app, { deps, licenses, ipLimit: signinIpLimit, auth, accountLimit, deviceLimit });
  registerDownloadRoutes(app, { deps, storage, ipLimit: signinIpLimit, auth, downloadLimit });

  app.notFound((c) => {
    const allowed = allowedMethods(app, c.req.path);
    if (allowed.length > 0) {
      return problemResponse(c, 405, { headers: { Allow: allowed.join(", ") } });
    }
    return problemResponse(c, 404);
  });

  app.onError((error, c) => {
    if (error instanceof ApiError) {
      return problemResponse(c, error.status, error.init);
    }
    if (error instanceof HTTPException && error.status < 500) {
      return problemResponse(c, error.status);
    }
    const log = (c.get("log") as Logger | undefined) ?? deps.logger;
    log.error({ event: "http.unhandled_error", err: error }, "unhandled error");
    return problemResponse(c, 500);
  });

  return app;
}

/** Methods registered for a path, used to tell 405 from 404. Middleware (method ALL) is ignored. */
function allowedMethods(app: App, path: string): string[] {
  const methods = new Set<string>();
  for (const route of app.routes) {
    if (route.method === "ALL") continue;
    const pattern = new RegExp(`^${route.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/:[^/]+/g, "[^/]+")}$`);
    if (pattern.test(path)) methods.add(route.method);
  }
  if (methods.has("GET")) methods.add("HEAD");
  return [...methods].sort();
}

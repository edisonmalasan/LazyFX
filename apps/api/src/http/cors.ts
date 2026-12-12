import type { MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { problemResponse } from "./problem.js";
import type { AppEnv } from "../types.js";

/**
 * CORS for an explicit origin allowlist. A preflight from any other origin gets 403 with no
 * Access-Control-* headers; simple requests from other origins get no Access-Control-Allow-Origin.
 */
export function corsAllowlist(origins: readonly string[]): MiddlewareHandler<AppEnv> {
  const allowed = new Set(origins);
  const handler = cors({
    origin: (origin) => (allowed.has(origin) ? origin : null),
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type"],
    exposeHeaders: ["X-Request-Id", "Retry-After"],
    maxAge: 600,
    credentials: false,
  });
  return async (c, next) => {
    const origin = c.req.header("Origin");
    const isPreflight = c.req.method === "OPTIONS" && c.req.header("Access-Control-Request-Method") !== undefined;
    if (isPreflight && (!origin || !allowed.has(origin))) {
      c.var.log.warn({ event: "cors.rejected" }, "preflight from origin not on allowlist");
      return problemResponse(c, 403, { detail: "Origin not allowed." });
    }
    return handler(c, next);
  };
}

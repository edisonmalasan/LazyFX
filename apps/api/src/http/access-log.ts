import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types.js";

/** One line per request: method, path (no query string), status, duration. Never headers or bodies. */
export function accessLog(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const started = performance.now();
    await next();
    c.var.log.info(
      {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round(performance.now() - started),
      },
      "request",
    );
  };
}

import type { MiddlewareHandler } from "hono";
import { problemResponse } from "../http/problem.js";
import type { AppDeps, AppEnv } from "../types.js";
import { findOrCreateAccount } from "./accounts.js";
import { verifyBearer } from "./verify.js";

/** Requires a valid access token and loads (or creates) the caller's account. */
export function requireAccount(deps: AppDeps): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const result = await verifyBearer(c.req.header("Authorization"), {
      jwks: deps.jwks,
      issuer: deps.config.AUTH_ISSUER,
      audience: deps.config.AUTH_AUDIENCE,
      now: deps.clock(),
    });
    if (!result.ok) {
      if (result.kind === "unavailable") {
        c.var.log.error({ event: "auth.unavailable", reason: result.reason }, "token keys unavailable");
        return problemResponse(c, 503);
      }
      c.var.log.warn({ event: "auth.rejected", reason: result.reason, path: c.req.path }, "access token rejected");
      const challenge = result.reason === "missing_token" ? "Bearer" : 'Bearer error="invalid_token"';
      return problemResponse(c, 401, { headers: { "WWW-Authenticate": challenge } });
    }
    const account = await findOrCreateAccount(deps.db, result.identity.issuer, result.identity.subject);
    c.set("account", account);
    return next();
  };
}

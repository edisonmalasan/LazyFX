import { randomUUID } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types.js";

export const REQUEST_ID_HEADER = "X-Request-Id";
const SAFE_CLIENT_ID = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Every request gets a server-generated ID. An inbound X-Request-Id is never used as our ID;
 * if it has a safe format it is only logged as `clientRequestId` for correlation.
 */
export function requestId(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const id = randomUUID();
    c.set("requestId", id);
    const inbound = c.req.header(REQUEST_ID_HEADER);
    const clientRequestId = inbound && SAFE_CLIENT_ID.test(inbound) ? inbound : undefined;
    c.set("log", c.var.baseLogger.child({ requestId: id, ...(clientRequestId ? { clientRequestId } : {}) }));
    await next();
    c.res.headers.set(REQUEST_ID_HEADER, id);
  };
}

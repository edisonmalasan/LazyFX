import { createHash } from "node:crypto";
import type { Context, MiddlewareHandler } from "hono";
import { sql } from "kysely";
import type { Db } from "../db/client.js";
import { problemResponse } from "./problem.js";
import type { AppEnv } from "../types.js";

export interface RateLimitStore {
  /** Atomically counts one hit for `key` in the window starting at `windowStart`; returns the new count. */
  hit(key: string, windowStart: Date): Promise<number>;
}

/** Fixed-window counter in Postgres. One atomic upsert per request, safe under concurrency. */
export class PostgresRateLimitStore implements RateLimitStore {
  constructor(private readonly db: Db) {}

  async hit(key: string, windowStart: Date): Promise<number> {
    const row = await this.db
      .insertInto("rate_limits")
      .values({ key, window_start: windowStart, count: 1 })
      .onConflict((oc) => oc.columns(["key", "window_start"]).doUpdateSet({ count: sql`rate_limits.count + 1` }))
      .returning("count")
      .executeTakeFirstOrThrow();
    return row.count;
  }

  /** Deletes windows that ended before `before`. */
  async prune(before: Date): Promise<void> {
    await this.db.deleteFrom("rate_limits").where("window_start", "<", before).execute();
  }
}

export interface RateLimitOptions {
  /** Route class, e.g. "public" or "account". Limits are counted per class. */
  routeClass: string;
  max: number;
  windowSeconds: number;
  store: RateLimitStore;
  clock: () => Date;
  /** Caller identity, e.g. account ID or IP. Hashed before storage. */
  identify: (c: Context<AppEnv>) => string;
}

export function rateLimit(options: RateLimitOptions): MiddlewareHandler<AppEnv> {
  const windowMs = options.windowSeconds * 1000;
  return async (c, next) => {
    const now = options.clock().getTime();
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const identity = createHash("sha256").update(options.identify(c)).digest("base64url");
    let count: number;
    try {
      count = await options.store.hit(`${options.routeClass}:${identity}`, new Date(windowStart));
    } catch (error) {
      // Fail closed: without a counter we cannot enforce the limit.
      c.var.log.error({ event: "rate_limit.store_unavailable", err: error }, "rate limit store unavailable");
      return problemResponse(c, 503);
    }
    if (count > options.max) {
      const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
      c.var.log.warn({ event: "rate_limit.exceeded", routeClass: options.routeClass }, "rate limit exceeded");
      return problemResponse(c, 429, { headers: { "Retry-After": String(retryAfter) } });
    }
    return next();
  };
}

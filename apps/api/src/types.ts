import type { JWTVerifyGetKey } from "jose";
import type { Config } from "./config.js";
import type { Db } from "./db/client.js";
import type { Logger } from "./logger.js";
import type { RateLimitStore } from "./http/rate-limit.js";

export interface Account {
  id: string;
  createdAt: Date;
}

export interface AppDeps {
  config: Config;
  db: Db;
  logger: Logger;
  /** Key resolver for access tokens; `createRemoteJWKSet` in production, a local JWKS in tests. */
  jwks: JWTVerifyGetKey;
  clock: () => Date;
  /** Defaults to a Postgres-backed store on `db`. */
  rateLimitStore?: RateLimitStore;
  /** Resolves the caller's IP; defaults to the socket address. */
  clientIp?: (c: import("hono").Context) => string;
  /** Exact-path body caps that differ from BODY_LIMIT_BYTES. */
  bodyLimitOverrides?: Readonly<Record<string, number>>;
}

export interface AppEnv {
  Variables: {
    baseLogger: Logger;
    log: Logger;
    requestId: string;
    account: Account;
  };
}

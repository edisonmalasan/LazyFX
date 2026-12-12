import { serve } from "@hono/node-server";
import { createRemoteJWKSet } from "jose";
import { createApp } from "./app.js";
import { ConfigError, loadConfig } from "./config.js";
import { createDb } from "./db/client.js";
import { PostgresRateLimitStore } from "./http/rate-limit.js";
import { createLogger } from "./logger.js";

function main(): void {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (error) {
    if (error instanceof ConfigError) {
      process.stderr.write(`${error.message}\n`);
      process.exit(1);
    }
    throw error;
  }

  const logger = createLogger(config.LOG_LEVEL);
  const db = createDb(config.DATABASE_URL, config.DATABASE_POOL_MAX);
  const jwks = createRemoteJWKSet(new URL(config.AUTH_JWKS_URL), { timeoutDuration: 5000, cooldownDuration: 30_000 });
  const rateLimitStore = new PostgresRateLimitStore(db);
  const app = createApp({ config, db, logger, jwks, clock: () => new Date(), rateLimitStore });

  const windowMs = config.RATE_LIMIT_WINDOW_SECONDS * 1000;
  const prune = setInterval(() => {
    rateLimitStore.prune(new Date(Date.now() - 2 * windowMs)).catch((err: unknown) => {
      logger.warn({ event: "rate_limit.prune_failed", err }, "rate limit prune failed");
    });
  }, Math.max(windowMs, 60_000));
  prune.unref();

  const server = serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT }, (info) => {
    logger.info({ host: info.address, port: info.port }, "listening");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "shutting down");
    clearInterval(prune);
    server.close(() => {
      void db.destroy().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => {
    shutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    shutdown("SIGINT");
  });
}

main();

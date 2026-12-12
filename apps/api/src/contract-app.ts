import { createApp, type App } from "./app.js";
import { INERT_SERVICE_ENV, loadConfig } from "./config.js";
import { createDb } from "./db/client.js";
import { createLogger } from "./logger.js";

/**
 * An app instance used only to describe the contract. Its dependencies are inert placeholders:
 * nothing connects to a database or fetches keys while the document is generated.
 */
export function createContractApp(): App {
  const config = loadConfig({
    DATABASE_URL: "postgres://contract:contract@127.0.0.1:1/contract",
    AUTH_ISSUER: "https://issuer.invalid",
    AUTH_AUDIENCE: "contract",
    AUTH_JWKS_URL: "https://issuer.invalid/jwks",
    ...INERT_SERVICE_ENV,
  });
  return createApp({
    config,
    db: createDb(config.DATABASE_URL, 1),
    logger: createLogger("silent"),
    jwks: () => Promise.reject(new Error("contract app does not verify tokens")),
    clock: () => new Date(0),
  });
}

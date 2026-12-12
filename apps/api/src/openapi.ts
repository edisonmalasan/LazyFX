import type { App } from "./app.js";

export const OPENAPI_INFO = {
  title: "LazyFX API",
  version: "1.0.0",
  description: "Published contract for the LazyFX storefront and desktop Product Manager. Errors use RFC 9457 problem details.",
};

export function buildOpenApiDocument(app: App) {
  return app.getOpenAPI31Document({ openapi: "3.1.0", info: OPENAPI_INFO });
}

export function serializeOpenApiDocument(app: App): string {
  return `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`;
}

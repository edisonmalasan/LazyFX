import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createContractApp } from "../../src/contract-app.js";
import { buildOpenApiDocument, serializeOpenApiDocument } from "../../src/openapi.js";

const checkedIn = readFileSync(new URL("../../openapi.json", import.meta.url), "utf8");

describe("AC7 OpenAPI contract", () => {
  it("AC7: checked-in openapi.json matches the document generated from the app (run `npm run openapi:generate -w apps/api`)", () => {
    expect(serializeOpenApiDocument(createContractApp())).toBe(checkedIn.replace(/\r\n/g, "\n"));
  });

  it("AC7: every route the app serves is in the contract, and nothing else", () => {
    const app = createContractApp();
    const served = new Set(
      app.routes
        .filter((r) => r.method !== "ALL")
        .map((r) => `${r.method.toLowerCase()} ${r.path.replace(/:([^/]+)/g, "{$1}")}`),
    );
    const doc = buildOpenApiDocument(app);
    const documented = new Set(
      Object.entries(doc.paths ?? {}).flatMap(([path, item]) =>
        Object.keys(item as object)
          .filter((k) => ["get", "post", "put", "patch", "delete"].includes(k))
          .map((method) => `${method} ${path}`),
      ),
    );
    expect([...served].sort()).toEqual([...documented].sort());
  });

  it("AC7: is OpenAPI 3.1 with problem details and a bearer scheme", () => {
    const doc = buildOpenApiDocument(createContractApp());
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.components?.schemas?.Problem).toBeDefined();
    expect(doc.components?.securitySchemes?.bearerAuth).toMatchObject({ type: "http", scheme: "bearer" });
    for (const path of Object.keys(doc.paths ?? {})) {
      expect(path.startsWith("/v1/")).toBe(true);
    }
  });
});

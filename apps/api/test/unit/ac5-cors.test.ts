import { describe, expect, it } from "vitest";
import { ALLOWED_ORIGIN, buildTestApp, MemoryRateLimitStore } from "../helpers/app.js";

const preflight = (origin: string) => ({
  method: "OPTIONS",
  headers: { Origin: origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization" },
});

describe("AC5 CORS allowlist", () => {
  it("AC5: does not allow a preflight from an origin not on the allowlist", async () => {
    const { app, logs } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/v1/me", preflight("https://evil.test.invalid"));
    expect(res.status).toBe(403);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(res.headers.get("Access-Control-Allow-Methods")).toBeNull();
    expect(res.headers.get("Access-Control-Allow-Headers")).toBeNull();
    expect(logs.text()).toContain("cors.rejected");
  });

  it("AC5: gives no Access-Control-Allow-Origin to simple requests from other origins", async () => {
    const { app } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/v1/me", { headers: { Origin: "https://evil.test.invalid" } });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("AC5: allows a preflight from an allowlisted origin", async () => {
    const { app } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/v1/me", preflight(ALLOWED_ORIGIN));
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ALLOWED_ORIGIN);
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
    expect(res.headers.get("Vary")).toContain("Origin");
  });
});

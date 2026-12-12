import { createRoute, z } from "@hono/zod-openapi";
import { describe, expect, it } from "vitest";
import { PROBLEM_CONTENT_TYPE } from "../../src/http/problem.js";
import { buildTestApp, MemoryRateLimitStore } from "../helpers/app.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("HTTP layer", () => {
  it("returns 404 problem details for unknown paths", async () => {
    const { app } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/nope");
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(await res.json()).toMatchObject({ type: "about:blank", title: "Not Found", status: 404 });
  });

  it("returns 405 with Allow for a known path and wrong method", async () => {
    const { app } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/v1/me", { method: "DELETE" });
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("GET, HEAD");
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
  });

  it("returns 422 problem details with field errors for validation failures", async () => {
    const { app } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    app.openapi(
      createRoute({
        method: "post",
        path: "/v1/test/validate",
        request: { body: { content: { "application/json": { schema: z.object({ name: z.string().min(1) }) } } } },
        responses: { 200: { description: "ok" } },
      }),
      (c) => c.body(null, 200),
    );
    const res = await app.request("/v1/test/validate", {
      method: "POST",
      body: JSON.stringify({ name: 42 }),
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status).toBe(422);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    const body = (await res.json()) as { errors: { path: string }[] };
    expect(body.errors[0]?.path).toBe("name");
  });

  it("generates its own request ID and ignores the inbound one", async () => {
    const { app, logs } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/nope", { headers: { "X-Request-Id": "client-abc" } });
    const id = res.headers.get("X-Request-Id");
    expect(id).toMatch(UUID);
    expect(((await res.json()) as { requestId: string }).requestId).toBe(id);
    expect(logs.text()).toContain('"clientRequestId":"client-abc"');

    const unsafe = await app.request("/nope", { headers: { "X-Request-Id": "bad id\u0001<script>" } });
    expect(unsafe.headers.get("X-Request-Id")).toMatch(UUID);
    expect(logs.text()).not.toContain("<script>");
  });

  it("sets JSON API security headers on every response", async () => {
    const { app } = buildTestApp({ rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/nope");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it("redacts authorization headers and tokens if they ever reach a log call", () => {
    const { deps, logs } = buildTestApp();
    deps.logger.info({ headers: { authorization: "Bearer fake.token.value", cookie: "sid=fake" }, token: "fake-token" }, "x");
    expect(logs.text()).not.toContain("fake.token.value");
    expect(logs.text()).not.toContain("sid=fake");
    expect(logs.text()).not.toContain("fake-token");
  });
});

import { describe, expect, it, vi } from "vitest";
import { PROBLEM_CONTENT_TYPE } from "../../src/http/problem.js";
import { buildTestApp, MemoryRateLimitStore } from "../helpers/app.js";

function setup() {
  const { app } = buildTestApp({
    rateLimitStore: new MemoryRateLimitStore(),
    bodyLimitOverrides: { "/v1/test/webhook": 256 * 1024 },
  });
  const parsed = vi.fn();
  // Test-only routes: a handler that would parse the body if it ever ran.
  app.post("/v1/test/echo", async (c) => {
    parsed();
    return c.json({ size: (await c.req.text()).length });
  });
  app.post("/v1/test/webhook", async (c) => {
    parsed();
    return c.json({ size: (await c.req.text()).length });
  });
  return { app, parsed };
}

function chunkedBody(totalBytes: number): ReadableStream<Uint8Array> {
  const chunk = new Uint8Array(4096).fill(97);
  let sent = 0;
  return new ReadableStream({
    pull(controller) {
      if (sent >= totalBytes) {
        controller.close();
        return;
      }
      controller.enqueue(chunk);
      sent += chunk.length;
    },
  });
}

describe("AC3 body size cap", () => {
  it("AC3: returns 413 problem details for a body over the cap (Content-Length) without parsing it", async () => {
    const { app, parsed } = setup();
    const body = "x".repeat(32 * 1024 + 1);
    const res = await app.request("/v1/test/echo", {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json", "Content-Length": String(body.length) },
    });
    expect(res.status).toBe(413);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(await res.json()).toMatchObject({ status: 413, title: "Content Too Large" });
    expect(parsed).not.toHaveBeenCalled();
  });

  it("AC3: returns 413 for a streamed body without Content-Length that grows past the cap", async () => {
    const { app, parsed } = setup();
    const res = await app.request("/v1/test/echo", {
      method: "POST",
      body: chunkedBody(1024 * 1024),
      headers: { "Content-Type": "application/json", "Transfer-Encoding": "chunked" },
      duplex: "half",
    });
    expect(res.status).toBe(413);
    expect(parsed).not.toHaveBeenCalled();
  });

  it("AC3: rejects an oversized body on a real route (GET /v1/me) before auth or routing", async () => {
    const { app } = setup();
    const body = "x".repeat(40_000);
    const res = await app.request("/v1/me", { method: "POST", body, headers: { "Content-Length": String(body.length) } });
    expect(res.status).toBe(413);
  });

  it("AC3: allows a body at the cap and honours a per-route override", async () => {
    const { app, parsed } = setup();
    const atCap = "x".repeat(32 * 1024);
    const ok = await app.request("/v1/test/echo", { method: "POST", body: atCap, headers: { "Content-Length": String(atCap.length) } });
    expect(ok.status).toBe(200);

    const big = "x".repeat(200 * 1024);
    const hook = await app.request("/v1/test/webhook", { method: "POST", body: big, headers: { "Content-Length": String(big.length) } });
    expect(hook.status).toBe(200);
    const tooBig = "x".repeat(256 * 1024 + 1);
    const rejected = await app.request("/v1/test/webhook", {
      method: "POST",
      body: tooBig,
      headers: { "Content-Length": String(tooBig.length) },
    });
    expect(rejected.status).toBe(413);
    expect(parsed).toHaveBeenCalledTimes(2);
  });
});

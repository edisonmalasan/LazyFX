import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { describe, expect, it, vi } from "vitest";
import { PROBLEM_CONTENT_TYPE } from "../../src/http/problem.js";
import { buildTestApp, MemoryRateLimitStore } from "../helpers/app.js";

function setup() {
  const { app, logs } = buildTestApp({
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
  return { app, parsed, logs };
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

  it("AC3: rejects a non-numeric Content-Length with 400 without parsing", async () => {
    const { app, parsed } = setup();
    const res = await app.request("/v1/test/echo", { method: "POST", body: "{}", headers: { "Content-Length": "abc" } });
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(parsed).not.toHaveBeenCalled();
  });

  it("AC3: a genuinely streamed body with no Content-Length over a real socket gets 413", async () => {
    const { app, parsed } = setup();
    const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 });
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    try {
      const result = await new Promise<{ status: number; contentType: string | undefined; sentContentLength: boolean }>(
        (resolve, reject) => {
          const req = httpRequest({ host: "127.0.0.1", port, path: "/v1/test/echo", method: "POST" }, (res) => {
            res.resume();
            resolve({
              status: res.statusCode ?? 0,
              contentType: res.headers["content-type"],
              sentContentLength: req.hasHeader("content-length"),
            });
          });
          req.on("error", (err: NodeJS.ErrnoException) => {
            // The server may close the socket once it has answered; that is fine.
            if (err.code !== "ECONNRESET" && err.code !== "EPIPE") reject(err);
          });
          const chunk = Buffer.alloc(4096, 97);
          let sent = 0;
          const pump = () => {
            while (sent < 1024 * 1024) {
              sent += chunk.length;
              if (!req.write(chunk)) {
                req.once("drain", pump);
                return;
              }
            }
            req.end();
          };
          pump();
        },
      );
      expect(result.sentContentLength).toBe(false);
      expect(result.status).toBe(413);
      expect(result.contentType).toBe(PROBLEM_CONTENT_TYPE);
      expect(parsed).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });

  it("AC3: rejects a duplicate Content-Length (5, 5) with 400", async () => {
    const { app, parsed } = setup();
    const res = await app.request("/v1/test/echo", { method: "POST", body: "hello", headers: { "Content-Length": "5, 5" } });
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(parsed).not.toHaveBeenCalled();
  });

  it("AC3: a body stream that fails mid-way (client abort) gets 400, not 500", async () => {
    const { app, parsed, logs } = setup();
    let sent = false;
    const failing = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (!sent) {
          sent = true;
          controller.enqueue(new Uint8Array(1024).fill(97));
          return;
        }
        controller.error(new Error("client aborted"));
      },
    });
    const res = await app.request("/v1/test/echo", { method: "POST", body: failing, duplex: "half" });
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(parsed).not.toHaveBeenCalled();
    expect(logs.text()).toContain("http.body_aborted");
    expect(logs.text()).not.toContain("http.unhandled_error");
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

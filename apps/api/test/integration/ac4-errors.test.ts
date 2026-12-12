import { afterAll, describe, expect, it } from "vitest";
import { sql } from "kysely";
import { PROBLEM_CONTENT_TYPE } from "../../src/http/problem.js";
import { buildTestApp, MemoryRateLimitStore, testConfig } from "../helpers/app.js";
import { integrationDb } from "./db.js";

const { db, url } = integrationDb();
afterAll(() => db.destroy());

function appWithFailingRoutes() {
  const built = buildTestApp({ db, config: testConfig({}, url) });
  // Test-only routes that fail the way real handlers can.
  built.app.get("/v1/test/throw", () => {
    throw new Error("SELECT secret_column FROM internal_table WHERE token = 'fake'");
  });
  built.app.get("/v1/test/sql", async (c) => {
    await sql`select * from table_that_does_not_exist`.execute(db);
    return c.body(null, 204);
  });
  return built;
}

describe("AC4 server errors leak nothing", () => {
  it.each(["/v1/test/throw", "/v1/test/sql"])("AC4: %s → generic 500 problem details", async (path) => {
    const { app, logs } = appWithFailingRoutes();
    const res = await app.request(path);
    expect(res.status).toBe(500);
    expect(res.headers.get("Content-Type")).toBe(PROBLEM_CONTENT_TYPE);
    const text = await res.text();
    const body = JSON.parse(text) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["requestId", "status", "title", "type"]);
    expect(body).toMatchObject({ type: "about:blank", title: "Internal Server Error", status: 500 });
    for (const leak of ["SELECT", "select", "table_that_does_not_exist", "internal_table", "at ", ".ts", "Error:", "stack", "fake"]) {
      expect(text).not.toContain(leak);
    }
    expect(logs.text()).toContain("http.unhandled_error");
  });

  it("AC4: health returns 503 problem details without database details when the database is down", async () => {
    const { app } = buildTestApp({ config: testConfig(), rateLimitStore: new MemoryRateLimitStore() });
    const res = await app.request("/v1/health");
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(text).not.toMatch(/ECONNREFUSED|127\.0\.0\.1|postgres/i);
  });

  it("health returns ok when the database answers", async () => {
    const { app } = buildTestApp({ db, config: testConfig({}, url) });
    const res = await app.request("/v1/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});

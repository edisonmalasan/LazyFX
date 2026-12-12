import { describe, expect, it } from "vitest";
import { KeygenClient, KeygenError } from "../../src/modules/licensing/keygen.js";

const TOKEN = "fake-product-token-not-real-000000";

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

function stubFetch(responses: (Response | Error)[]) {
  const calls: Call[] = [];
  const impl = (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
      method: init?.method ?? "GET",
      headers: init?.headers as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const next = responses.shift();
    if (!next) return Promise.reject(new Error("no stubbed response"));
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  const typed: typeof fetch = impl;
  return { calls, fetch: typed };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/vnd.api+json" } });

const license = (id: string, entitlementId: string, policyId = "pol-1") => ({
  id,
  type: "licenses",
  attributes: { metadata: { entitlementId }, suspended: false },
  relationships: { policy: { data: { type: "policies", id: policyId } } },
});
const ENT = { entitlementId: "ent-1", policyId: "pol-1" };

const client = (f: typeof fetch) =>
  new KeygenClient({ baseUrl: "https://keygen.test.invalid/", accountId: "fake-account", productToken: TOKEN, timeoutMs: 50, fetch: f });

describe("Keygen client", () => {
  it("finds a license by entitlement metadata", async () => {
    const stub = stubFetch([json(200, { data: [license("lic-1", "ent-1")] })]);
    expect(await client(stub.fetch).findLicenseByEntitlement(ENT)).toBe("lic-1");
    const call = stub.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://keygen.test.invalid/v1/accounts/fake-account/licenses?metadata%5BentitlementId%5D=ent-1&limit=10");
    expect(call?.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(call?.headers.Accept).toBe("application/vnd.api+json");
  });

  it("returns null when no license has that entitlement", async () => {
    const stub = stubFetch([json(200, { data: [] })]);
    expect(await client(stub.fetch).findLicenseByEntitlement(ENT)).toBeNull();
  });

  it("does not adopt a returned license whose metadata names another entitlement (filter ignored by the server)", async () => {
    const stub = stubFetch([json(200, { data: [license("lic-other", "ent-other"), license("lic-1", "ent-1")] })]);
    expect(await client(stub.fetch).findLicenseByEntitlement(ENT)).toBe("lic-1");
    const none = stubFetch([json(200, { data: [license("lic-other", "ent-other")] })]);
    expect(await client(none.fetch).findLicenseByEntitlement(ENT)).toBeNull();
  });

  it("does not adopt a license for this entitlement under another policy, or one without metadata", async () => {
    const stub = stubFetch([json(200, { data: [license("lic-1", "ent-1", "pol-2"), { id: "lic-2", type: "licenses" }] })]);
    expect(await client(stub.fetch).findLicenseByEntitlement(ENT)).toBeNull();
  });

  it("creates a license under the product's policy with the entitlement ID as metadata", async () => {
    const stub = stubFetch([json(201, { data: { id: "lic-2", type: "licenses" } })]);
    expect(await client(stub.fetch).createLicense({ policyId: "pol-1", entitlementId: "ent-2" })).toBe("lic-2");
    expect(stub.calls[0]?.body).toEqual({
      data: {
        type: "licenses",
        attributes: { name: "entitlement ent-2", metadata: { entitlementId: "ent-2" } },
        relationships: { policy: { data: { type: "policies", id: "pol-1" } } },
      },
    });
  });

  it("suspends an active license and skips one already suspended", async () => {
    const stub = stubFetch([
      json(200, { data: { id: "lic-3", attributes: { suspended: false } } }),
      json(200, { data: { id: "lic-3", attributes: { suspended: true } } }),
      json(200, { data: { id: "lic-3", attributes: { suspended: true } } }),
    ]);
    const c = client(stub.fetch);
    await c.suspendLicense("lic-3");
    await c.suspendLicense("lic-3");
    expect(stub.calls.map((x) => `${x.method} ${new URL(x.url).pathname}`)).toEqual([
      "GET /v1/accounts/fake-account/licenses/lic-3",
      "POST /v1/accounts/fake-account/licenses/lic-3/actions/suspend",
      "GET /v1/accounts/fake-account/licenses/lic-3",
    ]);
  });

  it("errors carry the status and error codes but never the token or response text", async () => {
    const stub = stubFetch([json(403, { errors: [{ code: "TOKEN_INVALID", detail: `bad ${TOKEN}` }] })]);
    const error = await client(stub.fetch).createLicense({ policyId: "p", entitlementId: "e" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(KeygenError);
    expect((error as KeygenError).message).toBe("keygen create_license failed: 403 TOKEN_INVALID");
    expect(JSON.stringify(error)).not.toContain(TOKEN);
  });

  it("maps a timeout and a network failure without details", async () => {
    const timeout = new Error("The operation was aborted due to timeout");
    timeout.name = "TimeoutError";
    const stub = stubFetch([timeout, new Error(`connect ECONNREFUSED with ${TOKEN}`)]);
    const c = client(stub.fetch);
    await expect(c.findLicenseByEntitlement(ENT)).rejects.toThrow("keygen find_license failed: timeout");
    const err: unknown = await c.findLicenseByEntitlement(ENT).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(KeygenError);
    expect((err as KeygenError).message).toBe("keygen find_license failed: network");
    expect((err as KeygenError).message).not.toContain(TOKEN);
  });

  it("times out a slow Keygen", async () => {
    const slow = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(init.signal?.reason as Error);
        });
      })) as typeof fetch;
    await expect(client(slow).findLicenseByEntitlement(ENT)).rejects.toThrow("timeout");
  });

  it("rejects an unexpected response shape", async () => {
    const stub = stubFetch([json(201, { data: { id: "../../admin" } })]);
    await expect(client(stub.fetch).createLicense({ policyId: "p", entitlementId: "e" })).rejects.toThrow(KeygenError);
  });
});

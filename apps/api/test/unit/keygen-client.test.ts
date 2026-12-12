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
  describe("machines", () => {
    const machine = (id: string, fingerprint: string, licenseId = "lic-1") => ({
      id,
      type: "machines",
      attributes: { fingerprint, platform: "windows-x64", name: "PC" },
      relationships: { license: { data: { type: "licenses", id: licenseId } } },
    });

    it("lists machines by license and drops machines of other licenses (filter ignored by the server)", async () => {
      const stub = stubFetch([json(200, { data: [machine("m-1", "fp-1"), machine("m-2", "fp-2", "lic-other"), { id: "m-3" }] })]);
      expect(await client(stub.fetch).findMachines("lic-1")).toEqual([{ id: "m-1", fingerprint: "fp-1" }]);
      expect(stub.calls[0]?.url).toBe("https://keygen.test.invalid/v1/accounts/fake-account/machines?license=lic-1&limit=100");
    });

    it("fails closed when Keygen reports more than one page of machines (bound: 100, policies allow 1)", async () => {
      const stub = stubFetch([json(200, { data: [machine("m-1", "fp-1")], links: { next: "/v1/accounts/fake-account/machines?page[number]=2" } })]);
      await expect(client(stub.fetch).findMachines("lic-1")).rejects.toThrow("keygen find_machines failed: 502 TOO_MANY_MACHINES");
      const last = stubFetch([json(200, { data: [machine("m-1", "fp-1")], links: { next: null } })]);
      expect(await client(last.fetch).findMachines("lic-1")).toHaveLength(1);
    });

    it("creates a machine bound to the license and checks the response", async () => {
      const stub = stubFetch([json(201, { data: machine("m-1", "fp-1") }), json(201, { data: machine("m-2", "fp-x") })]);
      const c = client(stub.fetch);
      expect(await c.createMachine({ licenseId: "lic-1", fingerprint: "fp-1", platform: "windows-x64", name: "PC" })).toBe("m-1");
      expect(stub.calls[0]?.body).toEqual({
        data: {
          type: "machines",
          attributes: { fingerprint: "fp-1", platform: "windows-x64", name: "PC" },
          relationships: { license: { data: { type: "licenses", id: "lic-1" } } },
        },
      });
      await expect(c.createMachine({ licenseId: "lic-1", fingerprint: "fp-1", platform: "windows-x64", name: "PC" })).rejects.toThrow(
        "UNEXPECTED_RESPONSE",
      );
    });

    it("deletes a machine and treats an already-deleted one as success", async () => {
      const stub = stubFetch([new Response(null, { status: 204 }), json(404, { errors: [{ code: "NOT_FOUND" }] }), json(500, {})]);
      const c = client(stub.fetch);
      await c.deleteMachine("m-1");
      await c.deleteMachine("m-1");
      await expect(c.deleteMachine("m-1")).rejects.toThrow("keygen delete_machine failed: 500");
      expect(stub.calls[0]).toMatchObject({ method: "DELETE", url: "https://keygen.test.invalid/v1/accounts/fake-account/machines/m-1" });
    });

    it("checks out a machine file with the TTL and the license included", async () => {
      const certificate = "-----BEGIN MACHINE FILE-----\nZmFrZQ==\n-----END MACHINE FILE-----\n";
      const stub = stubFetch([json(200, { data: { type: "machine-files", attributes: { certificate, expiry: "2026-07-01T12:00:00.000Z" } } })]);
      const file = await client(stub.fetch).checkoutMachineFile({ machineId: "m-1", ttlSeconds: 2_592_000 });
      expect(file).toEqual({ certificate, expiresAt: new Date("2026-07-01T12:00:00.000Z") });
      expect(stub.calls[0]).toMatchObject({
        method: "POST",
        url: "https://keygen.test.invalid/v1/accounts/fake-account/machines/m-1/actions/check-out?ttl=2592000&include=license",
      });
    });

    it("rejects a machine file response without a certificate or expiry, and a TTL Keygen would refuse", async () => {
      const stub = stubFetch([json(200, { data: { attributes: { certificate: "not a file", expiry: "2026-07-01T12:00:00Z" } } })]);
      const c = client(stub.fetch);
      await expect(c.checkoutMachineFile({ machineId: "m-1", ttlSeconds: 2_592_000 })).rejects.toThrow("UNEXPECTED_RESPONSE");
      await expect(c.checkoutMachineFile({ machineId: "m-1", ttlSeconds: 60 })).rejects.toThrow("INVALID_TTL");
    });

    it.each(["../licenses", "m 1", "", "a".repeat(65)])("refuses unsafe IDs before any request (%s)", async (id) => {
      const stub = stubFetch([]);
      const c = client(stub.fetch);
      await expect(c.deleteMachine(id)).rejects.toThrow("INVALID_ID");
      await expect(c.findMachines(id)).rejects.toThrow("INVALID_ID");
      await expect(c.checkoutMachineFile({ machineId: id, ttlSeconds: 3600 })).rejects.toThrow("INVALID_ID");
      await expect(c.createMachine({ licenseId: id, fingerprint: "f", platform: "p", name: "n" })).rejects.toThrow("INVALID_ID");
      expect(stub.calls).toHaveLength(0);
    });
  });
});

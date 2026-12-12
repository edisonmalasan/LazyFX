import { randomUUID } from "node:crypto";
import { KeygenClient } from "../../src/modules/licensing/keygen.js";

interface FakeLicense {
  id: string;
  policyId: string;
  entitlementId: string;
  suspended: boolean;
}

const JSON_API = { "Content-Type": "application/vnd.api+json" };

/**
 * In-memory Keygen CE stand-in at the HTTP level. Tests drive it through the real KeygenClient
 * (`fake.client`), so the metadata lookup, policy check and response parsing are exercised.
 * Counts calls, can be told to fail, and can ignore the metadata filter the way a misconfigured
 * or older server might.
 */
export class FakeKeygen {
  readonly licenses = new Map<string, FakeLicense>();
  readonly calls = { find: 0, create: 0, suspend: 0 };
  /** Answer the next N creates with a 500 before creating. */
  failCreates = 0;
  /** Create the license, then drop the response (simulates a timeout or crash after create). */
  failAfterCreate = 0;
  failSuspends = 0;
  /** Delay inside create, to widen race windows in concurrency tests. */
  createDelayMs = 0;
  /** Return every license from the list endpoint, ignoring `metadata[entitlementId]`. */
  ignoreFilter = false;

  readonly client = new KeygenClient({
    baseUrl: "https://keygen.test.invalid",
    accountId: "fake-keygen-account",
    productToken: "fake-product-token-not-real-000000",
    timeoutMs: 5000,
    fetch: (input, init) => this.#handle(String(input instanceof Request ? input.url : input), init),
  });

  /** Adds a license that belongs to someone else, as if it already existed in Keygen. */
  addForeignLicense(policyId: string, entitlementId = randomUUID()): string {
    const id = randomUUID();
    this.licenses.set(id, { id, policyId, entitlementId, suspended: false });
    return id;
  }

  async #handle(rawUrl: string, init?: RequestInit): Promise<Response> {
    const url = new URL(rawUrl);
    const path = url.pathname.replace(/^\/v1\/accounts\/[^/]+/, "");
    const method = init?.method ?? "GET";

    if (method === "GET" && path === "/licenses") {
      this.calls.find++;
      const wanted = url.searchParams.get("metadata[entitlementId]");
      const all = [...this.licenses.values()];
      const data = (this.ignoreFilter ? all : all.filter((l) => l.entitlementId === wanted)).map(resource);
      return json(200, { data });
    }
    if (method === "POST" && path === "/licenses") {
      this.calls.create++;
      if (this.createDelayMs > 0) await new Promise((r) => setTimeout(r, this.createDelayMs));
      if (this.failCreates > 0) {
        this.failCreates--;
        return json(500, { errors: [{ code: "INTERNAL_ERROR" }] });
      }
      const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
        data: { attributes: { metadata: { entitlementId: string } }; relationships: { policy: { data: { id: string } } } };
      };
      const license: FakeLicense = {
        id: randomUUID(),
        policyId: body.data.relationships.policy.data.id,
        entitlementId: body.data.attributes.metadata.entitlementId,
        suspended: false,
      };
      this.licenses.set(license.id, license);
      if (this.failAfterCreate > 0) {
        this.failAfterCreate--;
        throw new TypeError("fetch failed");
      }
      return json(201, { data: resource(license) });
    }
    const one = /^\/licenses\/([^/]+)(\/actions\/suspend)?$/.exec(path);
    const license = one?.[1] ? this.licenses.get(one[1]) : undefined;
    if (one && method === "GET" && !one[2]) {
      return license ? json(200, { data: resource(license) }) : json(404, { errors: [{ code: "NOT_FOUND" }] });
    }
    if (one && method === "POST" && one[2]) {
      this.calls.suspend++;
      if (this.failSuspends > 0) {
        this.failSuspends--;
        return json(500, { errors: [{ code: "INTERNAL_ERROR" }] });
      }
      if (!license) return json(404, { errors: [{ code: "NOT_FOUND" }] });
      license.suspended = true;
      return json(200, { data: resource(license) });
    }
    return json(404, { errors: [{ code: "NOT_FOUND" }] });
  }
}

function resource(l: FakeLicense) {
  return {
    id: l.id,
    type: "licenses",
    attributes: { metadata: { entitlementId: l.entitlementId }, suspended: l.suspended },
    relationships: { policy: { data: { type: "policies", id: l.policyId } } },
  };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_API });
}

import { generateKeyPairSync, randomUUID, sign, type KeyObject } from "node:crypto";
import { KeygenClient } from "../../src/modules/licensing/keygen.js";

interface FakeLicense {
  id: string;
  policyId: string;
  entitlementId: string;
  suspended: boolean;
}

interface FakeMachine {
  id: string;
  licenseId: string;
  fingerprint: string;
  platform: string;
  name: string;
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
  readonly machines = new Map<string, FakeMachine>();
  readonly calls = { find: 0, create: 0, suspend: 0, listMachines: 0, createMachine: 0, deleteMachine: 0, checkout: 0 };
  /** Throwaway Ed25519 key pair standing in for the Keygen account signing key. */
  readonly signingKey: { publicKey: KeyObject; privateKey: KeyObject } = generateKeyPairSync("ed25519");
  /** Keygen's own clock, used for machine file `issued` and `expiry`. */
  now: () => Date = () => new Date();
  /** Production policy settings: one machine per license. */
  maxMachines = 1;
  failMachineCreates = 0;
  /** Create the machine, then drop the response. */
  failAfterMachineCreate = 0;
  failMachineDeletes = 0;
  failCheckouts = 0;
  machineCreateDelayMs = 0;
  machineDeleteDelayMs = 0;
  /** Return every machine from the list endpoint, ignoring `license`. */
  ignoreMachineFilter = false;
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

  totalCalls(): number {
    return Object.values(this.calls).reduce((a, b) => a + b, 0);
  }

  /** Adds a license directly, as if provisioning had created it. */
  addLicense(policyId: string, entitlementId: string): string {
    const id = randomUUID();
    this.licenses.set(id, { id, policyId, entitlementId, suspended: false });
    return id;
  }

  machinesFor(licenseId: string): FakeMachine[] {
    return [...this.machines.values()].filter((m) => m.licenseId === licenseId);
  }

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
    const machineResponse = await this.#machines(method, path, url, init);
    if (machineResponse) return machineResponse;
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

  async #machines(method: string, path: string, url: URL, init?: RequestInit): Promise<Response | undefined> {
    if (method === "GET" && path === "/machines") {
      this.calls.listMachines++;
      const license = url.searchParams.get("license");
      const all = [...this.machines.values()];
      return json(200, { data: (this.ignoreMachineFilter ? all : all.filter((m) => m.licenseId === license)).map(machineResource) });
    }
    if (method === "POST" && path === "/machines") {
      this.calls.createMachine++;
      if (this.machineCreateDelayMs > 0) await new Promise((r) => setTimeout(r, this.machineCreateDelayMs));
      if (this.failMachineCreates > 0) {
        this.failMachineCreates--;
        return json(500, { errors: [{ code: "INTERNAL_ERROR" }] });
      }
      const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
        data: { attributes: { fingerprint: string; platform: string; name: string }; relationships: { license: { data: { id: string } } } };
      };
      const licenseId = body.data.relationships.license.data.id;
      const license = this.licenses.get(licenseId);
      if (!license) return json(422, { errors: [{ code: "LICENSE_NOT_FOUND" }] });
      if (license.suspended) return json(422, { errors: [{ code: "LICENSE_SUSPENDED" }] });
      const onLicense = this.machinesFor(licenseId);
      if (onLicense.some((m) => m.fingerprint === body.data.attributes.fingerprint)) {
        return json(422, { errors: [{ code: "FINGERPRINT_TAKEN" }] });
      }
      if (onLicense.length >= this.maxMachines) return json(422, { errors: [{ code: "MACHINE_LIMIT_EXCEEDED" }] });
      const machine: FakeMachine = { id: randomUUID(), licenseId, ...body.data.attributes };
      this.machines.set(machine.id, machine);
      if (this.failAfterMachineCreate > 0) {
        this.failAfterMachineCreate--;
        throw new TypeError("fetch failed");
      }
      return json(201, { data: machineResource(machine) });
    }
    const one = /^\/machines\/([^/]+)(\/actions\/check-out)?$/.exec(path);
    if (!one?.[1]) return undefined;
    const machine = this.machines.get(one[1]);
    if (method === "DELETE" && !one[2]) {
      this.calls.deleteMachine++;
      if (this.machineDeleteDelayMs > 0) await new Promise((r) => setTimeout(r, this.machineDeleteDelayMs));
      if (this.failMachineDeletes > 0) {
        this.failMachineDeletes--;
        return json(500, { errors: [{ code: "INTERNAL_ERROR" }] });
      }
      if (!machine) return json(404, { errors: [{ code: "NOT_FOUND" }] });
      this.machines.delete(machine.id);
      return new Response(null, { status: 204 });
    }
    if (method === "POST" && one[2]) {
      this.calls.checkout++;
      if (this.failCheckouts > 0) {
        this.failCheckouts--;
        return json(500, { errors: [{ code: "INTERNAL_ERROR" }] });
      }
      if (!machine) return json(404, { errors: [{ code: "NOT_FOUND" }] });
      const ttl = Number(url.searchParams.get("ttl") ?? "2629746");
      const issued = this.now();
      const expiry = new Date(issued.getTime() + ttl * 1000);
      const included = url.searchParams.get("include") === "license" ? [resource(this.licenses.get(machine.licenseId) as FakeLicense)] : [];
      const enc = Buffer.from(
        JSON.stringify({ data: machineResource(machine), included, meta: { issued: issued.toISOString(), expiry: expiry.toISOString(), ttl } }),
      ).toString("base64");
      const sig = sign(null, Buffer.from(`machine/${enc}`), this.signingKey.privateKey).toString("base64");
      const doc = Buffer.from(JSON.stringify({ enc, sig, alg: "base64+ed25519" })).toString("base64");
      const certificate = `-----BEGIN MACHINE FILE-----\n${(doc.match(/.{1,80}/g) ?? []).join("\n")}\n-----END MACHINE FILE-----\n`;
      return json(200, {
        data: {
          id: randomUUID(),
          type: "machine-files",
          attributes: { certificate, ttl, issued: issued.toISOString(), expiry: expiry.toISOString() },
          relationships: { machine: { data: { type: "machines", id: machine.id } } },
        },
      });
    }
    return undefined;
  }
}

function machineResource(m: FakeMachine) {
  return {
    id: m.id,
    type: "machines",
    attributes: { fingerprint: m.fingerprint, platform: m.platform, name: m.name },
    relationships: { license: { data: { type: "licenses", id: m.licenseId } } },
  };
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

/** A Keygen machine on a license. The raw fingerprint stays inside the API process and Keygen. */
export interface KeygenMachine {
  id: string;
  fingerprint: string;
}

/** A signed machine file (Ed25519, `base64+ed25519`) and its expiry. */
export interface MachineFile {
  certificate: string;
  expiresAt: Date;
}

/**
 * Licensing service. The API talks to Keygen CE through this interface so tests can inject a fake.
 * Only the API holds the product token; clients never get a Keygen token, so machines are created
 * and deleted only through the API.
 */
export interface LicenseService {
  /**
   * Finds the license created for an entitlement, or null. A license counts only if its metadata
   * names this entitlement and it belongs to the expected policy.
   */
  findLicenseByEntitlement(input: { entitlementId: string; policyId: string }): Promise<string | null>;
  createLicense(input: { policyId: string; entitlementId: string }): Promise<string>;
  /** Suspends a license. Succeeds if it is already suspended. */
  suspendLicense(licenseId: string): Promise<void>;
  /** Machines bound to a license. Machines Keygen returns for another license are dropped. */
  findMachines(licenseId: string): Promise<KeygenMachine[]>;
  /** Creates a machine bound to the license and returns its ID. */
  createMachine(input: { licenseId: string; fingerprint: string; platform: string; name: string }): Promise<string>;
  /** Deletes a machine. Succeeds if it is already gone. */
  deleteMachine(machineId: string): Promise<void>;
  /** Checks out a signed machine file that includes the license, valid for `ttlSeconds`. */
  checkoutMachineFile(input: { machineId: string; ttlSeconds: number }): Promise<MachineFile>;
}

/** Error that is safe to log: status and Keygen error codes only, never tokens, URLs with secrets or bodies. */
export class KeygenError extends Error {
  override readonly name = "KeygenError";
  constructor(
    readonly operation: string,
    readonly status: number | "timeout" | "network",
    readonly codes: readonly string[] = [],
  ) {
    super(`keygen ${operation} failed: ${String(status)}${codes.length > 0 ? ` ${codes.join(",")}` : ""}`);
  }
}

export interface KeygenClientOptions {
  baseUrl: string;
  accountId: string;
  /** Product-scoped token. Kept private; never logged or included in errors. */
  productToken: string;
  timeoutMs: number;
  fetch?: typeof fetch;
}

const JSON_API = "application/vnd.api+json";
const ID = /^[A-Za-z0-9-]{1,64}$/;

interface JsonApiResponse {
  data?: unknown;
  links?: { next?: unknown };
  errors?: { code?: unknown }[];
}

/** fetch-based Keygen CE client using a product-scoped token. */
export class KeygenClient implements LicenseService {
  readonly #base: string;
  readonly #token: string;
  readonly #timeoutMs: number;
  readonly #fetch: typeof fetch;

  constructor(options: KeygenClientOptions) {
    this.#base = `${options.baseUrl.replace(/\/+$/, "")}/v1/accounts/${encodeURIComponent(options.accountId)}`;
    this.#token = options.productToken;
    this.#timeoutMs = options.timeoutMs;
    this.#fetch = options.fetch ?? fetch;
  }

  async findLicenseByEntitlement(input: { entitlementId: string; policyId: string }): Promise<string | null> {
    const query = new URLSearchParams({ "metadata[entitlementId]": input.entitlementId, limit: "10" });
    const body = await this.#request("find_license", "GET", `/licenses?${query.toString()}`);
    const data = Array.isArray(body.data) ? (body.data as unknown[]) : [];
    // Never trust the server-side filter alone: adopt only a license that is provably ours.
    const match = data.find((item) => matchesEntitlement(item, input.entitlementId, input.policyId));
    return match ? licenseId(match, "find_license") : null;
  }

  async createLicense(input: { policyId: string; entitlementId: string }): Promise<string> {
    const body = await this.#request("create_license", "POST", "/licenses", {
      data: {
        type: "licenses",
        attributes: { name: `entitlement ${input.entitlementId}`, metadata: { entitlementId: input.entitlementId } },
        relationships: { policy: { data: { type: "policies", id: input.policyId } } },
      },
    });
    return licenseId(body.data, "create_license");
  }

  async suspendLicense(licenseId: string): Promise<void> {
    if (!ID.test(licenseId)) {
      throw new KeygenError("suspend_license", 400, ["INVALID_ID"]);
    }
    const current = await this.#request("read_license", "GET", `/licenses/${licenseId}`);
    if (isSuspended(current.data)) {
      return;
    }
    await this.#request("suspend_license", "POST", `/licenses/${licenseId}/actions/suspend`);
  }

  async findMachines(licenseId: string): Promise<KeygenMachine[]> {
    assertId(licenseId, "find_machines");
    const query = new URLSearchParams({ license: licenseId, limit: "100" });
    const body = await this.#request("find_machines", "GET", `/machines?${query.toString()}`);
    // Production policies allow one machine per license, so one page of 100 is always enough.
    // If Keygen reports another page, fail closed instead of acting on a partial list.
    if (hasNextPage(body)) {
      throw new KeygenError("find_machines", 502, ["TOO_MANY_MACHINES"]);
    }
    const data = Array.isArray(body.data) ? (body.data as unknown[]) : [];
    // Never trust the server-side filter alone: keep only machines provably on this license.
    return data.flatMap((item) => {
      const machine = parseMachine(item);
      return machine && machine.licenseId === licenseId ? [{ id: machine.id, fingerprint: machine.fingerprint }] : [];
    });
  }

  async createMachine(input: { licenseId: string; fingerprint: string; platform: string; name: string }): Promise<string> {
    assertId(input.licenseId, "create_machine");
    const body = await this.#request("create_machine", "POST", "/machines", {
      data: {
        type: "machines",
        attributes: { fingerprint: input.fingerprint, platform: input.platform, name: input.name },
        relationships: { license: { data: { type: "licenses", id: input.licenseId } } },
      },
    });
    const machine = parseMachine(body.data);
    if (machine?.licenseId !== input.licenseId || machine.fingerprint !== input.fingerprint) {
      throw new KeygenError("create_machine", 502, ["UNEXPECTED_RESPONSE"]);
    }
    return machine.id;
  }

  async deleteMachine(machineId: string): Promise<void> {
    assertId(machineId, "delete_machine");
    try {
      await this.#request("delete_machine", "DELETE", `/machines/${machineId}`);
    } catch (error) {
      if (error instanceof KeygenError && error.status === 404) return;
      throw error;
    }
  }

  async checkoutMachineFile(input: { machineId: string; ttlSeconds: number }): Promise<MachineFile> {
    assertId(input.machineId, "checkout_machine_file");
    if (!Number.isInteger(input.ttlSeconds) || input.ttlSeconds < 3600 || input.ttlSeconds > 31_556_952) {
      throw new KeygenError("checkout_machine_file", 400, ["INVALID_TTL"]);
    }
    const query = new URLSearchParams({ ttl: String(input.ttlSeconds), include: "license" });
    const body = await this.#request("checkout_machine_file", "POST", `/machines/${input.machineId}/actions/check-out?${query.toString()}`);
    const attributes = (body.data as { attributes?: { certificate?: unknown; expiry?: unknown } } | null)?.attributes;
    const certificate = attributes?.certificate;
    const expiry = typeof attributes?.expiry === "string" ? new Date(attributes.expiry) : undefined;
    if (
      typeof certificate !== "string" ||
      certificate.length > 256 * 1024 ||
      !certificate.startsWith("-----BEGIN MACHINE FILE-----") ||
      !expiry ||
      Number.isNaN(expiry.getTime())
    ) {
      throw new KeygenError("checkout_machine_file", 502, ["UNEXPECTED_RESPONSE"]);
    }
    return { certificate, expiresAt: expiry };
  }

  async #request(operation: string, method: string, path: string, payload?: unknown): Promise<JsonApiResponse> {
    const headers: Record<string, string> = { Accept: JSON_API, Authorization: `Bearer ${this.#token}` };
    if (payload !== undefined) headers["Content-Type"] = JSON_API;
    let res: Response;
    try {
      res = await this.#fetch(`${this.#base}${path}`, {
        method,
        headers,
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
        signal: AbortSignal.timeout(this.#timeoutMs),
        redirect: "error",
      });
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      throw new KeygenError(operation, timedOut ? "timeout" : "network");
    }
    let body: JsonApiResponse;
    try {
      const text = await res.text();
      body = text ? (JSON.parse(text) as JsonApiResponse) : {};
    } catch {
      body = {};
    }
    if (!res.ok) {
      const codes = (body.errors ?? [])
        .map((e) => (typeof e.code === "string" && /^[A-Z_]{1,64}$/.test(e.code) ? e.code : undefined))
        .filter((c): c is string => c !== undefined);
      throw new KeygenError(operation, res.status, codes);
    }
    return body;
  }
}

function hasNextPage(body: JsonApiResponse): boolean {
  const next = body.links?.next;
  return typeof next === "string" && next.length > 0;
}

function assertId(id: string, operation: string): void {
  if (!ID.test(id)) {
    throw new KeygenError(operation, 400, ["INVALID_ID"]);
  }
}

function parseMachine(item: unknown): { id: string; fingerprint: string; licenseId: unknown } | undefined {
  const machine = item as {
    id?: unknown;
    type?: unknown;
    attributes?: { fingerprint?: unknown };
    relationships?: { license?: { data?: { id?: unknown } } };
  } | null;
  const id = machine?.id;
  const fingerprint = machine?.attributes?.fingerprint;
  if (machine?.type !== "machines" || typeof id !== "string" || !ID.test(id) || typeof fingerprint !== "string") {
    return undefined;
  }
  return { id, fingerprint, licenseId: machine.relationships?.license?.data?.id };
}

function licenseId(data: unknown, operation: string): string {
  const id = (data as { id?: unknown } | null)?.id;
  if (typeof id !== "string" || !ID.test(id)) {
    throw new KeygenError(operation, 502, ["UNEXPECTED_RESPONSE"]);
  }
  return id;
}

function matchesEntitlement(item: unknown, entitlementId: string, policyId: string): boolean {
  const license = item as {
    attributes?: { metadata?: { entitlementId?: unknown } };
    relationships?: { policy?: { data?: { id?: unknown } } };
  } | null;
  return (
    license?.attributes?.metadata?.entitlementId === entitlementId &&
    license.relationships?.policy?.data?.id === policyId
  );
}

function isSuspended(data: unknown): boolean {
  return (data as { attributes?: { suspended?: unknown } } | null)?.attributes?.suspended === true;
}

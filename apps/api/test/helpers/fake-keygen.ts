import { randomUUID } from "node:crypto";
import type { LicenseService } from "../../src/modules/licensing/keygen.js";

interface FakeLicense {
  id: string;
  policyId: string;
  entitlementId: string;
  suspended: boolean;
}

/**
 * In-memory Keygen stand-in. Counts calls, stores licenses with their entitlement metadata so the
 * lookup-before-create path is exercised, and can be told to fail.
 */
export class FakeKeygen implements LicenseService {
  readonly licenses = new Map<string, FakeLicense>();
  readonly calls = { find: 0, create: 0, suspend: 0 };
  /** Fail the next N create calls before creating. */
  failCreates = 0;
  /** Create the license, then fail the call (simulates a lost response or a crash after create). */
  failAfterCreate = 0;
  failSuspends = 0;
  /** Delay inside create, to widen race windows in concurrency tests. */
  createDelayMs = 0;

  findLicenseByEntitlement(entitlementId: string): Promise<string | null> {
    this.calls.find++;
    const found = [...this.licenses.values()].find((l) => l.entitlementId === entitlementId);
    return Promise.resolve(found?.id ?? null);
  }

  async createLicense(input: { policyId: string; entitlementId: string }): Promise<string> {
    this.calls.create++;
    if (this.createDelayMs > 0) await new Promise((r) => setTimeout(r, this.createDelayMs));
    if (this.failCreates > 0) {
      this.failCreates--;
      throw new Error("fake keygen: create failed");
    }
    const id = randomUUID();
    this.licenses.set(id, { id, policyId: input.policyId, entitlementId: input.entitlementId, suspended: false });
    if (this.failAfterCreate > 0) {
      this.failAfterCreate--;
      throw new Error("fake keygen: response lost after create");
    }
    return id;
  }

  suspendLicense(licenseId: string): Promise<void> {
    this.calls.suspend++;
    if (this.failSuspends > 0) {
      this.failSuspends--;
      return Promise.reject(new Error("fake keygen: suspend failed"));
    }
    const license = this.licenses.get(licenseId);
    if (!license) return Promise.reject(new Error("fake keygen: not found"));
    license.suspended = true;
    return Promise.resolve();
  }
}

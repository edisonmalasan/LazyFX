import type { Transaction } from "kysely";
import type { Config } from "../../config.js";
import type { Db } from "../../db/client.js";
import type { Database, EntitlementStatus } from "../../db/schema.js";
import { ApiError } from "../../http/problem.js";
import type { Logger } from "../../logger.js";
import { recordAudit } from "../audit/audit.js";
import { KeygenError, type LicenseService } from "../licensing/keygen.js";
import { hashFingerprint, sameHash } from "./fingerprint.js";

const DAY_MS = 86_400_000;

export interface DeviceDeps {
  db: Db;
  licenses: LicenseService;
  log: Logger;
  config: Pick<Config, "FINGERPRINT_PEPPER" | "TRANSFER_LIMIT_COUNT" | "TRANSFER_LIMIT_WINDOW_DAYS" | "OFFLINE_FILE_TTL_DAYS">;
  clock: () => Date;
}

export interface DeviceSummary {
  activatedAt: Date;
  platform: string;
  name: string;
}

export interface OwnedProduct {
  id: string;
  status: Exclude<EntitlementStatus, "revoked">;
  product: { slug: string; name: string };
  createdAt: Date;
  device: DeviceSummary | null;
}

/** The caller's own non-revoked entitlements with their product and active device. */
export async function listOwned(db: Db, accountId: string): Promise<OwnedProduct[]> {
  const rows = await db
    .selectFrom("entitlements as e")
    .innerJoin("products as p", "p.id", "e.product_id")
    .leftJoin("device_activations as d", (join) => join.onRef("d.entitlement_id", "=", "e.id").on("d.deactivated_at", "is", null))
    .select([
      "e.id",
      "e.status",
      "e.created_at",
      "p.slug",
      "p.name as product_name",
      "d.activated_at",
      "d.platform",
      "d.name as device_name",
    ])
    .where("e.account_id", "=", accountId)
    .where("e.status", "in", ["active", "pending_license"])
    .orderBy("e.created_at", "asc")
    .orderBy("e.id", "asc")
    .execute();
  return rows.map((row) => ({
    id: row.id,
    status: row.status === "active" ? "active" : "pending_license",
    product: { slug: row.slug, name: row.product_name },
    createdAt: row.created_at,
    device:
      row.activated_at !== null && row.platform !== null && row.device_name !== null
        ? { activatedAt: row.activated_at, platform: row.platform, name: row.device_name }
        : null,
  }));
}

type Trx = Transaction<Database>;

interface LockedEntitlement {
  id: string;
  account_id: string;
  order_id: string;
  status: EntitlementStatus;
  keygen_license_id: string | null;
}

/**
 * Loads and row-locks the entitlement only if the caller owns it. Another account's ID and an
 * unknown ID both return 404, so the response does not reveal whether the ID exists.
 */
async function lockOwned(trx: Trx, entitlementId: string, accountId: string): Promise<LockedEntitlement> {
  const ent = await trx
    .selectFrom("entitlements")
    .select(["id", "account_id", "order_id", "status", "keygen_license_id"])
    .where("id", "=", entitlementId)
    .where("account_id", "=", accountId)
    .forUpdate()
    .executeTakeFirst();
  if (!ent) {
    throw new ApiError(404, { detail: "No owned product with that ID." });
  }
  return ent;
}

/** Refuses revoked ownership (403) and ownership whose license is not provisioned yet (409). */
function requireLicensed(ent: LockedEntitlement): string {
  if (ent.status === "revoked") {
    throw new ApiError(403, { detail: "This ownership was revoked." });
  }
  if (ent.status !== "active" || ent.keygen_license_id === null) {
    throw new ApiError(409, { detail: "The license for this product is not ready yet. Try again shortly." });
  }
  return ent.keygen_license_id;
}

async function activeDevice(trx: Trx, entitlementId: string) {
  return trx
    .selectFrom("device_activations")
    .select(["id", "keygen_machine_id", "fingerprint_hash", "platform", "name", "activated_at"])
    .where("entitlement_id", "=", entitlementId)
    .where("deactivated_at", "is", null)
    .executeTakeFirst();
}

/** Maps Keygen failures to a 503 that reveals nothing; the client may retry. */
async function keygenCall<T>(log: Logger, entitlementId: string, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof KeygenError) {
      log.error({ event: "device.keygen_failed", entitlementId, err: error }, "license service call failed");
      throw new ApiError(503, { detail: "The license service is unavailable. Try again." });
    }
    throw error;
  }
}

export interface ActivationInput {
  fingerprint: string;
  platform: string;
  name: string;
}

export interface ActivationResult {
  created: boolean;
  device: DeviceSummary;
}

/**
 * Activates the entitlement on one device.
 *
 * The entitlement row lock serializes concurrent activations, so two different fingerprints can
 * never both get a machine. The Keygen call happens inside the transaction: if it fails, nothing is
 * recorded and the client can retry. Machines on the license that our database does not know about
 * (left by a crash after Keygen created one) are adopted when the fingerprint matches and removed
 * otherwise; only the API holds a Keygen token, so no one else can create them.
 */
export async function activate(deps: DeviceDeps, accountId: string, entitlementId: string, input: ActivationInput): Promise<ActivationResult> {
  const { db, licenses, log } = deps;
  const fingerprintHash = hashFingerprint(deps.config.FINGERPRINT_PEPPER, input.fingerprint);

  return db.transaction().execute(async (trx) => {
    const ent = await lockOwned(trx, entitlementId, accountId);
    const licenseId = requireLicensed(ent);

    const current = await activeDevice(trx, ent.id);
    if (current) {
      if (sameHash(current.fingerprint_hash, fingerprintHash)) {
        return { created: false, device: { activatedAt: current.activated_at, platform: current.platform, name: current.name } };
      }
      log.info({ event: "device.activation_refused", entitlementId: ent.id, reason: "device_active" }, "activation refused");
      throw new ApiError(409, { detail: "Another device is active. Deactivate it first to transfer the license." });
    }

    const machineId = await keygenCall(log, ent.id, async () => {
      const existing = await licenses.findMachines(licenseId);
      let adopted: string | undefined;
      for (const machine of existing) {
        if (adopted === undefined && machine.fingerprint === input.fingerprint) {
          adopted = machine.id;
          continue;
        }
        await licenses.deleteMachine(machine.id);
        log.warn({ event: "device.orphan_machine_removed", entitlementId: ent.id, machineId: machine.id }, "unrecorded machine removed");
      }
      return adopted ?? (await licenses.createMachine({ licenseId, ...input }));
    });

    const activatedAt = deps.clock();
    await trx
      .insertInto("device_activations")
      .values({
        entitlement_id: ent.id,
        account_id: ent.account_id,
        keygen_machine_id: machineId,
        fingerprint_hash: fingerprintHash,
        platform: input.platform,
        name: input.name,
        activated_at: activatedAt,
      })
      .execute();
    await recordAudit(trx, {
      kind: "device.activated",
      accountId: ent.account_id,
      orderId: ent.order_id,
      entitlementId: ent.id,
      details: { licenseId, machineId },
    });
    log.info({ event: "device.activated", entitlementId: ent.id, machineId }, "device activated");
    return { created: true, device: { activatedAt, platform: input.platform, name: input.name } };
  });
}

/**
 * Deactivates the active device (a transfer). Revoked ownership is refused (403) without touching Keygen. Deactivations in the rolling window are counted from
 * `device_activations`; at the limit the API answers 429 with Retry-After and changes nothing.
 * If Keygen fails, the row stays active and the client can retry; a machine already gone counts as deleted.
 */
export async function deactivate(deps: DeviceDeps, accountId: string, entitlementId: string): Promise<void> {
  const { db, licenses, log, config } = deps;

  await db.transaction().execute(async (trx) => {
    const ent = await lockOwned(trx, entitlementId, accountId);
    if (ent.status === "revoked") {
      throw new ApiError(403, { detail: "This ownership was revoked." });
    }
    const current = await activeDevice(trx, ent.id);
    if (!current) {
      throw new ApiError(409, { detail: "No device is active for this product." });
    }

    const now = deps.clock();
    // Clocks can differ between instances; never record a deactivation before its activation.
    const deactivatedAt = now < current.activated_at ? current.activated_at : now;
    const windowMs = config.TRANSFER_LIMIT_WINDOW_DAYS * DAY_MS;
    const counted = await trx
      .selectFrom("device_activations")
      .select("deactivated_at")
      .where("entitlement_id", "=", ent.id)
      .where("deactivated_at", ">", new Date(now.getTime() - windowMs))
      .orderBy("deactivated_at", "asc")
      .execute();
    if (counted.length >= config.TRANSFER_LIMIT_COUNT) {
      // The limit frees up when enough of the oldest counted transfers have left the window.
      const freeing = counted[counted.length - config.TRANSFER_LIMIT_COUNT]?.deactivated_at ?? now;
      const retryAfter = Math.max(1, Math.ceil((freeing.getTime() + windowMs - now.getTime()) / 1000));
      log.warn({ event: "device.transfer_limited", entitlementId: ent.id }, "transfer limit reached");
      throw new ApiError(429, {
        detail: `Transfer limit reached (${config.TRANSFER_LIMIT_COUNT} per ${config.TRANSFER_LIMIT_WINDOW_DAYS} days).`,
        headers: { "Retry-After": String(retryAfter) },
      });
    }

    await keygenCall(log, ent.id, () => licenses.deleteMachine(current.keygen_machine_id));
    await trx.updateTable("device_activations").set({ deactivated_at: deactivatedAt }).where("id", "=", current.id).execute();
    await recordAudit(trx, {
      kind: "device.transferred",
      accountId: ent.account_id,
      orderId: ent.order_id,
      entitlementId: ent.id,
      details: { machineId: current.keygen_machine_id },
    });
    log.info({ event: "device.transferred", entitlementId: ent.id, machineId: current.keygen_machine_id }, "device deactivated");
  });
}

export interface IssuedMachineFile {
  certificate: string;
  expiresAt: Date;
}

/** Issues a signed offline machine file for the active device, only to the device with that fingerprint. */
export async function issueMachineFile(deps: DeviceDeps, accountId: string, entitlementId: string, fingerprint: string): Promise<IssuedMachineFile> {
  const { db, licenses, log, config } = deps;
  const fingerprintHash = hashFingerprint(config.FINGERPRINT_PEPPER, fingerprint);

  return db.transaction().execute(async (trx) => {
    const ent = await lockOwned(trx, entitlementId, accountId);
    const licenseId = requireLicensed(ent);
    const current = await activeDevice(trx, ent.id);
    if (!current) {
      throw new ApiError(409, { detail: "No device is active for this product. Activate first." });
    }
    if (!sameHash(current.fingerprint_hash, fingerprintHash)) {
      log.warn({ event: "device.offline_file_refused", entitlementId: ent.id, reason: "fingerprint_mismatch" }, "offline file refused");
      throw new ApiError(403, { detail: "This device is not the active device for this product." });
    }
    const file = await keygenCall(log, ent.id, () =>
      licenses.checkoutMachineFile({ machineId: current.keygen_machine_id, ttlSeconds: config.OFFLINE_FILE_TTL_DAYS * 86_400 }),
    );
    await recordAudit(trx, {
      kind: "device.offline_file_issued",
      accountId: ent.account_id,
      orderId: ent.order_id,
      entitlementId: ent.id,
      details: { licenseId, machineId: current.keygen_machine_id, expiresAt: file.expiresAt.toISOString() },
    });
    log.info({ event: "device.offline_file_issued", entitlementId: ent.id, machineId: current.keygen_machine_id }, "offline file issued");
    return file;
  });
}

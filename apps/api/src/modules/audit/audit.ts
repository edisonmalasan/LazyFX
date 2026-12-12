import type { Kysely } from "kysely";
import type { Database } from "../../db/schema.js";

export type AuditKind =
  | "order.granted"
  | "order.needs_review"
  | "order.refunded"
  | "entitlement.license_provisioned"
  | "entitlement.revoked"
  | "entitlement.license_suspended"
  | "device.activated"
  | "device.transferred"
  | "device.offline_file_issued"
  | "download.issued";

export interface AuditEvent {
  kind: AuditKind;
  accountId?: string | null;
  orderId?: string | null;
  entitlementId?: string | null;
  /** Non-personal IDs only (e.g. Keygen license or machine ID, provider order ID). Never fingerprints or their hashes. */
  details?: Record<string, string>;
}

/** Writes one audit row. Pass a transaction to make it part of the same change. */
export async function recordAudit(db: Kysely<Database>, event: AuditEvent): Promise<void> {
  await db
    .insertInto("audit_events")
    .values({
      kind: event.kind,
      account_id: event.accountId ?? null,
      order_id: event.orderId ?? null,
      entitlement_id: event.entitlementId ?? null,
      details: JSON.stringify(event.details ?? {}),
    })
    .execute();
}

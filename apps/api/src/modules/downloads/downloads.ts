import type { Db } from "../../db/client.js";
import { ApiError } from "../../http/problem.js";
import type { Logger } from "../../logger.js";
import { recordAudit } from "../audit/audit.js";
import type { DownloadStorage } from "./storage.js";

/** Installer platforms offered for download. */
export const PLATFORMS = ["macos-arm64", "macos-x64", "windows-x64"] as const;
export type Platform = (typeof PLATFORMS)[number];

export interface DownloadDeps {
  db: Db;
  storage: DownloadStorage;
  log: Logger;
  ttlSeconds: number;
  clock: () => Date;
}

export interface IssuedDownload {
  url: string;
  expiresAt: Date;
  sha256: string;
  version: string;
  platform: Platform;
}

/**
 * Issues a short-lived signed link to the latest published release of an owned product.
 * Another account's ID and an unknown ID both return 404; revoked ownership returns 403.
 * The latest release is the one published most recently (ties broken by creation time).
 */
export async function issueDownload(deps: DownloadDeps, accountId: string, entitlementId: string, platform: Platform): Promise<IssuedDownload> {
  const { db, log } = deps;
  const ent = await db
    .selectFrom("entitlements")
    .select(["id", "account_id", "order_id", "product_id", "status"])
    .where("id", "=", entitlementId)
    .where("account_id", "=", accountId)
    .executeTakeFirst();
  if (!ent) {
    throw new ApiError(404, { detail: "No owned product with that ID." });
  }
  if (ent.status === "revoked") {
    log.info({ event: "download.refused", entitlementId: ent.id, reason: "revoked" }, "download refused");
    throw new ApiError(403, { detail: "This ownership was revoked." });
  }

  const now = deps.clock();
  const release = await db
    .selectFrom("releases")
    .select(["id", "version", "platform", "object_key", "sha256"])
    .where("product_id", "=", ent.product_id)
    .where("platform", "=", platform)
    .where("published_at", "is not", null)
    .where("published_at", "<=", now)
    .orderBy("published_at", "desc")
    .orderBy("created_at", "desc")
    .limit(1)
    .executeTakeFirst();
  if (!release) {
    throw new ApiError(404, { detail: "No published release for this platform." });
  }

  const filename = release.object_key.split("/").pop() ?? release.object_key;
  const url = await deps.storage.presignGet({ key: release.object_key, filename, expiresInSeconds: deps.ttlSeconds, signedAt: now });
  await recordAudit(db, {
    kind: "download.issued",
    accountId: ent.account_id,
    orderId: ent.order_id,
    entitlementId: ent.id,
    details: { releaseId: release.id },
  });
  log.info({ event: "download.issued", entitlementId: ent.id, releaseId: release.id }, "download issued");
  return { url, expiresAt: new Date(now.getTime() + deps.ttlSeconds * 1000), sha256: release.sha256, version: release.version, platform };
}

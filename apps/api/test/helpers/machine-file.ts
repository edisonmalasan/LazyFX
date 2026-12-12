import { verify, type KeyObject } from "node:crypto";

export interface VerifiedMachineFile {
  valid: boolean;
  reason: string;
  fingerprint?: string;
  licenseId?: string;
  licensePolicyId?: string;
  issued?: Date;
  expiry?: Date;
}

/**
 * Offline check of a Keygen machine file the way a plugin verifier would do it (test-only copy of the
 * logic, not shared with the plugins repo): signature, expiry, fingerprint and the included license.
 */
export function verifyMachineFile(certificate: string, publicKey: KeyObject, opts: { fingerprint: string; now: Date }): VerifiedMachineFile {
  const body = certificate.replace("-----BEGIN MACHINE FILE-----", "").replace("-----END MACHINE FILE-----", "").replace(/\s+/g, "");
  let doc: { enc?: unknown; sig?: unknown; alg?: unknown };
  try {
    doc = JSON.parse(Buffer.from(body, "base64").toString("utf8")) as typeof doc;
  } catch {
    return { valid: false, reason: "malformed" };
  }
  if (doc.alg !== "base64+ed25519" || typeof doc.enc !== "string" || typeof doc.sig !== "string") return { valid: false, reason: "algorithm" };
  if (!verify(null, Buffer.from(`machine/${doc.enc}`), publicKey, Buffer.from(doc.sig, "base64"))) return { valid: false, reason: "signature" };
  const payload = JSON.parse(Buffer.from(doc.enc, "base64").toString("utf8")) as {
    data: { attributes: { fingerprint: string } };
    included?: { type: string; id: string; relationships?: { policy?: { data?: { id?: string } } } }[];
    meta: { issued?: string; expiry?: string };
  };
  if (!payload.meta.expiry) return { valid: false, reason: "no expiry" };
  const expiry = new Date(payload.meta.expiry);
  if (opts.now > expiry) return { valid: false, reason: "expired" };
  if (payload.data.attributes.fingerprint !== opts.fingerprint) return { valid: false, reason: "fingerprint" };
  const license = (payload.included ?? []).find((i) => i.type === "licenses");
  if (!license) return { valid: false, reason: "no license" };
  return {
    valid: true,
    reason: "ok",
    fingerprint: payload.data.attributes.fingerprint,
    licenseId: license.id,
    ...(license.relationships?.policy?.data?.id ? { licensePolicyId: license.relationships.policy.data.id } : {}),
    ...(payload.meta.issued ? { issued: new Date(payload.meta.issued) } : {}),
    expiry,
  };
}

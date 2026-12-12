import { createHmac, timingSafeEqual } from "node:crypto";

/** HMAC-SHA256 (hex) of a device fingerprint, keyed with the server pepper. The raw fingerprint is never stored. */
export function hashFingerprint(pepper: string, fingerprint: string): string {
  return createHmac("sha256", pepper).update(fingerprint, "utf8").digest("hex");
}

/** Constant-time comparison of two hex hashes. */
export function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

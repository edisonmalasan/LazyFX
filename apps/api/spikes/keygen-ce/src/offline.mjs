// Offline machine file verification. Uses only the account's Ed25519 public key.
// No network access. This is the logic a plugin would embed.
import { createPublicKey, verify } from 'node:crypto';

export function publicKeyFromHex(hex) {
  const x = Buffer.from(hex.trim(), 'hex').toString('base64url');
  return createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' });
}

// Returns { valid, reason, machine, license, expiry }.
export function verifyMachineFile(certificate, publicKey, { fingerprint, now = new Date() } = {}) {
  const body = certificate
    .replace('-----BEGIN MACHINE FILE-----', '')
    .replace('-----END MACHINE FILE-----', '')
    .replace(/\s+/g, '');
  let doc;
  try {
    doc = JSON.parse(Buffer.from(body, 'base64').toString('utf8'));
  } catch {
    return { valid: false, reason: 'malformed file' };
  }
  const { enc, sig, alg } = doc;
  if (alg !== 'base64+ed25519') return { valid: false, reason: `unsupported algorithm ${alg}` };

  const ok = verify(null, Buffer.from(`machine/${enc}`), publicKey, Buffer.from(sig, 'base64'));
  if (!ok) return { valid: false, reason: 'signature invalid' };

  const payload = JSON.parse(Buffer.from(enc, 'base64').toString('utf8'));
  const { issued, expiry } = payload.meta;
  if (expiry && now > new Date(expiry)) return { valid: false, reason: 'expired', expiry };
  if (issued && now < new Date(issued)) return { valid: false, reason: 'issued in the future (clock tampering?)' };

  const machine = payload.data;
  if (fingerprint && machine.attributes.fingerprint !== fingerprint) {
    return { valid: false, reason: 'fingerprint mismatch' };
  }
  const license = (payload.included ?? []).find((i) => i.type === 'licenses');
  return { valid: true, reason: 'ok', machine, license, expiry };
}

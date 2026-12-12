import { errors, jwtVerify, type JWTVerifyGetKey } from "jose";

/** Asymmetric algorithms only (RFC 8725 §3.1). `none` and HS* are never accepted. */
export const ALLOWED_ALGORITHMS = ["RS256", "ES256", "EdDSA"] as const;
export const CLOCK_TOLERANCE_SECONDS = 30;
const MAX_TOKEN_LENGTH = 8192;
// Auth scheme names are case-insensitive (RFC 9110, section 11.1); the token charset already covers both cases.
const BEARER = /^bearer +([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*)$/i;

export interface VerifiedIdentity {
  issuer: string;
  subject: string;
}

export type VerifyFailure =
  | { ok: false; kind: "rejected"; reason: string }
  | { ok: false; kind: "unavailable"; reason: string };

export type VerifyResult = { ok: true; identity: VerifiedIdentity } | VerifyFailure;

export interface VerifyOptions {
  jwks: JWTVerifyGetKey;
  issuer: string;
  audience: string;
  now: Date;
}

/** Checks a Bearer header. Reasons are jose error codes or our own labels, never token contents. */
export async function verifyBearer(header: string | undefined, options: VerifyOptions): Promise<VerifyResult> {
  if (!header) {
    return { ok: false, kind: "rejected", reason: "missing_token" };
  }
  if (header.length > MAX_TOKEN_LENGTH) {
    return { ok: false, kind: "rejected", reason: "token_too_long" };
  }
  const match = BEARER.exec(header);
  if (!match?.[1]) {
    return { ok: false, kind: "rejected", reason: "malformed_authorization" };
  }
  try {
    const { payload } = await jwtVerify(match[1], tagKeySourceFailures(options.jwks), {
      issuer: options.issuer,
      audience: options.audience,
      algorithms: [...ALLOWED_ALGORITHMS],
      requiredClaims: ["iss", "aud", "exp", "sub"],
      clockTolerance: CLOCK_TOLERANCE_SECONDS,
      currentDate: options.now,
    });
    const subject = payload.sub;
    if (typeof subject !== "string" || subject.length === 0 || subject.length > 255) {
      return { ok: false, kind: "rejected", reason: "invalid_subject" };
    }
    return { ok: true, identity: { issuer: options.issuer, subject } };
  } catch (error) {
    if (error instanceof KeySourceError) {
      return { ok: false, kind: "unavailable", reason: error.reason };
    }
    if (error instanceof errors.JOSEError) {
      return { ok: false, kind: "rejected", reason: error.code };
    }
    throw error;
  }
}

/** Marks a failure of the key resolver itself (fetch, HTTP, network, timeout, invalid key set). */
class KeySourceError extends Error {
  override readonly name = "KeySourceError";
  constructor(
    readonly reason: string,
    options: { cause: unknown },
  ) {
    super("key source unavailable", options);
  }
}

/**
 * Wraps the key resolver so its own failures are tagged before jwtVerify sees them. Only the
 * resolver's token-driven outcomes (no key or several keys match the token's header) stay 401.
 * Errors raised while verifying the token itself never pass through here, so they stay 401 too.
 */
function tagKeySourceFailures(resolve: JWTVerifyGetKey): JWTVerifyGetKey {
  return async (header, token) => {
    try {
      return await resolve(header, token);
    } catch (error) {
      if (error instanceof errors.JWKSNoMatchingKey || error instanceof errors.JWKSMultipleMatchingKeys) {
        throw error;
      }
      throw new KeySourceError(error instanceof errors.JOSEError ? error.code : "jwks_fetch_failed", { cause: error });
    }
  };
}

import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, UnsecuredJWT, type JWTPayload, type JWTVerifyGetKey } from "jose";

export const TEST_ISSUER = "https://auth.test.invalid";
export const TEST_AUDIENCE = "lazyfx-api-test";
const KID = "test-key-1";

/** Throwaway signing keys and a local JWKS. Nothing here touches the network. */
export async function createTestIssuer() {
  const { privateKey, publicKey } = await generateKeyPair("ES256", { extractable: true });
  const other = await generateKeyPair("ES256", { extractable: true });
  const jwk = { ...(await exportJWK(publicKey)), kid: KID, alg: "ES256", use: "sig" };
  const jwks: JWTVerifyGetKey = createLocalJWKSet({ keys: [jwk] });

  const claims = (subject: string, overrides: JWTPayload = {}): JWTPayload => ({
    iss: TEST_ISSUER,
    aud: TEST_AUDIENCE,
    sub: subject,
    ...overrides,
  });

  const sign = async (subject: string, opts: { overrides?: JWTPayload; expiresIn?: string | number; key?: Parameters<SignJWT["sign"]>[0] } = {}) =>
    new SignJWT(claims(subject, opts.overrides))
      .setProtectedHeader({ alg: "ES256", kid: KID, typ: "JWT" })
      .setIssuedAt()
      .setExpirationTime(opts.expiresIn ?? "5m")
      .sign(opts.key ?? privateKey);

  return {
    jwks,
    /** Valid token for `subject`. */
    token: (subject: string) => sign(subject),
    expired: (subject: string) => sign(subject, { expiresIn: Math.floor(Date.now() / 1000) - 3600 }),
    wrongSignature: (subject: string) => sign(subject, { key: other.privateKey }),
    wrongIssuer: (subject: string) => sign(subject, { overrides: { iss: "https://evil.test.invalid" } }),
    wrongAudience: (subject: string) => sign(subject, { overrides: { aud: "someone-else" } }),
    hs256: (subject: string) =>
      new SignJWT(claims(subject))
        .setProtectedHeader({ alg: "HS256", kid: KID, typ: "JWT" })
        .setExpirationTime("5m")
        .sign(new TextEncoder().encode("fake-test-hmac-secret-not-real-0000000000")),
    algNone: (subject: string) => new UnsecuredJWT(claims(subject)).setExpirationTime("5m").encode(),
  };
}

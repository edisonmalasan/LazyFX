import { errors } from "jose";
import { describe, expect, it } from "vitest";
import { verifyBearer } from "../../src/auth/verify.js";
import { createTestIssuer, TEST_AUDIENCE, TEST_ISSUER } from "../helpers/tokens.js";

describe("verifyBearer (unit)", async () => {
  const issuer = await createTestIssuer();
  const opts = { jwks: issuer.jwks, issuer: TEST_ISSUER, audience: TEST_AUDIENCE, now: new Date() };
  const bearer = async (t: Promise<string> | string) => `Bearer ${await t}`;

  it("accepts a valid ES256 token", async () => {
    const result = await verifyBearer(await bearer(issuer.token("user-1")), opts);
    expect(result).toEqual({ ok: true, identity: { issuer: TEST_ISSUER, subject: "user-1" } });
  });

  it("keeps token-side JOSE errors at 401 even with a working key source", async () => {
    const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
    const valid = await issuer.token("user-1");
    const [, payload, signature] = valid.split(".");
    // Unknown critical header parameter: jose raises JOSENotSupported while checking the token.
    const crit = `Bearer ${b64({ alg: "ES256", kid: "test-key-1", crit: ["x-unknown"], "x-unknown": 1 })}.${payload ?? ""}.${signature ?? ""}`;
    expect(await verifyBearer(crit, opts)).toEqual({ ok: false, kind: "rejected", reason: "ERR_JOSE_NOT_SUPPORTED" });
    // Header that is not JSON.
    const garbled = `Bearer ${Buffer.from("not json").toString("base64url")}.${payload ?? ""}.${signature ?? ""}`;
    expect(await verifyBearer(garbled, opts)).toEqual({ ok: false, kind: "rejected", reason: "ERR_JWS_INVALID" });
    // Unknown kid: the resolver itself rejects the token, which is still the token's fault.
    const unknownKid = `Bearer ${b64({ alg: "ES256", kid: "no-such-key" })}.${payload ?? ""}.${signature ?? ""}`;
    expect(await verifyBearer(unknownKid, opts)).toEqual({ ok: false, kind: "rejected", reason: "ERR_JWKS_NO_MATCHING_KEY" });
  });

  it("returns unavailable when the key resolver itself fails, whatever it throws", async () => {
    const token = `Bearer ${await issuer.token("user-1")}`;
    const throwing = [new errors.JOSEError("fake generic failure"), new errors.JWKSTimeout(), new TypeError("fetch failed")];
    for (const thrown of throwing) {
      const result = await verifyBearer(token, { ...opts, jwks: () => Promise.reject(thrown) });
      expect(result).toMatchObject({ ok: false, kind: "unavailable" });
    }
  });

  it("accepts the Bearer scheme in any case", async () => {
    const token = await issuer.token("user-1");
    for (const scheme of ["bearer", "BEARER", "BeArEr"]) {
      expect((await verifyBearer(`${scheme} ${token}`, opts)).ok).toBe(true);
    }
  });

  it.each([
    ["missing", () => Promise.resolve(undefined), "missing_token"],
    ["not bearer", () => Promise.resolve("Basic Zm9vOmJhcg=="), "malformed_authorization"],
    ["expired", async () => bearer(issuer.expired("u")), "ERR_JWT_EXPIRED"],
    ["wrong signature", async () => bearer(issuer.wrongSignature("u")), "ERR_JWS_SIGNATURE_VERIFICATION_FAILED"],
    ["wrong issuer", async () => bearer(issuer.wrongIssuer("u")), "ERR_JWT_CLAIM_VALIDATION_FAILED"],
    ["wrong audience", async () => bearer(issuer.wrongAudience("u")), "ERR_JWT_CLAIM_VALIDATION_FAILED"],
    ["HS256", async () => bearer(issuer.hs256("u")), "ERR_JOSE_ALG_NOT_ALLOWED"],
    ["alg none", async () => bearer(issuer.algNone("u")), "ERR_JOSE_ALG_NOT_ALLOWED"],
  ])("rejects %s", async (_name, header, reason) => {
    const result = await verifyBearer(await header(), opts);
    expect(result).toEqual({ ok: false, kind: "rejected", reason });
  });
});

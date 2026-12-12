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

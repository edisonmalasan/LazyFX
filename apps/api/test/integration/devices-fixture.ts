import { randomUUID } from "node:crypto";
import type { Db } from "../../src/db/client.js";
import type { EntitlementStatus } from "../../src/db/schema.js";
import type { FakeKeygen } from "../helpers/fake-keygen.js";
import { TEST_ISSUER } from "../helpers/tokens.js";

export interface Owned {
  accountId: string;
  entitlementId: string;
  licenseId: string | null;
  policyId: string;
}

/**
 * Inserts an account that owns `productSlug` (fake data only): intent, paid order and entitlement.
 * `active` entitlements get a license in the fake Keygen; `revoked` ones get a suspended license.
 */
export async function ownProduct(
  db: Db,
  keygen: FakeKeygen,
  subject: string,
  opts: { status?: EntitlementStatus; productSlug?: string } = {},
): Promise<Owned> {
  const status = opts.status ?? "active";
  await db.insertInto("accounts").values({ issuer: TEST_ISSUER, subject }).onConflict((oc) => oc.columns(["issuer", "subject"]).doNothing()).execute();
  const account = await db.selectFrom("accounts").select("id").where("issuer", "=", TEST_ISSUER).where("subject", "=", subject).executeTakeFirstOrThrow();
  const product = await db
    .selectFrom("products")
    .select(["id", "keygen_policy_id", "provider_variant_id"])
    .where("slug", "=", opts.productSlug ?? "sample-plugin-alpha")
    .executeTakeFirstOrThrow();
  const intent = await db
    .insertInto("checkout_intents")
    .values({ account_id: account.id, product_id: product.id, expires_at: new Date(Date.UTC(2030, 0, 1)) })
    .returning("id")
    .executeTakeFirstOrThrow();
  const order = await db
    .insertInto("orders")
    .values({
      provider: "lemonsqueezy",
      provider_order_id: `fake-${randomUUID()}`,
      provider_variant_id: product.provider_variant_id,
      intent_id: intent.id,
      account_id: account.id,
      status: status === "revoked" ? "refunded" : "paid",
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  const ent = await db
    .insertInto("entitlements")
    .values({ account_id: account.id, order_id: order.id, product_id: product.id, status: "pending_license" })
    .returning("id")
    .executeTakeFirstOrThrow();
  let licenseId: string | null = null;
  if (status !== "pending_license") {
    licenseId = keygen.addLicense(product.keygen_policy_id, ent.id);
    const license = keygen.licenses.get(licenseId);
    if (license && status === "revoked") license.suspended = true;
    await db
      .updateTable("entitlements")
      .set({ status, keygen_license_id: licenseId, ...(status === "revoked" ? { license_suspended_at: new Date() } : {}) })
      .where("id", "=", ent.id)
      .execute();
  }
  return { accountId: account.id, entitlementId: ent.id, licenseId, policyId: product.keygen_policy_id };
}

/** Fake fingerprints: 32 hex characters, clearly synthetic. */
export const FP_A = "fa000000000000000000000000000a01";
export const FP_B = "fb000000000000000000000000000b02";
export const FP_C = "fc000000000000000000000000000c03";

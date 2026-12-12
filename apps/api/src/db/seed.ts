import type { Db } from "./client.js";

/**
 * Clearly fake catalog rows for local development. Policy and variant IDs are placeholders: point
 * keygen_policy_id at a policy in your local Keygen CE before provisioning licenses.
 */
export const FAKE_PRODUCTS = [
  {
    slug: "sample-plugin-alpha",
    name: "Sample Plugin Alpha (fake)",
    status: "active" as const,
    keygen_policy_id: "00000000-0000-4000-8000-00000000a001",
    provider_variant_id: "900001",
  },
  {
    slug: "sample-plugin-beta",
    name: "Sample Plugin Beta (fake, inactive)",
    status: "inactive" as const,
    keygen_policy_id: "00000000-0000-4000-8000-00000000b002",
    provider_variant_id: "900002",
  },
];

/** Inserts or updates the fake products by slug. Safe to run more than once. */
export async function seedProducts(db: Db): Promise<number> {
  for (const product of FAKE_PRODUCTS) {
    await db
      .insertInto("products")
      .values(product)
      .onConflict((oc) =>
        oc.column("slug").doUpdateSet({
          name: product.name,
          status: product.status,
          keygen_policy_id: product.keygen_policy_id,
          provider_variant_id: product.provider_variant_id,
        }),
      )
      .execute();
  }
  return FAKE_PRODUCTS.length;
}

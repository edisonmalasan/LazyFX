import { sql } from "kysely";
import { afterAll, describe, expect, it } from "vitest";
import { createMigrator } from "../../src/db/migrator.js";
import { integrationDb } from "./db.js";

const { db } = integrationDb();
afterAll(() => db.destroy());

const tables = async () =>
  (await sql<{ table_name: string }>`select table_name from information_schema.tables where table_schema = 'public'`.execute(db)).rows
    .map((r) => r.table_name)
    .sort();

describe("migrations", () => {
  it("0004_devices: Postgres allows only one active device row per entitlement (partial unique index)", async () => {
    const def = await sql<{ indexdef: string }>`select indexdef from pg_indexes where indexname = 'device_activations_one_active_idx'`.execute(db);
    expect(def.rows[0]?.indexdef).toMatch(/CREATE UNIQUE INDEX .* \(entitlement_id\) WHERE \(deactivated_at IS NULL\)/);

    await sql`truncate table device_activations, audit_events, entitlements, webhook_events, orders, checkout_intents, releases, products, accounts, rate_limits`.execute(db);
    const account = await db.insertInto("accounts").values({ issuer: "https://issuer.test.invalid", subject: "fake-migration-subject" }).returning("id").executeTakeFirstOrThrow();
    const product = await db
      .insertInto("products")
      .values({ slug: "fake-migration-product", name: "Fake", keygen_policy_id: "fake-policy", provider_variant_id: "fake-variant" })
      .returning("id")
      .executeTakeFirstOrThrow();
    const order = await db
      .insertInto("orders")
      .values({ provider: "fake", provider_order_id: "fake-order", account_id: account.id, status: "paid" })
      .returning("id")
      .executeTakeFirstOrThrow();
    const ent = await db
      .insertInto("entitlements")
      .values({ account_id: account.id, order_id: order.id, product_id: product.id })
      .returning("id")
      .executeTakeFirstOrThrow();
    const row = (machine: string, deactivated: Date | null) => ({
      entitlement_id: ent.id,
      account_id: account.id,
      keygen_machine_id: machine,
      fingerprint_hash: "0".repeat(64),
      platform: "windows-x64",
      name: "Fake PC",
      activated_at: new Date(Date.UTC(2026, 0, 1)),
      deactivated_at: deactivated,
    });
    await db.insertInto("device_activations").values(row("m-1", null)).execute();
    await expect(db.insertInto("device_activations").values(row("m-2", null)).execute()).rejects.toMatchObject({ code: "23505" });
    // Deactivated rows (transfer history) are not limited.
    await db.insertInto("device_activations").values([row("m-3", new Date(Date.UTC(2026, 0, 2))), row("m-4", new Date(Date.UTC(2026, 0, 3)))]).execute();
    await sql`truncate table device_activations, audit_events, entitlements, webhook_events, orders, checkout_intents, releases, products, accounts, rate_limits`.execute(db);
  });

  it("0004_devices rolls back and re-applies cleanly", async () => {
    const migrator = createMigrator(db);
    expect(await tables()).toContain("device_activations");
    const down = await migrator.migrateDown();
    expect(down.error).toBeUndefined();
    expect(down.results?.[0]).toMatchObject({ migrationName: "0004_devices", status: "Success" });
    expect(await tables()).not.toContain("device_activations");
    expect(await tables()).toContain("entitlements");
    const up = await migrator.migrateToLatest();
    expect(up.error).toBeUndefined();
    expect(await tables()).toContain("device_activations");
  });

  it("0003_purchases rolls back and re-applies cleanly", async () => {
    const migrator = createMigrator(db);
    const purchaseTables = ["audit_events", "checkout_intents", "entitlements", "orders", "products", "releases", "webhook_events"];
    expect(await tables()).toEqual(expect.arrayContaining(purchaseTables));

    // 0004 depends on 0003's tables, so roll both back.
    const down4 = await migrator.migrateDown();
    expect(down4.error).toBeUndefined();
    const down = await migrator.migrateDown();
    expect(down.error).toBeUndefined();
    expect(down.results?.[0]).toMatchObject({ migrationName: "0003_purchases", status: "Success" });
    const after = await tables();
    for (const t of purchaseTables) expect(after).not.toContain(t);
    expect(after).toContain("accounts");

    const up = await migrator.migrateToLatest();
    expect(up.error).toBeUndefined();
    expect(await tables()).toEqual(expect.arrayContaining(purchaseTables));
  });
});

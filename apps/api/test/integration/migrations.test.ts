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
  it("0003_purchases rolls back and re-applies cleanly", async () => {
    const migrator = createMigrator(db);
    const purchaseTables = ["audit_events", "checkout_intents", "entitlements", "orders", "products", "releases", "webhook_events"];
    expect(await tables()).toEqual(expect.arrayContaining(purchaseTables));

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

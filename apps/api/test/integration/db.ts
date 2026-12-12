import { sql } from "kysely";
import { inject } from "vitest";
import { createDb, type Db } from "../../src/db/client.js";

export function integrationDb(): { db: Db; url: string } {
  const url = inject("databaseUrl");
  return { db: createDb(url, 10), url };
}

export async function resetTables(db: Db): Promise<void> {
  await sql`truncate table device_activations, audit_events, entitlements, webhook_events, orders, checkout_intents, releases, products, accounts, rate_limits`.execute(db);
}

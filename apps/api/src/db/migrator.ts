import { Migrator } from "kysely/migration";
import type { Db } from "./client.js";
import { migrations } from "./migrations/index.js";

/** Migrations are bundled statically so they work the same from `src` (tsx) and `dist`. */
export function createMigrator(db: Db): Migrator {
  return new Migrator({ db, provider: { getMigrations: () => Promise.resolve(migrations) } });
}

export async function migrateToLatest(db: Db): Promise<void> {
  const { error, results } = await createMigrator(db).migrateToLatest();
  const failed = results?.find((r) => r.status === "Error");
  if (error || failed) {
    throw new Error(`Migration failed${failed ? ` at ${failed.migrationName}` : ""}`, { cause: error });
  }
}

import { ConfigError, loadDatabaseUrl } from "../config.js";
import { createDb } from "../db/client.js";
import { createMigrator } from "../db/migrator.js";

const command = process.argv[2];
if (command !== "up" && command !== "down" && command !== "status") {
  process.stderr.write("usage: migrate <up|down|status>\n");
  process.exit(2);
}

let url: string;
try {
  url = loadDatabaseUrl(process.env);
} catch (error) {
  process.stderr.write(`${error instanceof ConfigError ? error.message : "Invalid configuration"}\n`);
  process.exit(1);
}

const db = createDb(url, 1);
const migrator = createMigrator(db);
let exitCode = 0;
try {
  if (command === "status") {
    for (const m of await migrator.getMigrations()) {
      process.stdout.write(`${m.executedAt ? "applied" : "pending"}  ${m.name}${m.executedAt ? `  ${m.executedAt.toISOString()}` : ""}\n`);
    }
  } else {
    const { error, results } = command === "up" ? await migrator.migrateToLatest() : await migrator.migrateDown();
    for (const r of results ?? []) {
      process.stdout.write(`${r.status.padEnd(8)} ${r.direction.toLowerCase().padEnd(4)} ${r.migrationName}\n`);
    }
    if (results?.length === 0) process.stdout.write("nothing to do\n");
    if (error) {
      process.stderr.write(`migration failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
      exitCode = 1;
    }
  }
} catch (error) {
  // Driver errors can be verbose; print the message only, never connection details.
  process.stderr.write(`migration failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  exitCode = 1;
} finally {
  await db.destroy();
}
process.exit(exitCode);

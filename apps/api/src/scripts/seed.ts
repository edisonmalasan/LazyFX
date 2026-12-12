import { ConfigError, loadDatabaseUrl } from "../config.js";
import { createDb } from "../db/client.js";
import { seedProducts } from "../db/seed.js";

let url: string;
try {
  url = loadDatabaseUrl(process.env);
} catch (error) {
  process.stderr.write(`${error instanceof ConfigError ? error.message : "Invalid configuration"}\n`);
  process.exit(1);
}
const db = createDb(url, 1);
let exitCode = 0;
try {
  const count = await seedProducts(db);
  process.stdout.write(`seeded ${count} fake products\n`);
} catch (error) {
  process.stderr.write(`seed failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  exitCode = 1;
} finally {
  await db.destroy();
}
process.exit(exitCode);

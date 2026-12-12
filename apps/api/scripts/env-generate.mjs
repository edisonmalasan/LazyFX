// Writes apps/api/.env for local development from .env.example, with a random Postgres password
// a random local webhook signing secret and a random fingerprint pepper.
// Refuses to overwrite an existing .env unless run with --force. Prints no secret values.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const target = new URL(".env", root);
if (existsSync(target) && !process.argv.includes("--force")) {
  process.stderr.write(".env already exists; rerun with --force to replace it\n");
  process.exit(1);
}

const password = randomBytes(24).toString("hex");
const webhookSecret = randomBytes(32).toString("hex");
const fingerprintPepper = randomBytes(32).toString("hex");
const content = readFileSync(new URL(".env.example", root), "utf8")
  .replace(/^POSTGRES_PASSWORD=.*$/m, `POSTGRES_PASSWORD=${password}`)
  .replace(/^DATABASE_URL=.*$/m, `DATABASE_URL=postgres://lazyfx:${password}@127.0.0.1:54320/lazyfx`)
  .replace(/^PAYMENT_WEBHOOK_SECRET=.*$/m, `PAYMENT_WEBHOOK_SECRET=${webhookSecret}`)
  .replace(/^FINGERPRINT_PEPPER=.*$/m, `FINGERPRINT_PEPPER=${fingerprintPepper}`);

writeFileSync(target, content, { mode: 0o600 });
process.stdout.write("wrote apps/api/.env with a random POSTGRES_PASSWORD, PAYMENT_WEBHOOK_SECRET and FINGERPRINT_PEPPER\n");
if (process.argv.includes("--force")) {
  process.stderr.write(
    "warning: an existing postgres-data volume keeps its old password. Run `docker compose down -v` " +
      "(deletes local data) before `docker compose up`, or DATABASE_URL will not match.\n",
  );
}

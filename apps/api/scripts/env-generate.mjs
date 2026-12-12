// Writes apps/api/.env for local development from .env.example, replacing every secret placeholder
// with a random local value (Postgres passwords, webhook secret, fingerprint pepper, Keygen CE secrets
// and admin password, Keygen account ID, MinIO passwords). stack:setup later writes KEYGEN_PRODUCT_TOKEN.
// Refuses to overwrite an existing .env unless run with --force. Prints no secret values.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const target = new URL(".env", root);
if (existsSync(target) && !process.argv.includes("--force")) {
  process.stderr.write(".env already exists; rerun with --force to replace it\n");
  process.exit(1);
}

const hex = (bytes) => randomBytes(bytes).toString("hex");
const password = hex(24);
const values = {
  POSTGRES_PASSWORD: password,
  DATABASE_URL: `postgres://lazyfx:${password}@127.0.0.1:54320/lazyfx`,
  PAYMENT_WEBHOOK_SECRET: hex(32),
  FINGERPRINT_PEPPER: hex(32),
  KEYGEN_ACCOUNT_ID: randomUUID(),
  S3_SECRET_ACCESS_KEY: hex(24),
  KEYGEN_POSTGRES_PASSWORD: hex(24),
  KEYGEN_ADMIN_PASSWORD: hex(24),
  KEYGEN_SECRET_KEY_BASE: hex(64),
  KEYGEN_ENCRYPTION_DETERMINISTIC_KEY: hex(16),
  KEYGEN_ENCRYPTION_PRIMARY_KEY: hex(16),
  KEYGEN_ENCRYPTION_KEY_DERIVATION_SALT: hex(16),
  MINIO_ROOT_PASSWORD: hex(24),
};

let content = readFileSync(new URL(".env.example", root), "utf8");
for (const [name, value] of Object.entries(values)) {
  const line = new RegExp(`^${name}=.*$`, "m");
  if (!line.test(content)) {
    process.stderr.write(`.env.example has no ${name} line\n`);
    process.exit(1);
  }
  content = content.replace(line, `${name}=${value}`);
}

writeFileSync(target, content, { mode: 0o600 });
process.stdout.write(`wrote apps/api/.env with random local values for: ${Object.keys(values).join(", ")}\n`);
if (process.argv.includes("--force")) {
  process.stderr.write(
    "warning: existing volumes keep their old passwords and Keygen account. Run `npm run stack:down -- --all` " +
      "(deletes local data) before `npm run stack:setup`, or the stack will not match the new .env.\n",
  );
}

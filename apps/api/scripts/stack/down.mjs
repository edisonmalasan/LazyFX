// stack:down — stops the local stack. With --all, also deletes its volumes (API database, Keygen database,
// MinIO data) and apps/api/.stack/. The untracked .env is kept; stack:setup replaces a stale Keygen token.
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const all = process.argv.includes("--all");
execFileSync("docker", ["compose", "--profile", "setup", "down", "--remove-orphans", ...(all ? ["-v"] : [])], { cwd: root, stdio: "inherit" });
if (all) rmSync(new URL("../../.stack/", import.meta.url), { recursive: true, force: true });
process.stdout.write(all ? "stack removed, volumes and .stack deleted\n" : "stack stopped (volumes kept; --all deletes them)\n");

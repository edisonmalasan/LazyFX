// Shared helpers for the local stack scripts (stack:setup, e2e). Local development only.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const API_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const STATE_DIR = new URL("../../.stack/", import.meta.url);
const STATE_FILE = new URL("state.json", STATE_DIR);
export const ENV_FILE = new URL("../../.env", import.meta.url);

/** IDs and public keys only; never tokens or passwords. */
export interface StackState {
  keygenInitialized?: boolean;
  keygenProductId?: string;
  /** Catalog slug → Keygen policy ID. */
  policies?: Record<string, string>;
  /** Keygen account Ed25519 verify key, hex of the raw 32 bytes. */
  publicKeyHex?: string;
}

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/**
 * The stack scripts create accounts, tokens, buckets and rows, so they must only ever reach the local
 * stack. Returns one message per unsafe variable, naming the variable and never its value.
 */
export function localStackProblems(environment: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  if (environment.NODE_ENV === "production") {
    problems.push("NODE_ENV is production; the stack scripts run against the local stack only");
  }
  for (const name of ["KEYGEN_URL", "S3_ENDPOINT", "DATABASE_URL"] as const) {
    let host: string | undefined;
    try {
      host = new URL(environment[name] ?? "").hostname.toLowerCase();
    } catch {
      host = undefined;
    }
    if (host === undefined || !LOCAL_HOSTS.has(host)) {
      problems.push(`${name} must point at 127.0.0.1 or localhost`);
    }
  }
  return problems;
}

/** Exits non-zero unless every service URL is local. Call before any network call or database write. */
export function requireLocalStack(script: string): void {
  const problems = localStackProblems(process.env);
  if (problems.length > 0) {
    process.stderr.write(`${script} refused: ${problems.join("; ")}\n`);
    process.exit(1);
  }
}

export function loadState(): StackState {
  return existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, "utf8")) as StackState) : {};
}

export function saveState(patch: StackState): StackState {
  mkdirSync(STATE_DIR, { recursive: true });
  const next = { ...loadState(), ...patch };
  writeFileSync(STATE_FILE, `${JSON.stringify(next, null, 2)}\n`);
  return next;
}

export function env(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set; run \`npm run env:generate -w apps/api\` first`);
  }
  return value;
}

/** Runs `docker compose` in apps/api. Output is inherited unless `quiet`. */
export function compose(args: string[], opts: { quiet?: boolean } = {}): void {
  execFileSync("docker", ["compose", ...args], { cwd: API_ROOT, stdio: opts.quiet ? "ignore" : "inherit" });
}

/** Replaces one `NAME=value` line in apps/api/.env without printing the value. */
export function writeEnvValue(name: string, value: string): void {
  const text = readFileSync(ENV_FILE, "utf8");
  const line = new RegExp(`^${name}=.*$`, "m");
  writeFileSync(ENV_FILE, line.test(text) ? text.replace(line, `${name}=${value}`) : `${text.trimEnd()}\n${name}=${value}\n`, { mode: 0o600 });
  process.env[name] = value;
}

export interface KeygenResponse {
  status: number;
  ok: boolean;
  json: { data?: unknown; errors?: { code?: string; title?: string; detail?: string }[]; meta?: unknown } | null;
}

/** Raw Keygen CE call through the local proxy. Errors carry status and codes only. */
export async function keygen(
  path: string,
  opts: { method?: string; token?: string; basic?: string; body?: unknown } = {},
): Promise<KeygenResponse> {
  const headers: Record<string, string> = { Accept: "application/vnd.api+json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/vnd.api+json";
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.basic) headers.Authorization = `Basic ${Buffer.from(opts.basic).toString("base64")}`;
  const base = `${env("KEYGEN_URL").replace(/\/+$/, "")}/v1/accounts/${env("KEYGEN_ACCOUNT_ID")}`;
  const res = await fetch(`${base}${path}`, {
    method: opts.method ?? "GET",
    headers,
    ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let json: KeygenResponse["json"];
  try {
    json = text ? (JSON.parse(text) as KeygenResponse["json"]) : null;
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, json };
}

export function errorCodes(res: KeygenResponse): string {
  return (res.json?.errors ?? []).map((e) => e.code ?? e.title ?? "?").join(",");
}

export async function waitForKeygen(timeoutMs = 240_000): Promise<void> {
  const start = Date.now();
  const url = `${env("KEYGEN_URL").replace(/\/+$/, "")}/v1/health`;
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Keygen did not become healthy within ${timeoutMs / 1000}s`);
}

/** Short-lived Keygen admin token from the local admin login. Used by stack scripts only, never by the API. */
export async function adminToken(): Promise<{ token: string; id: string }> {
  const expiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const res = await keygen("/tokens", {
    method: "POST",
    basic: `${env("KEYGEN_ADMIN_EMAIL")}:${env("KEYGEN_ADMIN_PASSWORD")}`,
    body: { data: { type: "tokens", attributes: { expiry, name: "lazyfx-stack-setup" } } },
  });
  const data = res.json?.data as { id?: string; attributes?: { token?: string } } | undefined;
  if (!res.ok || !data?.attributes?.token || !data.id) {
    throw new Error(`Keygen admin token failed: ${res.status} ${errorCodes(res)}`);
  }
  return { token: data.attributes.token, id: data.id };
}

export const PLATFORMS = ["macos-arm64", "macos-x64", "windows-x64"] as const;
export const FAKE_RELEASE_VERSION = "1.0.0";

/** Clearly fake installer bytes for a product and platform. Deterministic, so the SHA-256 is stable. */
export function fakeInstaller(slug: string, version: string, platform: string): Buffer {
  const header = `LAZYFX FAKE INSTALLER - NOT A REAL PROGRAM\nproduct=${slug}\nversion=${version}\nplatform=${platform}\n`;
  return Buffer.concat([Buffer.from(header, "utf8"), Buffer.alloc(4096, 0x2e)]);
}

export function objectKey(slug: string, version: string, platform: string): string {
  const name = slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  return `${slug}/${version}/${platform}/${name}-${version}-${platform}.zip`;
}

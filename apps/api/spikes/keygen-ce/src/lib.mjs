// Shared helpers for the Keygen CE spike. Node built-ins only.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ENV_PATH = join(ROOT, '.env');
export const STATE_DIR = join(ROOT, '.state');
const STATE_PATH = join(STATE_DIR, 'state.json');

export const KEYGEN_URL = process.env.KEYGEN_URL ?? 'http://keygen.localhost:3800';
export const HANDLER_PORT = Number(process.env.HANDLER_PORT ?? 3801);

export function loadEnv() {
  if (!existsSync(ENV_PATH)) throw new Error('Missing .env. Run `npm run env` first.');
  const env = {};
  for (const line of readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

export function loadState() {
  if (!existsSync(STATE_PATH)) return {};
  return JSON.parse(readFileSync(STATE_PATH, 'utf8'));
}

export function saveState(patch) {
  mkdirSync(STATE_DIR, { recursive: true });
  const next = { ...loadState(), ...patch };
  writeFileSync(STATE_PATH, JSON.stringify(next, null, 2));
  return next;
}

// Keygen CE runs with force_ssl. A production deploy terminates TLS at a reverse
// proxy that sets X-Forwarded-Proto. Locally we send that header directly.
export async function keygen(path, { method = 'GET', token, basic, body } = {}) {
  const env = loadEnv();
  const headers = {
    Accept: 'application/vnd.api+json',
    'X-Forwarded-Proto': 'https',
  };
  if (body) headers['Content-Type'] = 'application/vnd.api+json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (basic) headers.Authorization = `Basic ${Buffer.from(basic).toString('base64')}`;
  const url = `${KEYGEN_URL}/v1/accounts/${env.KEYGEN_ACCOUNT_ID}${path}`;
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text.slice(0, 300) }; }
  return { status: res.status, ok: res.ok, json };
}

export function errorCodes(res) {
  return (res.json?.errors ?? []).map((e) => e.code ?? e.title).join(',');
}

export async function adminToken() {
  const env = loadEnv();
  const expiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const res = await keygen('/tokens', {
    method: 'POST',
    basic: `${env.KEYGEN_ADMIN_EMAIL}:${env.KEYGEN_ADMIN_PASSWORD}`,
    body: { data: { type: 'tokens', attributes: { expiry, name: 'spike-admin' } } },
  });
  if (!res.ok) throw new Error(`admin token failed: ${res.status} ${errorCodes(res)}`);
  return res.json.data.attributes.token;
}

export async function waitForHealth(timeoutMs = 180_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${KEYGEN_URL}/v1/health`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Keygen did not become healthy within ${timeoutMs / 1000}s`);
}

export function redact(value) {
  if (typeof value !== 'string') return value;
  return value.length <= 8 ? '<redacted>' : `${value.slice(0, 4)}…<redacted>`;
}

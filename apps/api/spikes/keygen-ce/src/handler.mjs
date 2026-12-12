// Stand-in for the future LazyFX API. Two routes:
//   POST /webhooks/orders   verified purchase webhook -> provision a Keygen license
//   POST /dev/client-token  mint a short-lived license token for a signed-in user
// The second route stands in for an authenticated API call made after OAuth
// sign-in. It has no auth here because the spike has no identity provider.
import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { loadEnv, loadState, saveState, keygen, adminToken, errorCodes, HANDLER_PORT } from './lib.mjs';

const TOLERANCE_SECONDS = 300;

export function verifySignature(secret, timestamp, rawBody, header) {
  if (!timestamp || !header || !/^\d+$/.test(timestamp)) return { ok: false, reason: 'missing or malformed signature headers' };
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (age > TOLERANCE_SECONDS) return { ok: false, reason: 'timestamp outside tolerance' };
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest();
  const given = Buffer.from(header.replace(/^v1=/, ''), 'hex');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: 'bad signature' };
  return { ok: true };
}

async function findOrCreateUser(token, email) {
  const found = await keygen(`/users/${encodeURIComponent(email)}`, { token });
  if (found.ok) return found.json.data.id;
  if (found.status !== 404) throw new Error(`lookup user: ${found.status} ${errorCodes(found)}`);
  const created = await keygen('/users', {
    method: 'POST', token,
    body: { data: { type: 'users', attributes: { email } } },
  });
  if (!created.ok) throw new Error(`create user: ${created.status} ${errorCodes(created)}`);
  return created.json.data.id;
}

export async function provision(event) {
  const state = loadState();
  const policyId = state.catalog?.[event.productId];
  if (!policyId) throw new Error(`unknown product ${event.productId}`);
  const token = await adminToken();
  const userId = await findOrCreateUser(token, event.customerEmail);
  const res = await keygen('/licenses', {
    method: 'POST', token,
    body: {
      data: {
        type: 'licenses',
        attributes: { name: `order ${event.orderId}`, metadata: { orderId: event.orderId } },
        relationships: {
          policy: { data: { type: 'policies', id: policyId } },
          owner: { data: { type: 'users', id: userId } },
        },
      },
    },
  });
  if (!res.ok) throw new Error(`create license: ${res.status} ${errorCodes(res)}`);
  return { userId, licenseId: res.json.data.id };
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function handleOrderWebhook(req, res) {
  const env = loadEnv();
  const raw = await readBody(req);
  const check = verifySignature(env.WEBHOOK_SECRET, req.headers['x-lazyfx-timestamp'], raw, req.headers['x-lazyfx-signature']);
  if (!check.ok) return send(res, 401, { error: check.reason });

  const event = JSON.parse(raw);
  if (event.type !== 'order.paid') return send(res, 200, { ignored: event.type });

  // Idempotency: a replayed or retried event id returns the original result.
  const processed = loadState().processedEvents ?? {};
  if (processed[event.id]) return send(res, 200, { duplicate: true, ...processed[event.id] });

  const result = await provision(event.data);
  const state = loadState();
  // Our own ownership record. Keygen holds the license; we hold who bought what.
  const ownership = state.ownership ?? {};
  ownership[event.data.customerEmail] = { ...result, productId: event.data.productId, orderId: event.data.orderId };
  saveState({ processedEvents: { ...(state.processedEvents ?? {}), [event.id]: result }, ownership });
  return send(res, 201, { provisioned: true, ...result });
}

async function handleClientToken(req, res) {
  const { email } = JSON.parse(await readBody(req));
  const owned = loadState().ownership?.[email];
  if (!owned) return send(res, 404, { error: 'no license for this account' });
  const token = await adminToken();
  const expiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const r = await keygen(`/licenses/${owned.licenseId}/tokens`, {
    method: 'POST', token,
    body: { data: { type: 'tokens', attributes: { name: 'desktop-session', expiry } } },
  });
  if (!r.ok) return send(res, 502, { error: `token: ${r.status} ${errorCodes(r)}` });
  return send(res, 200, { licenseId: owned.licenseId, token: r.json.data.attributes.token, expiry });
}

export function startHandler(port = HANDLER_PORT) {
  const server = createServer(async (req, res) => {
    try {
      if (req.method === 'POST' && req.url === '/webhooks/orders') return await handleOrderWebhook(req, res);
      if (req.method === 'POST' && req.url === '/dev/client-token') return await handleClientToken(req, res);
      send(res, 404, { error: 'not found' });
    } catch (err) {
      send(res, 500, { error: err.message });
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startHandler();
  console.log(`handler listening on http://127.0.0.1:${HANDLER_PORT}`);
}

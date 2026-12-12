// End-to-end spike run. Prints PASS/FAIL per check and exits non-zero on any failure.
// Each run uses fresh fake ids, so it can be repeated against the same instance.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHmac, randomUUID } from 'node:crypto';
import { STATE_DIR, HANDLER_PORT, loadEnv, keygen, adminToken, waitForHealth, errorCodes, redact } from './lib.mjs';
import { startHandler } from './handler.mjs';
import { activate, deactivate, validate, checkOutMachineFile } from './client.mjs';
import { publicKeyFromHex, verifyMachineFile } from './offline.mjs';

const results = [];
function check(step, name, pass, detail = '') {
  results.push(pass);
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${step}] ${name}${detail ? `  (${detail})` : ''}`);
}

const env = loadEnv();
const HANDLER = `http://127.0.0.1:${HANDLER_PORT}`;
const run = randomUUID().slice(0, 8);
const email = `buyer-${run}@example.test`;
const fpA = `fake-fp-A-${run}`;
const fpB = `fake-fp-B-${run}`;
const DAY = 24 * 60 * 60;
const OFFLINE_TTL = 30 * DAY;

function sign(raw, ts = Math.floor(Date.now() / 1000), secret = env.WEBHOOK_SECRET) {
  return { ts: String(ts), sig: `v1=${createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex')}` };
}
async function postWebhook(raw, { ts, sig }) {
  const r = await fetch(`${HANDLER}/webhooks/orders`, {
    method: 'POST', body: raw,
    headers: { 'Content-Type': 'application/json', 'X-LazyFX-Timestamp': ts, 'X-LazyFX-Signature': sig },
  });
  return { status: r.status, body: await r.json() };
}

await waitForHealth();
const server = await startHandler();
console.log(`run=${run} customer=${email}\n`);

try {
  // ---- 1. Simulated purchase webhook ----
  const event = {
    id: `evt_${run}`,
    type: 'order.paid',
    data: { orderId: `ord_${run}`, customerEmail: email, productId: 'prod_spike_test_plugin' },
  };
  const raw = JSON.stringify(event);

  let r = await postWebhook(raw, sign(raw, undefined, 'wrong-secret'));
  check(1, 'webhook with bad signature is rejected', r.status === 401, `HTTP ${r.status} ${r.body.error}`);

  r = await postWebhook(raw, sign(raw, Math.floor(Date.now() / 1000) - 3600));
  check(1, 'webhook with stale timestamp is rejected', r.status === 401, `HTTP ${r.status} ${r.body.error}`);

  r = await postWebhook(raw, sign(raw));
  check(1, 'signed webhook is accepted', r.status === 201, `HTTP ${r.status}`);
  const licenseId = r.body.licenseId;

  r = await postWebhook(raw, sign(raw));
  check(1, 'replayed event id is ignored (idempotent)', r.status === 200 && r.body.duplicate && r.body.licenseId === licenseId,
    `HTTP ${r.status} duplicate=${r.body.duplicate}`);

  // ---- 2. Provisioning ----
  const admin = await adminToken();
  const lic = await keygen(`/licenses/${licenseId}`, { token: admin });
  const pol = await keygen(`/licenses/${licenseId}/policy`, { token: admin });
  const policy = pol.json?.data?.attributes ?? {};
  check(2, 'license exists under node-locked policy (maxMachines=1, strict, not floating)',
    lic.ok && policy.maxMachines === 1 && policy.strict === true && policy.floating === false,
    `maxMachines=${policy.maxMachines} strict=${policy.strict} floating=${policy.floating} scheme=${policy.scheme}`);
  const owner = await keygen(`/licenses/${licenseId}/owner`, { token: admin });
  check(2, 'license owner is the purchasing test account', owner.json?.data?.attributes?.email === email,
    owner.json?.data?.attributes?.email);
  const userLicenses = await keygen(`/licenses?user=${encodeURIComponent(email)}`, { token: admin });
  check(2, 'replay did not create a second license', userLicenses.json?.data?.length === 1, `count=${userLicenses.json?.data?.length}`);

  // ---- Client session: license-scoped token only ----
  const tr = await fetch(`${HANDLER}/dev/client-token`, { method: 'POST', body: JSON.stringify({ email }) });
  const { token } = await tr.json();
  check(3, 'client receives a license-scoped token (1h expiry)', tr.status === 200 && !!token, `token=${redact(token)}`);

  const escalate = await keygen('/licenses', {
    method: 'POST', token,
    body: { data: { type: 'licenses', relationships: { policy: { data: { type: 'policies', id: lic.json.data.relationships.policy.data.id } } } } },
  });
  check(3, 'license token cannot create licenses', escalate.status === 403 || escalate.status === 401,
    `HTTP ${escalate.status} ${errorCodes(escalate)}`);
  const listUsers = await keygen('/users', { token });
  check(3, 'license token cannot list users', listUsers.status === 403 || listUsers.status === 401,
    `HTTP ${listUsers.status} ${errorCodes(listUsers)}`);

  // ---- 3. Activate machine A ----
  const a = await activate(token, licenseId, fpA, 'Test PC A');
  check(3, 'activate machine A with license token', a.status === 201, `HTTP ${a.status} ${errorCodes(a)}`);
  const machineA = a.json?.data?.id;
  let v = await validate(token, licenseId, fpA);
  check(3, 'license validates for machine A fingerprint', v.json?.meta?.valid === true, v.json?.meta?.code);

  // ---- 4. Reject machine B ----
  const b1 = await activate(token, licenseId, fpB, 'Test PC B');
  check(4, 'second machine B is rejected', b1.status === 422, `HTTP ${b1.status} ${errorCodes(b1)}`);
  v = await validate(token, licenseId, fpB);
  check(4, 'license does not validate for machine B', v.json?.meta?.valid === false, v.json?.meta?.code);

  // Machine file for A, checked out before the transfer (used for the overlap check).
  const coA = await checkOutMachineFile(token, machineA, OFFLINE_TTL);
  const certA = coA.json?.data?.attributes?.certificate;

  // ---- 5. Transfer: deactivate A, activate B ----
  const d = await deactivate(token, machineA);
  check(5, 'deactivate machine A with license token', d.status === 204, `HTTP ${d.status} ${errorCodes(d)}`);
  const b2 = await activate(token, licenseId, fpB, 'Test PC B');
  check(5, 'activate machine B after transfer', b2.status === 201, `HTTP ${b2.status} ${errorCodes(b2)}`);
  const machineB = b2.json?.data?.id;
  v = await validate(token, licenseId, fpB);
  check(5, 'license validates for machine B', v.json?.meta?.valid === true, v.json?.meta?.code);
  v = await validate(token, licenseId, fpA);
  check(5, 'license no longer validates for machine A online', v.json?.meta?.valid === false, v.json?.meta?.code);

  // ---- 6. Offline machine file ----
  const co = await checkOutMachineFile(token, machineB, OFFLINE_TTL);
  const cert = co.json?.data?.attributes?.certificate;
  check(6, 'check out a 30-day signed machine file for B', co.status === 200 && !!cert, `HTTP ${co.status} ${errorCodes(co)}`);

  // From here on: no network. Only the public key and the file.
  const pub = publicKeyFromHex(readFileSync(join(STATE_DIR, 'ed25519-public.hex'), 'utf8'));
  let o = verifyMachineFile(cert, pub, { fingerprint: fpB });
  const days = o.expiry ? Math.round((new Date(o.expiry) - Date.now()) / 1000 / DAY) : null;
  check(6, 'offline verification with public key succeeds', o.valid, `${o.reason}, expires in ~${days} days, license=${o.license?.id === licenseId ? 'matches' : 'missing'}`);

  o = verifyMachineFile(cert, pub, { fingerprint: fpA });
  check(6, 'file is rejected on a different fingerprint', !o.valid, o.reason);

  const doc = JSON.parse(Buffer.from(cert.replace(/-----[A-Z ]+-----|\s/g, ''), 'base64').toString('utf8'));
  const payload = JSON.parse(Buffer.from(doc.enc, 'base64').toString('utf8'));
  payload.meta.expiry = new Date(Date.now() + 3650 * DAY * 1000).toISOString();
  const forged = { ...doc, enc: Buffer.from(JSON.stringify(payload)).toString('base64') };
  const forgedCert = `-----BEGIN MACHINE FILE-----\n${Buffer.from(JSON.stringify(forged)).toString('base64')}\n-----END MACHINE FILE-----\n`;
  o = verifyMachineFile(forgedCert, pub, { fingerprint: fpB });
  check(6, 'tampered file (expiry extended) fails verification', !o.valid && o.reason === 'signature invalid', o.reason);

  const later = new Date(Date.now() + (OFFLINE_TTL + 60) * 1000);
  o = verifyMachineFile(cert, pub, { fingerprint: fpB, now: later });
  check(6, 'file is rejected after its 30-day expiry', !o.valid && o.reason === 'expired', o.reason);

  const shortCo = await checkOutMachineFile(token, machineB, 3600);
  o = verifyMachineFile(shortCo.json.data.attributes.certificate, pub, { fingerprint: fpB, now: new Date(Date.now() + 2 * 3600 * 1000) });
  check(6, '1-hour file (minimum TTL) is rejected two hours later', !o.valid && o.reason === 'expired', o.reason);

  const tooShort = await checkOutMachineFile(token, machineB, 60);
  check(6, 'TTL below 1 hour is refused by Keygen', tooShort.status === 400 || tooShort.status === 422, `HTTP ${tooShort.status} ${errorCodes(tooShort)}`);

  // Known limit: a file issued to A before the transfer still verifies offline.
  o = verifyMachineFile(certA, pub, { fingerprint: fpA });
  console.log(`INFO  [6] overlap: machine A's pre-transfer file still verifies offline: ${o.valid} (until ${o.expiry})`);
} finally {
  server.close();
}

const failed = results.filter((p) => !p).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

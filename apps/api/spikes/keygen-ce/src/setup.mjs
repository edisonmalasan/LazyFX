// One-time Keygen CE setup: account, product, node-locked policy, public key.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, STATE_DIR, loadState, saveState, keygen, adminToken, waitForHealth, errorCodes } from './lib.mjs';

const compose = (args) => execSync(`docker compose ${args}`, { cwd: ROOT, stdio: 'inherit' });

let state = loadState();

compose('up -d --wait postgres redis');

if (!state.accountCreated) {
  // keygen:setup loads the schema and creates the singleplayer account from .env.
  // It is destructive, so it runs only once per volume (teardown resets the flag).
  compose('run --rm setup');
  state = saveState({ accountCreated: true });
}

compose('up -d web worker');
await waitForHealth();

const token = await adminToken();

if (!state.productId) {
  const res = await keygen('/products', {
    method: 'POST', token,
    body: { data: { type: 'products', attributes: { name: 'Spike Test Plugin', code: 'spike-test-plugin' } } },
  });
  if (!res.ok) throw new Error(`create product: ${res.status} ${errorCodes(res)}`);
  state = saveState({ productId: res.json.data.id });
}

if (!state.policyId) {
  const res = await keygen('/policies', {
    method: 'POST', token,
    body: {
      data: {
        type: 'policies',
        attributes: {
          name: 'Node-locked, 1 device',
          scheme: 'ED25519_SIGN',
          floating: false,
          strict: true,
          maxMachines: 1,
          overageStrategy: 'NO_OVERAGE',
          authenticationStrategy: 'TOKEN',
          requireFingerprintScope: false,
        },
        relationships: { product: { data: { type: 'products', id: state.productId } } },
      },
    },
  });
  if (!res.ok) throw new Error(`create policy: ${res.status} ${errorCodes(res)} ${JSON.stringify(res.json?.errors)}`);
  state = saveState({ policyId: res.json.data.id });
}

// Our own product catalog maps a store product id to the Keygen policy.
saveState({ catalog: { 'prod_spike_test_plugin': state.policyId } });

// The docs read the key from the Rails console (Account.sole.ed25519_public_key).
// It is stored as hex of the raw 32-byte Ed25519 public key.
const publicKeyHex = execSync(
  `docker compose exec -T web bundle exec rails runner "print Account.sole.ed25519_public_key"`,
  { cwd: ROOT, encoding: 'utf8' },
).trim().split(/\r?\n/).pop();
if (!/^[0-9a-f]{64}$/.test(publicKeyHex)) throw new Error('unexpected ed25519 key format');
writeFileSync(join(STATE_DIR, 'ed25519-public.hex'), publicKeyHex + '\n');

console.log(`Setup complete. product=${state.productId} policy=${state.policyId}`);
console.log(`Account Ed25519 public key saved to .state/ed25519-public.hex`);

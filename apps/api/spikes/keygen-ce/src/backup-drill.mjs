// Backup and restore drill for the signing key.
// 1. pg_dump the Keygen database.
// 2. Destroy the database volume.
// 3. Restore the dump into a fresh database, with the same .env.
// 4. Confirm the public key is unchanged and new machine files verify with the
//    public key saved before the drill (run `npm run e2e` afterwards).
// 5. Confirm the private key cannot be decrypted with a different ENCRYPTION_PRIMARY_KEY.
// The dump is written to .state/ (git-ignored) and contains the encrypted private key.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { ROOT, STATE_DIR, waitForHealth } from './lib.mjs';

const sh = (cmd, opts = {}) => execSync(cmd, { cwd: ROOT, encoding: 'utf8', ...opts });
const readKey = (extra = '') => {
  try {
    return sh(`docker compose run --rm -T ${extra} web bundle exec rails runner "print Account.sole.ed25519_private_key.present? ? Account.sole.ed25519_public_key : 'NO_KEY'"`, { stdio: ['ignore', 'pipe', 'pipe'] })
      .trim().split(/\r?\n/).pop();
  } catch (err) {
    const decryptError = /ActiveRecord::Encryption::Errors::Decryption/.test(String(err.stderr) + String(err.stdout));
    return decryptError ? 'DECRYPTION_ERROR' : `ERROR ${err.status}`;
  }
};

const before = readFileSync(join(STATE_DIR, 'ed25519-public.hex'), 'utf8').trim();
const dumpPath = join(STATE_DIR, 'keygen.dump');

console.log('1. Dumping database');
writeFileSync(dumpPath, sh('docker compose exec -T postgres pg_dump -U keygen -d keygen -Fc', { encoding: 'buffer', maxBuffer: 1 << 28 }));

console.log('2. Destroying database volume');
sh('docker compose stop web worker postgres', { stdio: 'ignore' });
sh('docker compose rm -f postgres', { stdio: 'ignore' });
sh('docker volume rm lazyfx-keygen-spike_pgdata', { stdio: 'ignore' });
sh('docker compose up -d --wait postgres', { stdio: 'ignore' });

console.log('3. Restoring dump into a fresh database');
sh('docker compose exec -T postgres pg_restore -U keygen -d keygen --no-owner', { input: readFileSync(dumpPath), stdio: ['pipe', 'ignore', 'inherit'] });
sh('docker compose up -d web worker', { stdio: 'ignore' });
await waitForHealth();

const after = readKey();
console.log(`${after === before ? 'PASS' : 'FAIL'}  public key unchanged after restore and private key decrypts with the same .env`);

const wrongKey = randomBytes(16).toString('hex');
const withWrongKey = readKey(`-e ENCRYPTION_PRIMARY_KEY=${wrongKey}`);
const failed = withWrongKey === 'DECRYPTION_ERROR';
console.log(`${failed ? 'PASS' : 'FAIL'}  private key is unreadable with a different ENCRYPTION_PRIMARY_KEY (${withWrongKey === before ? 'unexpectedly readable' : withWrongKey})`);
process.exit(after === before && failed ? 0 : 1);

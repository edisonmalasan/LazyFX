// Removes only this spike's containers, network, and volume, plus local state.
// Keeps .env unless --all is passed.
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { ROOT, STATE_DIR, ENV_PATH } from './lib.mjs';

execSync('docker compose --profile setup down -v --remove-orphans', { cwd: ROOT, stdio: 'inherit' });
rmSync(STATE_DIR, { recursive: true, force: true });
if (process.argv.includes('--all')) rmSync(ENV_PATH, { force: true });
console.log('Spike torn down.');

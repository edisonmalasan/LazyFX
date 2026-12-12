// What the desktop Product Manager would do. It only ever holds a
// license-scoped token, never an admin or product token.
import { keygen } from './lib.mjs';

export async function activate(token, licenseId, fingerprint, name) {
  return keygen('/machines', {
    method: 'POST', token,
    body: {
      data: {
        type: 'machines',
        attributes: { fingerprint, name, platform: 'Windows' },
        relationships: { license: { data: { type: 'licenses', id: licenseId } } },
      },
    },
  });
}

export async function deactivate(token, machineId) {
  return keygen(`/machines/${machineId}`, { method: 'DELETE', token });
}

export async function validate(token, licenseId, fingerprint) {
  return keygen(`/licenses/${licenseId}/actions/validate`, {
    method: 'POST', token,
    body: { meta: { scope: { fingerprint } } },
  });
}

export async function checkOutMachineFile(token, machineId, ttlSeconds) {
  return keygen(`/machines/${machineId}/actions/check-out?ttl=${ttlSeconds}&include=license`, {
    method: 'POST', token,
  });
}

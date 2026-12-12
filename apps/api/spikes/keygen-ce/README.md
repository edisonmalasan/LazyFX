# Spike: Keygen CE local licensing flow

Throwaway proof of concept for [LazyFX issue #20](https://github.com/edisonmalasan/LazyFX/issues/20), ported from `edisonmalasan/LazyFX-api` ([issue #2](https://github.com/edisonmalasan/LazyFX-api/issues/2), Draft PR #3 at `50c00b3`). It is not production code and does not lock the API stack.

It shows that self-hosted Keygen Community Edition supports the approved flow: a verified purchase webhook provisions a license, one machine activates, a second is refused, the customer moves the license, and the plugin verifies a signed offline file with only the public key.

## Prerequisites

- Docker with Compose v2 (x86_64; Keygen needs SSE 4.2).
- Node.js 22 or later. No npm packages are needed.
- `keygen.localhost` must resolve to 127.0.0.1. Most systems do this already; check with `node -e "require('dns').lookup('keygen.localhost',console.log)"`.
- Free local port 3800 (Keygen) and 3801 (stand-in API). Postgres and Redis are not published to the host.

## Run

```sh
cd apps/api/spikes/keygen-ce
npm run env           # writes .env with random local secrets (git-ignored)
npm run setup         # Postgres, Redis, Keygen CE, account, product, policy, public key
npm run e2e           # the flow, PASS/FAIL per check, exit code 1 on any failure
npm run backup-drill  # optional: dump, destroy, restore, check the signing key survives
npm run teardown      # removes this spike's containers, volume and .state/ (add -- --all to delete .env)
```

`npm run setup` prints the generated secrets once, from Keygen's own setup task. Do not paste that output anywhere. `e2e` can run repeatedly; each run uses fresh fake ids.

## What runs

| Piece | File | Role |
|---|---|---|
| Keygen CE | `docker-compose.yml` | `keygen/api:v1.7.5` (reports version 1.8.0), Postgres 17, Redis 7. `web` on 127.0.0.1:3800, plus `worker`. |
| Setup | `src/setup.mjs` | Runs `keygen:setup` once, creates a product and a node-locked policy, saves the account's Ed25519 public key to `.state/`. |
| Stand-in API | `src/handler.mjs` | `POST /webhooks/orders` verifies an HMAC-SHA256 signature over `timestamp.body` (5-minute tolerance, constant-time compare), drops replayed event ids, then provisions a Keygen user and license server-side. `POST /dev/client-token` mints a 1-hour license-scoped token, standing in for an API call after OAuth sign-in. |
| Desktop client | `src/client.mjs` | Activate, deactivate, validate and check out a machine file with the license token only. |
| Plugin verifier | `src/offline.mjs` | Verifies a machine file offline: Ed25519 signature over `machine/<enc>`, expiry, issued-in-future, fingerprint. |
| Runner | `src/e2e.mjs` | Drives steps 1–6 and prints the evidence below. |

Policy used: `scheme: ED25519_SIGN`, `floating: false`, `maxMachines: 1`, `strict: true`, `overageStrategy: NO_OVERAGE`, `authenticationStrategy: TOKEN`.

Local shortcuts, not for production: Keygen CE forces HTTPS, so the scripts send `X-Forwarded-Proto: https` directly instead of going through a TLS proxy. `/dev/client-token` has no authentication. Event ids and ownership records live in a JSON file in `.state/`.

## Evidence

Clean run on 2026-12-12 in `apps/api/spikes/keygen-ce/` (Windows 11, Docker 29.8.2, Node 26.10.0) after `env` and `setup`:

```text
run=1e2d574d customer=buyer-1e2d574d@example.test

PASS  [1] webhook with bad signature is rejected  (HTTP 401 bad signature)
PASS  [1] webhook with stale timestamp is rejected  (HTTP 401 timestamp outside tolerance)
PASS  [1] signed webhook is accepted  (HTTP 201)
PASS  [1] replayed event id is ignored (idempotent)  (HTTP 200 duplicate=true)
PASS  [2] license exists under node-locked policy (maxMachines=1, strict, not floating)  (maxMachines=1 strict=true floating=false scheme=ED25519_SIGN)
PASS  [2] license owner is the purchasing test account  (buyer-1e2d574d@example.test)
PASS  [2] replay did not create a second license  (count=1)
PASS  [3] client receives a license-scoped token (1h expiry)  (token=acti…<redacted>)
PASS  [3] license token cannot create licenses  (HTTP 403 Access denied)
PASS  [3] license token cannot list users  (HTTP 403 Access denied)
PASS  [3] activate machine A with license token  (HTTP 201 )
PASS  [3] license validates for machine A fingerprint  (VALID)
PASS  [4] second machine B is rejected  (HTTP 422 MACHINE_LIMIT_EXCEEDED)
PASS  [4] license does not validate for machine B  (FINGERPRINT_SCOPE_MISMATCH)
PASS  [5] deactivate machine A with license token  (HTTP 204 )
PASS  [5] activate machine B after transfer  (HTTP 201 )
PASS  [5] license validates for machine B  (VALID)
PASS  [5] license no longer validates for machine A online  (FINGERPRINT_SCOPE_MISMATCH)
PASS  [6] check out a 30-day signed machine file for B  (HTTP 200 )
PASS  [6] offline verification with public key succeeds  (ok, expires in ~30 days, license=matches)
PASS  [6] file is rejected on a different fingerprint  (fingerprint mismatch)
PASS  [6] tampered file (expiry extended) fails verification  (signature invalid)
PASS  [6] file is rejected after its 30-day expiry  (expired)
PASS  [6] 1-hour file (minimum TTL) is rejected two hours later  (expired)
PASS  [6] TTL below 1 hour is refused by Keygen  (HTTP 400 CHECKOUT_TTL_INVALID)
INFO  [6] overlap: machine A's pre-transfer file still verifies offline: true (until 2027-01-11T09:01:38.641Z)

25/25 checks passed
```

Backup drill, followed by `e2e` (`run=4b38397b`, `25/25 checks passed`) against the restored database using the public key saved before the drill:

```text
1. Dumping database
2. Destroying database volume
3. Restoring dump into a fresh database
PASS  public key unchanged after restore and private key decrypts with the same .env
PASS  private key is unreadable with a different ENCRYPTION_PRIMARY_KEY (DECRYPTION_ERROR)
```

## CE feature check

| Required feature | CE result | Evidence |
|---|---|---|
| Machine activation via API | Confirmed | step 3 |
| Per-license machine limit | Confirmed | `maxMachines: 1`, step 4 `MACHINE_LIMIT_EXCEEDED` |
| Strict enforcement | Confirmed | `strict: true`, `NO_OVERAGE`, step 4 |
| Deactivation (machine delete) | Confirmed | step 5 |
| Client activation without admin token | Confirmed | license token activates and deactivates its own machines; gets 403 on admin routes |
| Fingerprint-scoped validation | Confirmed | `VALID` / `FINGERPRINT_SCOPE_MISMATCH` |
| Signed machine file checkout | Confirmed | step 6, `base64+ed25519` |
| Offline Ed25519 verification | Confirmed | `src/offline.mjs`, tamper rejected |
| TTL and expiry | Confirmed | default 1 month, minimum 1 hour (enforced), expiry in signed payload |
| Outgoing webhooks (Keygen → us) | Present | `GET /webhook-endpoints` returns 200; not exercised |
| Event logs | Not in CE | `GET /event-logs` returns 404; listed as EE-only |

No gap found for the approved flow. EE-only features (request and event logs, environments, custom permissions, SSO) are not needed for it. We need our own audit log for activations and transfers, because CE has no event log.

## Signing keys and backup

- Keygen generates the account's Ed25519 key pair when `keygen:setup` creates the account (`Account#generate_ed25519_keys!`).
- Both halves live in the `accounts` table in Postgres. `ed25519_public_key` is plain hex. `ed25519_private_key` is encrypted with Rails Active Record encryption, keyed by `ENCRYPTION_PRIMARY_KEY` and `ENCRYPTION_KEY_DERIVATION_SALT`.
- A database backup alone is not enough. The drill shows a restored dump with a different `ENCRYPTION_PRIMARY_KEY` cannot decrypt the private key. Back up the Postgres data together with `ENCRYPTION_PRIMARY_KEY`, `ENCRYPTION_DETERMINISTIC_KEY`, `ENCRYPTION_KEY_DERIVATION_SALT`, `SECRET_KEY_BASE` and `KEYGEN_ACCOUNT_ID`, stored separately and encrypted.
- Keygen also accepts a pre-set private key at account creation (`generate_ed25519_keys!` keeps an existing value). That would let us generate and escrow the key offline first. Not tested here.
- Plugins embed the account id and the public key. Changing either after release breaks every issued file.

## Known limits

- Offline overlap: a machine file issued before a transfer keeps verifying offline until it expires (up to 30 days at the planning value). The plugin cannot detect the deactivation until it next goes online.
- Offline checks trust the local clock. The verifier rejects files issued in the future, but a clock set back inside the validity window is not detected.
- Signing algorithm: Keygen's docs mention `ml-dsa-87`, but the CE image tested (`v1.7.5`) only signs files with `ed25519`, `rsa-pss-sha256`, `rsa-sha256` or `ecdsa-p256` (`AbstractCheckoutService::SIGNING_ALGORITHMS`). This spike used Ed25519. The algorithm is fixed into every plugin, so pick it before the first paid release.
- Script-based Adobe plugins can be read and patched, which bypasses any client-side check.
- Single local instance only. No TLS proxy, no high availability, no rate limiting.

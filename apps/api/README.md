# LazyFX API (`apps/api`)

Isolated backend service for LazyFX: customer accounts, purchase and ownership records, licensing, device activation, and download authorization. The Astro storefront (`LazyFX`) and the desktop Product Manager (`LazyFX-tools`) call this service over HTTPS.

Status: tasks 1 to 4 of the [Production API v1 plan](../../docs/SPEC.md#feature-production-api-v1-appsapi) (foundation, purchases, devices, downloads and the end-to-end script). It serves `GET /v1/health`, `GET /v1/me`, `POST /v1/checkouts`, `POST /v1/webhooks/payments`, `GET /v1/entitlements`, `POST` and `DELETE /v1/entitlements/{id}/activation`, `POST /v1/entitlements/{id}/machine-file` and `POST /v1/entitlements/{id}/downloads`. Nothing is deployed.

## Boundary and layout

- **Separate deploy and secrets**: `apps/api` runs and deploys independently from the static Astro storefront. Astro pages and routes never import server code or secrets from `apps/api`.
- **Published HTTP contract**: Storefront and `LazyFX-tools` treat `apps/api` endpoints, auth flows, and error shapes as a versioned interface ([`openapi.json`](openapi.json), OpenAPI 3.1). Breaking changes are announced through the Chief of Staff before merge.
- **Zero privileged client secrets**: Neither the storefront nor `LazyFX-tools` holds Keygen admin/product tokens, database service keys, payment secrets, or storage write keys. Clients receive only user-scoped short-lived tokens or signed, scoped download URLs.
- **Monorepo layout**: `apps/api` is the `@lazyfx/api` npm workspace next to `apps/storefront` (`@lazyfx/storefront`). `apps/api/spikes/keygen-ce` keeps its own `package.json` outside root workspaces, and `packages/shared` will be added when the first shared type exists.

```
src/
  app.ts            createApp(deps): app factory, no listen
  server.ts         loads config, connects, listens
  config.ts         Zod-validated environment, fails fast
  contract-app.ts   inert app used to generate openapi.json
  openapi.ts        OpenAPI 3.1 document
  logger.ts         pino with redaction
  auth/             Bearer JWT check (jose), account find-or-create
  db/               Kysely client, schema types, migrations, migrator
  http/             problem details, CORS, body cap, rate limit, request ID, security headers, access log
  modules/<area>/   routes and logic per area (health, accounts, purchases, payments, licensing, devices, downloads, audit)
  scripts/          migrate, db:seed and openapi:generate
scripts/
  env-generate.mjs  writes the untracked .env with random local values
  stack/            stack:setup, stack:down and the e2e journey (local development only, not built)
stack/              config files mounted by docker-compose.yml (Keygen proxy)
test/
  unit/             no database
  integration/      Postgres via Testcontainers
  helpers/          throwaway keys and local JWKS, test app builder, fake Keygen, signed fake webhooks
```

## Commands

Node 24 or later. From the repository root:

| Job | Command |
| --- | --- |
| Install | `npm ci` |
| Typecheck | `npm run api:typecheck` |
| Lint | `npm run api:lint` |
| Test (unit + integration, Docker needed) | `npm run api:test` |
| Build to `apps/api/dist/` | `npm run api:build` |
| Dev server (watch) | `npm run api:dev` |
| Start and prepare the full local stack | `npm run api:stack:setup` |
| End-to-end journey against the local stack (AC22) | `npm run api:e2e` |
| Stop the local stack (`-- --all` also deletes its volumes) | `npm run api:stack:down` |

From `apps/api/`:

| Job | Command |
| --- | --- |
| Write a local `.env` with random local secrets | `npm run env:generate` (`-- --force` to replace; see the note below) |
| Start only the API's Postgres 17 on `127.0.0.1:54320` | `docker compose up -d --wait postgres` |
| Apply, roll back one, list migrations | `npm run migrate:up`, `npm run migrate:down`, `npm run migrate:status` |
| Insert or update the fake catalog (two clearly fake products) | `npm run db:seed` |
| Regenerate the contract after a route change | `npm run openapi:generate` |
| Unit tests only | `npm run test:unit` |
| Run the built server | `npm start` |

`.env` is git-ignored. [`.env.example`](.env.example) holds placeholders only.

Replacing `.env` with `--force` writes new passwords and a new Keygen account ID, but existing volumes keep the values they were created with. Run `npm run api:stack:down -- --all` (this deletes local data) before `npm run api:stack:setup`, or keep the old `.env`.

## Local stack

`docker-compose.yml` runs everything the API talks to, each image pinned by digest. Only three ports are published, all on `127.0.0.1`: the API's Postgres (`POSTGRES_PORT`, 54320), the Keygen proxy (`KEYGEN_PORT`, 3800) and MinIO (`MINIO_PORT`, 9000).

| Service | Purpose |
| --- | --- |
| `postgres` | The API's database |
| `keygen-postgres`, `keygen-redis` | Keygen CE's own database (a separate container, never shared with the API) and Redis |
| `keygen-web`, `keygen-worker` | Keygen CE v1.7.5 |
| `keygen-setup` (profile `setup`) | One-time, destructive schema load and account creation, run by `stack:setup` once per volume |
| `keygen-proxy` | nginx in front of `keygen-web`. Keygen CE forces HTTPS; in production a TLS proxy sets `X-Forwarded-Proto`, and locally this proxy sets it over plain HTTP so the API's client needs no special header |
| `minio` | S3-compatible storage for installers (see the note below) |
| `minio-init` (profile `setup`) | Creates the private `S3_BUCKET` and a MinIO user for `S3_ACCESS_KEY_ID` with a custom policy that allows only `s3:GetObject` on `arn:aws:s3:::${S3_BUCKET}/*` |

**MinIO images.** Upstream MinIO images can no longer be pulled (`minio/minio` and `minio/mc` are gone from Docker Hub, and quay.io requires a login), so the stack uses the `pgsty` community rebuild. It is for local development only; production storage is Cloudflare R2. Pinned digests, pulled on 2026-12-12:

| Image | Tag | Digest |
| --- | --- | --- |
| `pgsty/minio` | `RELEASE.2026-08-04T00-00-00Z` | `sha256:b6bfe7239bfc83fb90d31612d9704d86039dd714f7904b3f1ad68f211e602372` |
| `pgsty/mc` | `RELEASE.2026-12-07T07-00-00Z` | `sha256:a06865b0188e26e91e710f38ade6025c71de209a90035607822f1518f949e6b9` |

A fresh clone gets a working stack with:

```sh
npm run env:generate -w apps/api   # random local secrets in apps/api/.env (untracked)
npm run api:stack:setup            # about 4 minutes on the first run
npm run api:e2e
npm run api:stack:down -- --all    # when done; deletes local data
```

`stack:setup` is safe to repeat. It starts the services, creates the bucket and read-only user, initializes Keygen on the first run, creates one Keygen product for all LazyFX plugins with one policy per catalog product (`maxMachines: 1`, `requireFingerprintScope: true`, `ED25519_SIGN`, not floating, strict), creates a product-scoped token and writes it to `KEYGEN_PRODUCT_TOKEN` in `.env`, uploads a fake installer per platform to MinIO with the MinIO root login, and seeds the fake products and releases (`1.0.0` for each platform) with the real policy IDs. The Keygen admin token it uses is revoked at the end. It prints IDs only; tokens and passwords never reach the terminal. `stack:setup` and `api:e2e` refuse to start (exit 1, naming the variable) unless `KEYGEN_URL`, `S3_ENDPOINT` and the `DATABASE_URL` host are `127.0.0.1` or `localhost`, and refuse when `NODE_ENV` is `production`. IDs and the Keygen account's Ed25519 public key are kept in `apps/api/.stack/state.json` (git-ignored).

`api:e2e` starts the API in-process on a loopback port against the stack and signs access tokens with a throwaway key whose JWKS it serves on `127.0.0.1` (`AUTH_*` from `.env` are ignored; development only). It runs the whole journey and prints `PASS` or `FAIL` per step, exiting non-zero on any failure: sign in, checkout, signed paid webhook (and its redelivery), license lookup checks against real Keygen, list, activate, a second fingerprint (409), an offline file checked offline (Ed25519 signature with the account key, expiry about 30 days, fingerprint, included license and policy), two transfers and the third refused (429), a download fetched from MinIO and checked against its SHA-256, a check that the bucket is private and the API key can only read it (no write, no other bucket), a refund webhook that suspends the license in Keygen, and activation, offline file and download refused afterwards (403). `E2E_LOG_LEVEL=info` shows the API's logs.

The local-only variables in `.env` (`KEYGEN_ADMIN_*`, `KEYGEN_SECRET_KEY_BASE`, `KEYGEN_ENCRYPTION_*`, `KEYGEN_POSTGRES_PASSWORD`, `MINIO_ROOT_*`, ports) are read by `docker-compose.yml` and the stack scripts, never by the API. On a real host they belong to Keygen's and storage's own secret stores, not the API's.

## Environment

| Variable | Required | Default | Meaning |
| --- | --- | --- | --- |
| `NODE_ENV` | no | `production` | `development`, `test` or `production`. Outside development and test, `AUTH_ISSUER` and `AUTH_JWKS_URL` must be `https://` |
| `DATABASE_URL` | yes | | `postgres://` connection URL |
| `AUTH_ISSUER` | yes | | Exact `iss` of accepted access tokens |
| `AUTH_AUDIENCE` | yes | | Required `aud` |
| `AUTH_JWKS_URL` | yes | | Issuer JWKS URL (public keys) |
| `CORS_ORIGINS` | no | none | Comma-separated browser origins allowed by CORS |
| `HOST` / `PORT` | no | `127.0.0.1` / `8787` | Listen address (use `0.0.0.0` in a container) |
| `LOG_LEVEL` | no | `info` | pino level |
| `DATABASE_POOL_MAX` | no | `10` | Postgres pool size |
| `BODY_LIMIT_BYTES` | no | `32768` | Default request body cap |
| `RATE_LIMIT_WINDOW_SECONDS` | no | `60` | Fixed window length |
| `RATE_LIMIT_PUBLIC_MAX` | no | `120` | Requests per window per IP on public routes |
| `RATE_LIMIT_SIGNIN_IP_MAX` | no | `120` | Requests per window per IP on signed-in routes, counted before the token check |
| `RATE_LIMIT_ACCOUNT_MAX` | no | `60` | Requests per window per account on signed-in routes |
| `RATE_LIMIT_CHECKOUT_MAX` | no | `10` | Checkouts per window per account |
| `RATE_LIMIT_WEBHOOK_MAX` | no | `300` | Webhook requests per window per IP |
| `WEBHOOK_BODY_LIMIT_BYTES` | no | `262144` | Body cap on `POST /v1/webhooks/payments` |
| `CHECKOUT_INTENT_TTL_HOURS` | no | `24` | How long a checkout intent is offered |
| `PAYMENT_WEBHOOK_SECRET` | yes | | Webhook signing secret (16+ characters). Secret store only |
| `PAYMENT_CHECKOUT_BASE_URL` | yes | | Provider checkout base URL; the variant ID and intent ID are appended. Must be `https://` unless `NODE_ENV` is `development` or `test` |
| `KEYGEN_URL` | yes | | Keygen CE base URL. Must be `https://` unless `NODE_ENV` is `development` or `test` |
| `KEYGEN_ACCOUNT_ID` | yes | | Keygen account ID |
| `KEYGEN_PRODUCT_TOKEN` | yes | | Product-scoped Keygen token (16+ characters). Never the admin password. Secret store only |
| `KEYGEN_TIMEOUT_MS` | no | `10000` | Timeout per Keygen request |
| `FINGERPRINT_PEPPER` | yes | | Key (32+ characters) for the HMAC-SHA256 that stores device fingerprints. Secret store only. Changing it makes stored hashes stop matching, so every device must activate again |
| `RATE_LIMIT_DEVICE_MAX` | no | `10` | Activations, deactivations and offline files per window per account |
| `TRANSFER_LIMIT_COUNT` | no | `2` | Device deactivations (transfers) allowed per owned product in the rolling window |
| `TRANSFER_LIMIT_WINDOW_DAYS` | no | `30` | Length of the rolling transfer window in days |
| `OFFLINE_FILE_TTL_DAYS` | no | `30` | Lifetime of an offline machine file (1 to 365 days) |
| `S3_ENDPOINT` | yes | | S3-compatible endpoint for installers (Cloudflare R2 planned, MinIO locally). Must be `https://` unless `NODE_ENV` is `development` or `test` |
| `S3_REGION` | no | `auto` | Signing region (`auto` for R2, `us-east-1` for local MinIO) |
| `S3_BUCKET` | yes | | Private bucket holding the installers |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | yes | | Storage key used only to sign download URLs. In production a read-only key scoped to the bucket (R2: "Object Read only"), never a write or admin key. Secret store only |
| `DOWNLOAD_URL_TTL_SECONDS` | no | `300` | Lifetime of a download link, 1 to 300 seconds (startup fails above 300) |
| `RATE_LIMIT_DOWNLOAD_MAX` | no | `30` | Download links per window per account |

Startup fails with a message naming each missing or invalid variable; values are never printed. `POSTGRES_PASSWORD` and `POSTGRES_PORT` are read only by `docker-compose.yml`.

## HTTP behavior

- Every error is `application/problem+json` (RFC 9457) with `type`, `title`, `status` and `requestId`; 422 adds field `errors`. Unknown errors return a generic 500 with no stack, SQL or message.
- `X-Request-Id` on every response is generated by the server. A well-formed inbound value is only logged as `clientRequestId`.
- Bodies over the cap get 413 before any handler reads them. The body is counted as it streams in, whatever the headers say; a non-numeric `Content-Length` gets 400. Per-path caps can be passed to `createApp` (`bodyLimitOverrides`), e.g. 256 KB for a webhook route.
- Tokens: `Authorization: Bearer <JWT>` (scheme in any case), RS256, ES256 or EdDSA only, `iss`, `aud`, `exp` and `sub` required, 30 s clock tolerance. The first valid call creates the account keyed by (issuer, subject). Rejections are logged as `auth.rejected` with the reason code only. If the JWKS endpoint times out, is unreachable, answers non-200 or serves an invalid key set, the API returns 503 (`auth.unavailable`), never 401 or 500.
- Rate limits are Postgres fixed windows per route class (`public` by IP; on signed-in routes `signin-ip` by IP before the token check, then `account` by account ID); identities are stored hashed. Over the limit returns 429 with `Retry-After`. If the counter store is down the API fails closed with 503.
- CORS allows only `CORS_ORIGINS`, without credentials. Preflights from other origins get 403.
- Per-IP limits use the socket address. There is no trusted-proxy handling yet: behind a proxy or load balancer every caller shares the proxy's IP. Trusted-proxy handling must be configured before deploy.

## Purchases

- `POST /v1/checkouts` (signed in; `signin-ip` limit before the token check, then the `checkout` rate class per account): body `{ "productSlug": "..." }`. Only an active product is offered; others return 404. The API records a checkout intent (account, product, expiry) and returns `{ intentId, checkoutUrl, expiresAt }`. The URL carries only the intent ID as provider custom data, never the account ID or email. The body is strict: an extra field such as an account ID returns 422.
- `POST /v1/webhooks/payments` (provider only, no user auth, `webhook` rate class by IP, 256 KB cap). The raw bytes are read first, and `X-Signature` (lowercase hex HMAC-SHA256 of the raw body, Lemon Squeezy scheme) is compared in constant time before anything parses the body. Then a Zod schema maps only the fields used: event name, order ID, status, variant ID and custom `intent_id`.
  - Bad or missing signature: 401. Signed body that fails the schema: 422. Neither changes the database; both log `webhook.rejected` with a reason code and no payload.
  - `order_created` with status `paid` for a known intent whose product matches the variant: one transaction stores the webhook event (`event_key` = provider:order:event, unique), the order (unique provider and order ID), one entitlement per product keyed by account ID (unique order and product) and an audit row. The API then provisions the Keygen license under an entitlement row lock: it looks up a license by `metadata.entitlementId`, creates one only if none exists, and marks the entitlement `active`.
  - An expired intent still grants. The customer has already paid, and our server created the intent for that account; expiry only limits how long a checkout URL is offered.
  - A paid order with total 0 (for example a full-discount coupon) grants ownership like any other paid order. This is intended.
  - `order_created` with any status other than `paid` is acknowledged and logged but not recorded, so the same order's later `paid` event is still processed.
  - A second paid order for an intent that already has an order, or from an account that already owns the product (entitlement `pending_license` or `active`), is stored as `needs_review` and grants nothing. Row locks on the intent and the account serialize these checks. A re-purchase after a refund (entitlement `revoked`) is allowed.
  - In production (`NODE_ENV=production`), events marked `meta.test_mode: true` are acknowledged (200), logged as `webhook.test_mode_ignored` and change nothing. Development and test process them.
  - Unknown, missing or malformed intent ID, unknown variant, or a variant that does not match the intent's product: the order is stored as `needs_review` with an audit row, nothing is granted, and the response is 200.
  - `order_refunded` with status `refunded`: one transaction marks the order `refunded` and its entitlements `revoked` (audited); then each license is suspended and `license_suspended_at` is set. A `partial_refund` keeps ownership and is recorded as `needs_review`. A refund for an order not seen yet returns 503 and records nothing, so the provider's retry is processed once the order exists.
  - Redelivered or concurrent duplicates wait on the unique event key, then return 200 and only finish work the first delivery left undone. If Keygen fails, the API returns 503 and the entitlement stays `pending_license` (or revoked but not yet suspended); the provider's retry completes it without a second order, entitlement or license.
  - Other event types are acknowledged (200) and ignored.
- The signature has no timestamp, so replay protection relies on the unique event and order records.
- License lookup adopts a Keygen license only if its metadata names the entitlement and it belongs to the product's policy; it never trusts the server-side filter alone.
- Provisioning and suspension hold an entitlement row lock and one pool connection across the Keygen call, bounded by `KEYGEN_TIMEOUT_MS` (10 s by default). That is fine at launch volume; revisit (for example, a job queue) if webhook volume grows.
- `audit_events` holds IDs only (account, order, entitlement, Keygen license, provider order ID). Rejected webhooks are logged, not stored, so unauthenticated requests cannot write to the database.
- Keygen is reached with a product-scoped token. Keygen errors carry the operation, status and Keygen error codes only; the token and response bodies never reach logs or clients.

## Devices

All device routes are signed in, with the `signin-ip` limit before the token check. The list uses the `account` rate class; activation, deactivation and offline files share the `device` class (`RATE_LIMIT_DEVICE_MAX` per account). `{id}` is the ownership (entitlement) ID from the list.

- `GET /v1/entitlements`: the caller's own ownership rows that are not revoked (`active` or `pending_license`), with product slug and name and the active device (`activatedAt`, `platform`, `name`) or `null`. Fingerprints and their hashes are never returned.
- `POST /v1/entitlements/{id}/activation` with `{ fingerprint, platform, name }` (strict body; fingerprint 16 to 128 of `A-Z a-z 0-9 . _ : -`, platform lowercase up to 32, name up to 64 letters, digits, space and `. _ ' ( ) -`). Creates one Keygen machine bound to the license and records it: 201. The same fingerprint again returns the active device (200) without calling Keygen. A different fingerprint while a device is active returns 409 and creates nothing. Revoked ownership returns 403; ownership whose license is not provisioned yet returns 409.
- `DELETE /v1/entitlements/{id}/activation` (a transfer): deletes the Keygen machine and marks the device deactivated: 204. At most `TRANSFER_LIMIT_COUNT` per rolling `TRANSFER_LIMIT_WINDOW_DAYS` days per owned product (2 per 30 days by default), counted from deactivated rows. At the limit it returns 429 with `Retry-After` set to the seconds until enough counted transfers leave the window, and removes nothing. No active device returns 409; revoked ownership returns 403 and removes nothing. The deactivation time is never recorded earlier than the activation time, so clock differences between instances cannot fail the request.
- `POST /v1/entitlements/{id}/machine-file` with `{ fingerprint }`: for the active device only (another fingerprint returns 403, no device 409, revoked 403), checks out a Keygen machine file with `ttl` = `OFFLINE_FILE_TTL_DAYS` and `include=license` and returns `{ certificate, expiresAt }`.
- Another account's ID or an unknown ID returns the same 404 on every device route, before any Keygen call or database change. A malformed ID returns 422 from validation, so it never reaches SQL.
- `device_activations` holds one row per activation: entitlement, account, Keygen machine ID, `fingerprint_hash` (HMAC-SHA256 with `FINGERPRINT_PEPPER`; the raw fingerprint is sent only to Keygen), platform, name, `activated_at` and `deactivated_at`. A partial unique index allows one active row per entitlement. Deactivated rows are the transfer history.
- Every activation, deactivation and offline file takes a row lock on the entitlement, so concurrent activations with different fingerprints produce one machine and one 409. The Keygen call runs inside that transaction: if it fails the API returns 503 and records nothing, and the client can retry. Keygen machines on the license that the database does not know about (left when Keygen created one but the response was lost) are adopted if the fingerprint matches, otherwise deleted. A machine already gone from Keygen counts as deleted.
- Audit events `device.activated`, `device.transferred` and `device.offline_file_issued` carry IDs only (license, machine, expiry), never fingerprints or their hashes.
- Deactivation goes through the API only. `LazyFX-tools` never receives a Keygen license or user token in this design: it calls these routes with its LazyFX access token, and only the API holds the product-scoped Keygen token. Transfers therefore cannot skip the limit.
- A transfer leaves the old device's offline file valid until it expires, so in the worst case `TRANSFER_LIMIT_COUNT + 1` machines hold a valid file at once (three with the defaults).
- **Plugin verifier (audit H1, plugins repository responsibility):** one Keygen account key signs every product's machine files. The plugin's offline verifier must check the Ed25519 signature, that the included license belongs to that plugin's product or policy, that the file has an expiry that has not passed, and that its fingerprint matches the machine. It must reject files without an expiry or fingerprint.
- Production Keygen policies must set `maxMachines: 1` and `requireFingerprintScope: true` (audit M3).

## Downloads

- `POST /v1/entitlements/{id}/downloads` with `{ platform }` (strict body; `macos-arm64`, `macos-x64` or `windows-x64`, anything else is 422). Signed in, with the `signin-ip` limit before the token check and then the `download` class per account (`RATE_LIMIT_DOWNLOAD_MAX`).
- Another account's ID or an unknown ID returns the same 404 as the device routes, and revoked ownership returns 403; neither signs anything or writes an audit row. Ownership whose license is still being provisioned (`pending_license`) can download: the customer has paid, and an installer cannot be activated without a license.
- The release is the latest published one for the product and platform: `published_at` set and not in the future, newest `published_at` first (ties broken by creation time). None returns 404 ("No published release for this platform.").
- The response is `{ url, expiresAt, sha256, version, platform }`. `url` is an S3 presigned GET (path-style, signature V4) valid for `DOWNLOAD_URL_TTL_SECONDS` (at most 300) that answers with `Content-Disposition: attachment`. The client checks the file against `sha256`. Presigning is computed locally; it makes no storage call, so storage outages show up when the client fetches the file.
- Audit event `download.issued` carries the release ID only.
- The bucket stays private. Only the API signs URLs, with a read-only key; uploads happen out of band (locally, `stack:setup` uploads with the MinIO root login).

## Spikes

- [`spikes/keygen-ce/`](spikes/keygen-ce/README.md): Throwaway local proof of concept verifying self-hosted Keygen Community Edition for webhook-driven license provisioning, one-device node-locking, device transfer, offline signed machine files, and database + encryption-key backup/restore. Not production code and does not lock the API stack.

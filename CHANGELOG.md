# Changelog

All notable changes to this repository are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- Production API v1, task 4 (downloads): `POST /v1/entitlements/{id}/downloads` returns an S3 presigned GET URL (5 minutes at most) for the latest published release of an owned product and platform, with its SHA-256 and version. Another account's ID gets 404, revoked ownership 403, an unknown platform 422 and a platform with no published release 404. Links are rate limited per account and audited as `download.issued`.
- Environment variables `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (read-only key in production), `DOWNLOAD_URL_TTL_SECONDS` (capped at 300) and `RATE_LIMIT_DOWNLOAD_MAX`.
- Full local stack in `apps/api/docker-compose.yml`: Keygen CE v1.7.5 (web, worker, one-time setup) with its own Postgres and Redis, a local proxy that sets `X-Forwarded-Proto`, and MinIO with a one-shot bucket and read-only user service. Every image is pinned by digest and only `127.0.0.1` ports are published. `env:generate` now fills every local secret.
- `npm run api:stack:setup` (Keygen product, node-locked policies, product-scoped token, fake installers and matching catalog rows; prints IDs only), `npm run api:stack:down` (`-- --all` deletes volumes) and `npm run api:e2e`, which runs the whole customer journey against the local stack and prints PASS or FAIL per step (AC22).
- Tests for acceptance criteria AC19 to AC21 on the download route.
- Production API v1, task 3 (devices): `GET /v1/entitlements` lists the caller's owned products with their active device. `POST /v1/entitlements/{id}/activation` binds one device per owned product through a Keygen machine (idempotent for the same fingerprint, 409 for a second device). `DELETE /v1/entitlements/{id}/activation` transfers within a limit of 2 per rolling 30 days (429 with `Retry-After` at the limit). `POST /v1/entitlements/{id}/machine-file` returns a signed 30-day offline file for the active device. Another account's ID gets 404 and revoked ownership is refused.
- Keygen client methods for machines (list by license, create, delete, machine-file check-out) and migration `0004_devices` (`device_activations` with keyed fingerprint hashes and one active device per ownership).
- Environment variables `FINGERPRINT_PEPPER` (required), `RATE_LIMIT_DEVICE_MAX`, `TRANSFER_LIMIT_COUNT`, `TRANSFER_LIMIT_WINDOW_DAYS` and `OFFLINE_FILE_TTL_DAYS`. `env:generate` now writes a random local pepper.
- Tests for acceptance criteria AC14 to AC20.
- Production API v1, task 2 (purchases): `POST /v1/checkouts` records a checkout intent and returns a provider checkout URL carrying only the intent ID. `POST /v1/webhooks/payments` verifies the Lemon Squeezy `X-Signature` HMAC over the raw body, grants ownership for paid orders, revokes it on refunds and holds unknown intents for review. Redelivered and concurrent events take effect once.
- Keygen CE client (product-scoped token, timeouts, lookup by entitlement metadata before create, suspend) behind a `LicenseService` interface.
- Migration `0003_purchases`: `products`, `releases`, `checkout_intents`, `orders`, `webhook_events`, `entitlements` and `audit_events`, and a `db:seed` script with fake products.
- Required environment variables `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_CHECKOUT_BASE_URL`, `KEYGEN_URL`, `KEYGEN_ACCOUNT_ID` and `KEYGEN_PRODUCT_TOKEN`. `env:generate` now writes a random local webhook secret.
- Tests for acceptance criteria AC8 to AC13.
- `@lazyfx/api` workspace (Production API v1, task 1: foundation): Hono service with `GET /v1/health` and `GET /v1/me`, Zod-validated configuration, RFC 9457 problem details for every error, request IDs, security headers, body size cap, CORS allowlist, Postgres-backed rate limits, Bearer JWT verification with jose (asymmetric algorithms only) and account creation by issuer and subject.
- Kysely migrations for `accounts` and `rate_limits` with `migrate:up`, `migrate:down` and `migrate:status`.
- Checked-in OpenAPI 3.1 contract at `apps/api/openapi.json` with a test that fails when it is stale.
- Local Postgres 17 compose file (pinned by digest, bound to `127.0.0.1`) and an `env:generate` script for an untracked `.env`.
- Vitest unit and Testcontainers integration tests for acceptance criteria AC1 to AC7.
- Production API audit fixes: `NODE_ENV` defaults to production and then requires HTTPS issuer and JWKS URLs; per-IP limit on `/v1/me` before the token check (`RATE_LIMIT_SIGNIN_IP_MAX`); JWKS failures return 503; case-insensitive Bearer scheme; body cap counts every streamed body and rejects a non-numeric `Content-Length`.
- Root scripts `api:dev`, `api:test`, `api:build`, `api:typecheck` and `api:lint`.

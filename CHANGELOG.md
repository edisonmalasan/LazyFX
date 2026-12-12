# Changelog

All notable changes to this repository are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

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

# Changelog

All notable changes to this repository are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- `@lazyfx/api` workspace (Production API v1, task 1: foundation): Hono service with `GET /v1/health` and `GET /v1/me`, Zod-validated configuration, RFC 9457 problem details for every error, request IDs, security headers, body size cap, CORS allowlist, Postgres-backed rate limits, Bearer JWT verification with jose (asymmetric algorithms only) and account creation by issuer and subject.
- Kysely migrations for `accounts` and `rate_limits` with `migrate:up`, `migrate:down` and `migrate:status`.
- Checked-in OpenAPI 3.1 contract at `apps/api/openapi.json` with a test that fails when it is stale.
- Local Postgres 17 compose file (pinned by digest, bound to `127.0.0.1`) and an `env:generate` script for an untracked `.env`.
- Vitest unit and Testcontainers integration tests for acceptance criteria AC1 to AC7.
- Production API audit fixes: `NODE_ENV` defaults to production and then requires HTTPS issuer and JWKS URLs; per-IP limit on `/v1/me` before the token check (`RATE_LIMIT_SIGNIN_IP_MAX`); JWKS failures return 503; case-insensitive Bearer scheme; body cap counts every streamed body and rejects a non-numeric `Content-Length`.
- Root scripts `api:dev`, `api:test`, `api:build`, `api:typecheck` and `api:lint`.

# LazyFX API (`apps/api`)

Isolated backend service for LazyFX: customer accounts, purchase and ownership records, licensing, device activation, and download authorization. The Astro storefront (`LazyFX`) and the desktop Product Manager (`LazyFX-tools`) call this service over HTTPS.

Status: task 1 of the [Production API v1 plan](../../docs/SPEC.md#feature-production-api-v1-appsapi) (foundation). It serves `GET /v1/health` and `GET /v1/me`. Purchases, devices, Keygen and downloads come in later tasks. Nothing is deployed.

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
  modules/<area>/   routes per area (health, accounts)
  scripts/          migrate and openapi:generate
test/
  unit/             no database
  integration/      Postgres via Testcontainers
  helpers/          throwaway keys and local JWKS, test app builder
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

From `apps/api/`:

| Job | Command |
| --- | --- |
| Write a local `.env` with a random Postgres password | `npm run env:generate` (`-- --force` to replace; see the note below) |
| Start local Postgres 17 on `127.0.0.1:54320` | `docker compose up -d --wait` |
| Apply, roll back one, list migrations | `npm run migrate:up`, `npm run migrate:down`, `npm run migrate:status` |
| Regenerate the contract after a route change | `npm run openapi:generate` |
| Unit tests only | `npm run test:unit` |
| Run the built server | `npm start` |

`.env` is git-ignored. [`.env.example`](.env.example) holds placeholders only.

Replacing `.env` with `--force` writes a new `POSTGRES_PASSWORD`, but an existing `postgres-data` volume keeps the password it was created with. Reset the local database with `docker compose down -v` (this deletes local data) before `docker compose up`, or keep the old `.env`.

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

Startup fails with a message naming each missing or invalid variable; values are never printed. `POSTGRES_PASSWORD` and `POSTGRES_PORT` are read only by `docker-compose.yml`.

## HTTP behavior

- Every error is `application/problem+json` (RFC 9457) with `type`, `title`, `status` and `requestId`; 422 adds field `errors`. Unknown errors return a generic 500 with no stack, SQL or message.
- `X-Request-Id` on every response is generated by the server. A well-formed inbound value is only logged as `clientRequestId`.
- Bodies over the cap get 413 before any handler reads them. The body is counted as it streams in, whatever the headers say; a non-numeric `Content-Length` gets 400. Per-path caps can be passed to `createApp` (`bodyLimitOverrides`), e.g. 256 KB for a webhook route.
- Tokens: `Authorization: Bearer <JWT>` (scheme in any case), RS256, ES256 or EdDSA only, `iss`, `aud`, `exp` and `sub` required, 30 s clock tolerance. The first valid call creates the account keyed by (issuer, subject). Rejections are logged as `auth.rejected` with the reason code only. If the JWKS endpoint times out, is unreachable, answers non-200 or serves an invalid key set, the API returns 503 (`auth.unavailable`), never 401 or 500.
- Rate limits are Postgres fixed windows per route class (`public` by IP; on signed-in routes `signin-ip` by IP before the token check, then `account` by account ID); identities are stored hashed. Over the limit returns 429 with `Retry-After`. If the counter store is down the API fails closed with 503.
- CORS allows only `CORS_ORIGINS`, without credentials. Preflights from other origins get 403.
- Per-IP limits use the socket address. There is no trusted-proxy handling yet: behind a proxy or load balancer every caller shares the proxy's IP. Trusted-proxy handling must be configured before deploy.

## Spikes

- [`spikes/keygen-ce/`](spikes/keygen-ce/README.md): Throwaway local proof of concept verifying self-hosted Keygen Community Edition for webhook-driven license provisioning, one-device node-locking, device transfer, offline signed machine files, and database + encryption-key backup/restore. Not production code and does not lock the API stack.

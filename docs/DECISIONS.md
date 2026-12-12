# Decisions

The [approved business foundation](SPEC.md) records the shared direction. Entries here use the Agent-Kit decision kinds **Locked by user**, **Decided on delegation**, and **Open**.

## 2026-12-01 · Plugin portfolio and hardened foundation

**Kind**: Locked by user

LazyFX is an independent business that develops and sells its own Adobe After Effects and Premiere Pro plugins. The user chose hardened business foundations and approved Part A. The storefront gives customers one place to discover the portfolio, check compatibility, and get help. Each plugin is documented and versioned independently in `LazyFX-plugins`.

The user approves changes to this direction.

## 2026-12-01 · Ownership and publication

**Kind**: Locked by user

The LazyFX lead owns website and storefront listings, customer-facing compatibility and release information, and customer communication for first-line support. The plugins lead owns verified compatibility, release artifacts, and engineering escalations. The storefront lead checks the listing against the release record. The Chief of Staff brings the release to the user for publication approval.

Changes to ownership or publication approval require the user's approval.

## 2026-12-02 · Storefront framework and initial account scope

**Kind**: Locked by user

The storefront uses static Astro with TypeScript (`strict` config) and does not include user accounts in the initial scope. The user approves changes to this direction.

*Note*: The "no user accounts" portion of this decision is superseded by the `2026-12-12` user decisions below.

## 2026-12-02 · Storefront frontend architecture and motion choices

**Kind**: Decided on delegation

The storefront prototype was ported into Astro (`src/components/`, `src/layouts/BaseLayout.astro`, `src/data/storefront.ts`, `src/styles/`, `src/scripts/storefront.ts`) without adding runtime dependencies. CSS transitions (`--ease-out` and GPU transforms) cover all UI and layout demo motion, keeping GSAP unbundled until coordinated multi-step timelines are needed. Bundled fonts (`Dela Gothic One`, `Space Grotesk`) and their OFL notices live in `public/fonts/`. The newsletter preview remains client-side only, and dialogs mark LazyGrid compatibility and release details as pending verification. Revisit when product discovery confirms host support, pricing, and commerce flows.

## First product and launch audience

**Kind**: Open

The first plugin, buyer segment, Adobe host, and supported versions depend on discovery. The plugins lead will gather evidence of demand, alternatives, likely build and support effort, and what still needs validation. The Chief of Staff brings the recommendation to the user for approval.

## Website and commerce

**Kind**: Open

The [storefront design system](design/DESIGN.md) defines the visual rules and review process. Data storage, hosting, pricing, licensing, sales channels, and payment providers remain open. Use the Agent-Kit Web playbook during storefront planning. Evaluate checkout, refunds, license handling, privacy, and payment security against the chosen provider and markets before implementation.

## 2026-12-04 · Separate storefront proposal

- Locked by user for this iteration. Use the supplied visual specification as the primary authority and develop a separate responsive proposal with a live dockable workspace and a new identity. The designated design lead owns the creative work.
- Decided on delegation. Use the offset-frame L, Inter Tight display type, original form sculptures and a live composition print for the review build. The [iteration notes](STUDIO-ITERATION.md) describe usage and implementation choices.
- Locked by user (2026-12-06). Approved the redesigned storefront and authorized promoting `/studio/` to `/` and merging `design/motion-studio-review` into `main` via PR. The previous storefront remains recoverable at `8ca7932`.
- Locked by user for the fidelity pass. The rendered reference takes precedence over the supplied specification where their appearance differs. Retain the proposed logo and preserve the earlier film’s editor-to-gallery transition.
- Decided on delegation. Use original study titles in the opening wordmark strip. They link to the six editable layers and make the purpose of the strip clear without implying customer relationships.

## 2026-12-10 · Hero headline kinetic typography intro

- Locked by user (2026-12-10). Approved [Part A revision 4](SPEC.md#feature-hero-headline-kinetic-typography-intro): an expressive, once-per-load kinetic-type intro for the hero `<h1>` that resolves into today's headline within about 2.6 s. It is built in code, not as a video. Every letter stays readable in every frame.
- Locked by user (2026-12-10). The intro uses the technique of expressive kinetic type with original LazyFX material only: plugin emblems, LazyFX characters from the image role, and OFL typefaces. No other company's name, links, assets or footage go into the repository (AGENTS.md rule 4).
- Decided on delegation. Candidate typefaces are Rubik Wet Paint, Monoton, Climate Crisis, Rampart One, Shrikhand and Bagel Fat One, plus the bundled Dela Gothic One. The design pass may swap any of them. Change the set in the spec's Visual ingredients table.
- Decided on delegation. The added fonts and art share a 120 KB budget, and the burst is skipped if its assets are not ready within 1.5 s of navigation (revision 5; was 800 ms). Change these in the spec's acceptance criteria.
- Locked by user (2026-12-10), one-time exception to AGENTS.md rule 5. The hero intro build (plan task 3) runs as a Claude subagent from the Claude Code lead session, because the configured implementation worker is reachable only through T3 Code. The character art still goes to the image role.

## 2026-12-12 · Storefront closing sections

- Locked by user. Implement the approved Motion studies mockup after Product Manager, followed by Good to know and the newsletter footer. Replace the earlier workflow walkthrough, feature cards, source-layer rail and repeated closing invitation.
- Decided on delegation. Let visitors play each composition and adjust one meaningful property in How it works. Keep the signup preview local until a newsletter provider is selected.

## 2026-12-12 · Backend folded into LazyFX and phased monorepo layout

**Kind**: Locked by user

The LazyFX backend is folded into `LazyFX` under `apps/api/` with its own deploy and secrets, never inside Astro pages or routes, and the storefront never imports server secrets. The `apps/api/` HTTP API is a published contract for the storefront and the desktop Product Manager (`LazyFX-tools`). The target monorepo layout is `apps/storefront`, `apps/api`, and `packages/shared`, delivered in phases: add `apps/api/` now while keeping the Astro storefront at root; moving the storefront into `apps/storefront` is a separate follow-up PR requiring its own scope approval.

## 2026-12-12 · Accounts and automatic activation (no manual license keys)

**Kind**: Locked by user

Customer accounts are now in scope. Customers browse the storefront without an account and sign in at checkout. After purchase, customers sign in to the desktop Product Manager (`LazyFX-tools`) with the same account, see only their purchased products, and clicking Install activates automatically. There is no manual license-key entry; license keys remain internal.

## 2026-12-12 · One active device per license and offline license files

**Kind**: Locked by user

Each license allows one active device at a time; customers deactivate the old device to transfer to a new one. Offline use works through signed, renewable offline license files, with a planning validity of 30 days (tunable with user sign-off). Because a deactivated device can still verify a previously issued offline file until it expires, transfers allow temporary offline overlap bounded by that validity window.

## 2026-12-12 · Self-hosted Keygen Community Edition

**Kind**: Locked by user

Use self-hosted Keygen Community Edition (no Keygen Cloud or Enterprise Edition). LazyFX owns customer and purchase records; Keygen holds licenses and machines. Verified local spike findings (`edisonmalasan/LazyFX-api#2`, ported to `apps/api/spikes/keygen-ce/`):

- CE covers every needed feature for the approved licensing flow.
- CE has no event logs (`GET /event-logs` returns 404), so LazyFX must maintain its own activation and transfer audit log.
- The tested CE image (`v1.7.5`) signs machine files only with Ed25519, RSA (`rsa-pss-sha256`, `rsa-sha256`), or ECDSA (`ecdsa-p256`), not ML-DSA.
- Backups require both the Keygen Postgres database **and** the `ENCRYPTION_*` values (`ENCRYPTION_PRIMARY_KEY`, `ENCRYPTION_DETERMINISTIC_KEY`, `ENCRYPTION_KEY_DERIVATION_SALT`, plus `SECRET_KEY_BASE` and `KEYGEN_ACCOUNT_ID`), or the encrypted Ed25519 private signing key cannot be recovered.

## 2026-12-12 · Server-side payment confirmation and RFC 8252 desktop sign-in

**Kind**: Locked by user

Payments are confirmed only server-side through verified webhooks (signature check, idempotency, and replay protection); client redirects or desktop requests never grant ownership. Desktop sign-in goes through the system browser using OAuth 2.0 authorization code + PKCE with a loopback redirect (RFC 8252, RFC 7636), with no embedded webviews.

## 2026-12-12 · Payment provider and backend stack candidates

**Kind**: Open

The payment provider remains open (a merchant of record such as Lemon Squeezy is a candidate; the spike uses a provider-neutral event and locally signed simulated webhook). Backend stack candidates (not locked): TypeScript + Hono API, Supabase Auth and Postgres, and Cloudflare R2 for plugin files; self-hosted Keygen CE requires a small container host or VPS in production. Spike code is throwaway and does not lock the stack.

## 2026-12-12 · Storefront workspace and design doc layout

**Kind**: Locked by user

The Astro storefront moved from the repository root into `apps/storefront/` (`@lazyfx/storefront`) as an npm workspace in the root `package.json` (`apps/api/spikes/keygen-ce/` stays outside root workspaces, and `packages/shared/` will be added when the first shared type exists). `DESIGN.md` and `MOTION.md` moved from the repository root to `docs/design/`, and `docs/studio/` moved to `docs/design/studio/`.

## 2026-12-12 · Production licensing and API requirements from the PR #21 audit

**Kind**: Decided on delegation

The Lead audited the Keygen CE spike at `63b6d80` at the user's request. Findings are on [PR #21](https://github.com/edisonmalasan/LazyFX/pull/21). The spike is throwaway, but production `apps/api/` and the plugin verifier must meet these requirements:

- **Product binding (H1):** The plugin's offline verifier checks that the machine file's license belongs to that plugin's product or policy, because one account key signs every product. It rejects files that have no expiry or no fingerprint.
- **Transfer limits (H2):** Device deactivation goes through our API, never directly with the license token. It has a cooldown or count limit and writes to our activation and transfer audit log. Each transfer can leave an old offline file valid for up to the offline validity window (planning value 30 days), so unlimited transfers would let one license run offline on many machines at once. The limit value or a shorter offline TTL is an open choice for the user.
- **Idempotent provisioning (M1):** Store the provider event ID and the order ID under unique constraints, inside the same database transaction that provisions the license.
- **Ownership model (M2):** Store ownership as one row per order and product, keyed by account ID rather than email.
- **Machine-bound validation (M3):** Production policies set `requireFingerprintScope: true`.
- **Service credentials (M4):** The API uses a scoped, rotated Keygen product or environment token from the host's secret store. The Keygen admin password stays out of the running API.
- **Hardening (L1–L3):** Cap request bodies, validate webhook payloads with a schema, return errors that reveal nothing internal, pin container images by digest, keep setup output out of logs, and recheck replay protection against the chosen payment provider's signature scheme.

## 2026-12-12 · Production API v1 choices

**Kind**: Decided on delegation

The user picked hardened scope for the production API and handed the open choices to the Lead. The Lead picked these; each is reversible and listed for the user to confirm. See [the spec](SPEC.md#feature-production-api-v1-appsapi).

- **Stack:** Node 24 LTS, TypeScript, Hono with `@hono/zod-openapi`, Postgres 17 with Kysely and its migrator, `jose`, `pino`, Vitest with Testcontainers. Change in `apps/api/package.json`.
- **Identity:** The API is a resource server only. It checks asymmetric JWTs from one configured issuer (Supabase Auth planned) and keys accounts by issuer and subject. Desktop sign-in is planned through Supabase Auth's OAuth 2.1 server (public beta) with PKCE and a loopback redirect; loopback support must be tested before `LazyFX-tools` work starts. Change via `AUTH_ISSUER`, `AUTH_AUDIENCE`, `AUTH_JWKS_URL`.
- **Payment provider:** The first adapter follows Lemon Squeezy's webhook scheme (merchant of record), behind a `PaymentProvider` interface. No provider account is created. Ownership binds to an account through a server-created checkout intent, never through client-supplied account IDs.
- **Transfer limit (audit H2):** 2 device transfers per rolling 30 days per owned product, with the offline file TTL kept at 30 days. At most three machines can hold a valid offline file at once in the worst case. Change via `TRANSFER_LIMIT_COUNT` and `TRANSFER_LIMIT_WINDOW_DAYS`.
- **Downloads:** S3-compatible presigned GET URLs valid for 5 minutes (Cloudflare R2 planned, MinIO locally), returned with the file's SHA-256.
- **Delivery:** Four stacked PRs (foundation, purchases, devices, downloads), each audited at its head before merge approval is requested.
- **Hosting:** Not chosen. The API ships as a container image so it can run on the same small host as Keygen CE. Picking a host needs the user's approval.

## 2026-12-12 · Production API v1 build-time choices

**Kind**: Decided on delegation

These were made during the build and reviews. Each is listed for the user to confirm.

- **Duplicate purchases:** A second paid order on the same checkout intent, or for a product the account already owns, is held as `needs_review`. It grants nothing and creates no second license. Buying again after a refund is allowed. An intent that has expired still grants, because the payment already happened. A full-discount (total 0) paid order grants ownership.
- **Test-mode payments:** Ignored in production, whether `test_mode` is set in `meta` or in `data.attributes`.
- **Revoked ownership:** Activation, offline files, deactivation and downloads are all refused with 403.
- **Downloads while the license is pending:** Allowed, because an installer cannot be activated without a license.
- **Local MinIO images:** The community rebuild `pgsty/minio` and `pgsty/mc`, pinned by digest, because upstream MinIO images are no longer pullable. Local development only; production storage is planned on Cloudflare R2.
- **HTTPS outside development:** The auth issuer, JWKS, checkout, Keygen and storage URLs must be `https://` unless `NODE_ENV` is `development` or `test`. A same-host Keygen in production therefore needs TLS, or this rule needs a private-network exception when hosting is chosen.

# LazyFX

LazyFX owns the storefront and the backend (`apps/api/`) for Adobe After Effects and Premiere Pro plugins developed in `LazyFX-plugins`, plus the published HTTP contract consumed by the storefront and the desktop Product Manager (`LazyFX-tools`). The [approved business foundation](docs/SPEC.md) defines ownership across repositories.

Agent-Kit global rules and preferences usually come from the harness. If they are missing, read `rules/GLOBAL.md`, `local/MODELS.md`, and `local/PREFS.md` in `~/Desktop/Agent-kit/`. This file takes precedence for project-specific rules.

## Playbooks

- Use the Agent-Kit Web playbook at `~/Desktop/Agent-kit/skills/playbooks/web.md` for storefront planning.
- Use the Agent-Kit API playbook at `~/Desktop/Agent-kit/skills/playbooks/api.md` for `apps/api/`.

## Stack

- **Storefront**: Static Astro + TypeScript (`strict` config). Customer accounts are in scope: customers browse without an account and sign in at checkout; the desktop Product Manager (`LazyFX-tools`) signs in with the same account, shows only purchased products, and activates automatically on install (no manual license keys).
- **Backend (`apps/api/`)**: Isolated backend with its own deploy and secrets (never inside Astro routes/pages; the storefront never imports server secrets). Candidate stack (not locked; see [decisions](docs/DECISIONS.md)): TypeScript + Hono API, Supabase Auth and Postgres, Cloudflare R2 for plugin files, and self-hosted Keygen Community Edition for licenses and machines on a small container host or VPS.

## Commands

| Job | Command |
| --- | --- |
| Check staged documentation | `git diff --cached --check` |
| Restore project-local frontend skills | `npx skills experimental_install --agent codex antigravity --frozen-lockfile` |
| Verify project-local frontend skills | `npx skills list` |
| Install dependencies | `npm ci` (root, `apps/storefront` and `apps/api` workspaces) |
| Start dev server | `npm run dev` (runs `@lazyfx/storefront`) |
| Typecheck | `npm run typecheck` (runs `astro check` in `apps/storefront`) |
| Build static site | `npm run build` (outputs to `apps/storefront/dist/`) |
| Preview production build | `npm run preview` (serves `apps/storefront/dist/`) |
| Licensing spike (in `apps/api/spikes/keygen-ce/`, needs Docker) | `npm run env`, `npm run setup`, `npm run e2e`, `npm run backup-drill`, `npm run teardown -- --all` |
| API typecheck, lint, test, build | `npm run api:typecheck`, `npm run api:lint`, `npm run api:test` (unit + Testcontainers integration, needs Docker), `npm run api:build` |
| API dev server and local Postgres (in `apps/api/`) | `npm run env:generate`, `docker compose up -d --wait postgres`, `npm run migrate:up`, then `npm run api:dev` from the root |
| API full local stack (Postgres, Keygen CE, Redis, MinIO; needs Docker and `.env` from `env:generate`) | `npm run api:stack:setup`, then `npm run api:stack:down` (`-- --all` also deletes its volumes) |
| API end-to-end journey (AC22, against the local stack) | `npm run api:e2e` |
| API migrations (in `apps/api/`) | `npm run migrate:up`, `npm run migrate:down` (one step), `npm run migrate:status` |
| API contract | `npm run openapi:generate -w apps/api` rewrites `apps/api/openapi.json`; `api:test` fails if it is stale |
| Storefront test, lint, end-to-end tests | Not yet configured. |

## Layout

- [Foundation spec](docs/SPEC.md) and [plan](docs/PLAN.md) cover the business direction across repositories.
- [State](docs/STATE.md) and the [decision log](docs/DECISIONS.md) track the storefront and backend (`apps/api/`).
- [Frontend skills guidance](docs/FRONTEND-SKILLS.md) covers primary frontend design guidance (`emil-design-eng` for visual and interaction decisions) and optional motion implementation.
- `apps/storefront/`: Static Astro + TypeScript storefront workspace (`@lazyfx/storefront`).
- `apps/api/`: Isolated backend service (`apps/api/spikes/keygen-ce/` keeps its own `package.json`, outside root npm workspaces).
- [Design specs](docs/design/DESIGN.md): Storefront design authority (`docs/design/DESIGN.md`, `docs/design/MOTION.md`, and `docs/design/studio/`).
- `apps/api/spikes/`: Throwaway proofs of concept. Not production code.

## Project rules

1. The LazyFX lead owns the website, storefront listings, product pages, `apps/api/` backend and published HTTP contract, and customer communication for installation, purchase, and download issues.
2. Use the plugins lead's release record for the artifact version, tested host and system combinations, installation and update steps, and known limitations. Label untested combinations as unverified. Check the customer journey in a test environment before asking the Chief of Staff to bring the release to the user for publication approval.
3. For support escalations, collect the plugin version, Adobe host and version, OS and architecture, symptoms, and reproduction steps as relevant. Share only the diagnostic details engineering needs. The plugins lead returns a diagnosis, workaround, or fix status. The LazyFX lead replies to the customer and updates installation or compatibility guidance as needed.
4. Work only within approved scope and keep competitor names, product names, identifying links, and source material out of all briefs and repository artifacts; use original LazyFX interfaces, demos, copy, and assets.
5. Leads must delegate all application implementation (storefront and `apps/api/`) to the configured implementation worker through Agent-Kit, including small application code changes. Leads must not write or modify application code themselves. Leads plan, brief workers, review and integrate their changes, and handle small coordination or documentation edits. Follow configured routing for other roles and keep one writer per repo or worktree.
6. Consult [docs/design/DESIGN.md](docs/design/DESIGN.md), the storefront design authority, for every storefront design, revision, and implementation, and follow its review process. Follow [frontend skills guidance](docs/FRONTEND-SKILLS.md) for storefront UI, interactions, and motion, with `emil-design-eng` as the primary skill for visual and interaction decisions. Applicable Designer and Implementation briefs must include project-level skill restore (`npx skills experimental_install --agent codex antigravity --frozen-lockfile`) and verification (`npx skills list` and `.agents/skills/<id>/SKILL.md`), with no dependency on global skills.
7. Follow the [GitHub workflow checklist](docs/GITHUB-WORKFLOW.md) from triage through closure. Work destined for main requires a PR. The Lead verifies the latest PR head, records the review disposition, and obtains specific user approval through the Chief of Staff before merging, deploying, or creating external accounts, cloud resources, or payment-provider sign-ups.
8. Confirm payments only server-side via verified webhooks (signature check, idempotency, replay protection); never grant ownership from client redirects or desktop requests.
9. Keep the backend in `apps/api/` with its own deploy and secrets (never in Astro routes/pages). Storefront and desktop app (`LazyFX-tools`) never hold privileged credentials (Keygen admin/product tokens, DB service keys, payment secrets, storage write keys) — only user-scoped short-lived tokens or signed, scoped download URLs. Treat the `apps/api/` HTTP contract as a versioned published interface for storefront and `LazyFX-tools`; announce breaking changes via Chief of Staff.
10. Desktop sign-in uses the system browser with OAuth 2.0 authorization code + PKCE and a loopback redirect (RFC 8252, RFC 7636); no embedded webviews.
11. Treat Keygen signing keys as a release-blocking asset: before first paid release, document key location, at least two offline encrypted backups (Keygen DB + `ENCRYPTION_*` values), restore owner, and a tested restore. Use only clearly fake local test data in dev, spikes, and tests (`.env` untracked, `.env.example` placeholders only).
12. Send security, auth, payments, webhooks, licensing, signing-key, and download-authorization changes to a fresh-context Agent-kit Auditor against the exact PR head before requesting merge approval through the Chief of Staff.

## Never

- Commit `.env*` files (except `.env.example` with placeholders), credentials, tokens, or API keys.
- Commit Keygen signing or private keys, `ENCRYPTION_*` values, `SECRET_KEY_BASE`, admin tokens, or real license keys.
- Commit payment details, webhook secrets, or real provider payloads.
- Commit customer media or personal data (real customer names, emails, addresses, IPs, machine fingerprints, or database dumps).
- Paste secrets in issues, PRs, briefs, commit messages, or logs.
- Commit or push directly to `main`, force-push, merge, deploy, or create external accounts, cloud services, or payment-provider sign-ups without prior user permission through the Chief of Staff.

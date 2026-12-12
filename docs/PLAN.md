# LazyFX business foundation plan

**Goal.** Give both leads a shared business brief and the local documentation they need to pick up work in their existing threads.

**Spec.** [LazyFX business foundation](SPEC.md). Part A was approved on 2026-12-01.

The storefront repo keeps the shared spec and plan. Each repo keeps its own instructions, state, and decision log. This phase uses Markdown and Git. Product selection, implementation, market research, and publication belong to later phases.

## LazyFX storefront lead

- [x] Adapt the Agent-Kit templates for `AGENTS.md`, `docs/STATE.md`, and `docs/DECISIONS.md`. Point each file to the shared spec. List the Web playbook and record that website and commerce choices are open.
- [x] Record responsibility for storefront listings, first-line support, and customer communications. Use a hypothetical install issue to check that the handoff sends only diagnostic details to the plugins lead and keeps the customer reply with the storefront lead.
- [x] Verify the Markdown references and run `git diff --cached --check`. Commit only foundation docs on `docs/business-foundation` and report the commit and check output.

## LazyFX-plugins lead

- [x] Adapt the Agent-Kit templates for `AGENTS.md`, `docs/STATE.md`, and `docs/DECISIONS.md`. Reference the shared spec in sibling `LazyFX`, using a path relative to each file. Record the portfolio model and independent product versioning. Leave host and technology choices open.
- [x] Record ownership of release artifacts and tested compatibility. Walk through a sample release with an unverified host or OS combination. Confirm the listing would label that combination unverified and that publication goes to the user for approval. Check that the discovery criteria cover demand, alternatives, delivery risks, and what remains to validate.
- [x] Verify the Markdown references and run `git diff --cached --check`. Commit only foundation docs on `docs/business-foundation` in this repo and report the commit and check output.

## Chief of Staff

- [x] Check both commits, the spec references, and both walkthroughs. Confirm the decision logs agree about ownership, the first product, and publication approval. Bring the result to the user in this thread.

Foundation commits were `bcbe680` in `LazyFX` and `16bb620` in `LazyFX-plugins`. The support walkthrough kept the reply with the storefront lead. The release walkthrough kept the untested system marked unverified and reserved publication approval for the user.

---

# Hero headline kinetic typography intro plan

**Spec.** [Hero headline kinetic typography intro](SPEC.md#feature-hero-headline-kinetic-typography-intro). Part A revision 4 was approved on 2026-12-10. Branch: `feat/hero-kinetic-type`.

Tasks 1 and 2 can run in parallel. Task 3 can start before task 2 finishes, because it ships with marked placeholders for characters that are not ready yet.

- [ ] **1. Design pass (Designer).** Confirm the typeface set against the spec's personality list, the substitution map and the storyboard timings. Check the licence and subset size of each face. Record any change as a specific spec revision for the user. Verify: a written note on the DESIGN.md review dimensions, and each font's subset size listed.
- [ ] **2. Character art (Image role).** Produce the four letter-shaped characters from [the image brief](briefs/hero-kinetic-image.md). At most two revision rounds. Verify: the lead views every file, checks that each one reads as its letter at 64 px, and checks size and transparency.
- [x] **3. Build (Implementation worker).** Implement Part B from [the implementation brief](briefs/hero-kinetic-implementation.md). Verify: `npm run typecheck` and `npm run build` pass, and the worker returns screenshots at 1440, 1080 and 390 px plus a reduced-motion run.
- [ ] **4. Verification (Lead).** Check each Given/When/Then in the spec against the running build: frame captures for legibility, the CTA start time, CLS from a performance trace, reduced motion, no-JS, the 1.5 s burst cut-off, and screen-reader output. Run the `anti-slop` check on the diff. Verify: pasted command output and captures in the PR.
- [x] **5. Review and PR.** Run the `docs/design/DESIGN.md` review, update `docs/design/MOTION.md` and `docs/design/studio/DESIGN.md`, and open a PR per [the GitHub workflow](GITHUB-WORKFLOW.md). Merging needs the user's specific approval.

The build merged in PR #17 (`10bfeff`). Task 2 (character art) is still open, and the four characters remain flagged off. The screen-reader and real-phone checks in task 4 are still open; see [STATE](STATE.md).

---

# Click sound effects plan

**Spec.** [Click sound effects](SPEC.md#feature-click-sound-effects). Part A was approved on 2026-12-12. Branch: `feat/click-sfx`.

- [x] **1. Build (Implementation worker).** Implement Part B with the mockup recipes. Verify: typecheck and build pass, and the worker reports each Given/When/Then with evidence.
- [x] **2. Verification (Lead).** Check the sound map with events logged from the engine (no audio needed), the mute state and its persistence, keyboard reach at 1440, 1080 and 390 px, and that there are no audio requests. Run the `anti-slop` check.
- [x] **3. PR and review.** Run the DESIGN.md review and open a PR. Merging needs the user's specific approval. Merged in PR #18.

---

# Production API v1 plan

**Spec.** [Production API v1](SPEC.md#feature-production-api-v1-appsapi). Hardened scope picked on 2026-12-12; open choices delegated to the Lead. Four stacked PRs. Each task runs as one Implementation worker on its own branch, built on the previous one; the Lead reviews, verifies and opens the PR; a fresh-context Auditor reviews each PR head (project rule 12).

- [x] **1. Foundation** (`feat/api-v1-foundation`). Workspace, config, app factory, problem details, body cap, CORS, request ID, logging with redaction, rate limiter, Postgres and migrations, token check and accounts, `GET /v1/health` and `GET /v1/me`, OpenAPI generation and contract check, local compose with Postgres. Verify: AC1–AC7 tests, `typecheck`, `lint`, `build`, `test` pass.
- [x] **2. Purchases** (`feat/api-v1-purchases`). Catalog, checkout intents, payment provider adapter, webhook route, orders, webhook events, entitlements, Keygen client and idempotent license provisioning, refunds. Verify: AC8–AC13 tests, including a concurrent duplicate delivery.
- [x] **3. Devices** (`feat/api-v1-devices`). Owned-products list, activation, deactivation with transfer limit, offline machine file, device audit log, object-level authorization tests. Verify: AC14–AC20 tests.
- [x] **4. Downloads and e2e** (`feat/api-v1-downloads`). Releases, signed download URLs, compose with Keygen CE and MinIO, env generator, end-to-end script. Verify: AC21–AC22, with the e2e run output pasted.
- [x] **5. Docs and state.** README, AGENTS commands, CHANGELOG, STATE and DECISIONS updated in each PR.

Built as PRs #26 (foundation), #27 (purchases), #28 (devices) and #29 (downloads and e2e), tracked in #25. Each passed a fresh-context Auditor recheck at its head. All four wait for the user's merge approval.

# State

Updated: 2026-12-12

## Now

`main` is at `f44f2cd`. PR #21 added the backend foundation and the Keygen CE licensing spike (`apps/api/`, issue #20 closed). PR #22 moved the storefront into the `apps/storefront/` workspace and the design docs into `docs/design/`. The storefront is not deployed. The production API is not started.

## Done this session

- 2026-12-12: The Lead audited PR #21 at `63b6d80` at the user's request and reran the spike independently (25/25). Findings are on [PR #21](https://github.com/edisonmalasan/LazyFX/pull/21). The production requirements are recorded in `docs/DECISIONS.md`. The user approved and merged #21 (`04850c1`) and #22 (`f44f2cd`), then the merged branches were deleted. Added the Agent-Kit API playbook and brought the README, AGENTS commands, PLAN and SPEC up to date with the current setup.
- 2026-12-12: Moved the Astro storefront into `apps/storefront/` (`@lazyfx/storefront`) with an npm-workspaces root and moved `DESIGN.md`, `MOTION.md`, and `docs/studio/` under `docs/design/`, with identical `dist/` build output verified via SHA-256 comparison.

- 2026-12-12: Folded `LazyFX-api` governance and decisions into `LazyFX` (`AGENTS.md`, `.gitignore`, `docs/DECISIONS.md`, `docs/GITHUB-WORKFLOW.md`, `tsconfig.json` excluding `apps/api`, `apps/api/README.md`) and ported the Keygen CE local spike (`edisonmalasan/LazyFX-api#3`, `50c00b3`) to `apps/api/spikes/keygen-ce/`. Re-verified in this repo (`25/25` e2e checks, backup/restore drill, `25/25` post-restore e2e checks, clean `teardown -- --all`, and root storefront `typecheck` + `build`). Verified Keygen CE findings:
  - CE covers every needed feature for the approved licensing flow.
  - CE has no event logs (`GET /event-logs` returns 404), so LazyFX needs its own activation and transfer audit log.
  - The tested CE image (`v1.7.5`) signs machine files only with Ed25519, RSA, or ECDSA, not ML-DSA.
  - Backups require both the Keygen database and the `ENCRYPTION_*` values, or the signing key cannot be recovered.
- 2026-12-12: Replaced the walkthrough after Product Manager with three interactive motion studies, five expandable answers and the newsletter footer. The header and mobile drawer now link to the new sections. The email form is a local preview.

- 2026-12-12: Shipped click sound effects in PR #18 (merged as `eb38521`, head `626a69f`), from the mockup the user approved on 2026-12-12 (spec "Feature: Click sound effects"). `apps/storefront/src/scripts/sfx.ts` synthesizes every sound with the Web Audio API, so the site loads no audio files. Each control type has its own sound and each of the six plugins has one matching its identity. Sound is on by default, and a header mute toggle remembers the visitor's choice. Nothing plays on hover, scroll, page load or the hero intro. The build ran on the implementation worker; the lead verified the sound map, mute persistence and keyboard access with a headless debug-event check.
- 2026-12-10: Merged the hero kinetic typography intro in PR #17 (`10bfeff`).
- 2026-12-10: Built the hero headline kinetic typography intro on `feat/hero-kinetic-type` (spec Part A revision 5). The headline has a CSS spring entrance with a letter burst at the squeeze, six subset OFL display faces, plugin emblems and vector marks, and resolves into the resting headline by 2.8 s. It is static under reduced motion. The four LazyFX character substitutions are flagged off (`ready: false`) until the image role delivers art from `docs/briefs/hero-kinetic-image.md`. The build ran as a Claude subagent, a one-time rule 5 exception recorded in `docs/DECISIONS.md`.

- Audited storefront animation opportunities (`$find-animation-opportunities` + `emil-design-eng`) and shipped the GSAP migration and `PluginEcosystemGallery` in PR #11 (`3e9a683`).
- Designed 6 original LazyFX plugin identity SVGs (`LazyGrid`, `LazyEcho`, `LazySnap`, `LazyEase`, `LazyStagger`, `LazyMask`) in `public/studio/plugins/` and typed metadata in `src/data/plugins.ts`.
- Built isolated, reusable `PluginEcosystemGallery.astro` (`pluginGallery.ts`, `plugin-gallery.css`) between Hero and Product Manager using GSAP `Timeline` + `ScrollTrigger` (`pin`, `scrub: 0.6`, `matchMedia`).
- Decoupled `ProductManager.astro` from page scroll and upgraded it with GSAP `Flip` (sliding tab pill, Launch/Exit Demo), `Timeline` + `DrawSVGPlugin` (simulated purchase checkmark & confirmation), smooth discrete layer swaps, drag-lift drop targets, and CSS `:active` / `@starting-style` polish.
- Fixed PR #11 accessibility and focus regressions before merging: kept focused gallery card actions visible across pin/pan and scroll, consolidated `#workspace` keyboard activation, fixed `runPurchaseTransition` close/motion-change race, and reconciled `docs/studio/DESIGN.md`.
- Shipped and merged PR #12 (`e0a9322`, head `0cccacd`) adding the hero `SplitText` word-by-word headline choreography, hero/nav hover and press states, layered `CurtainMenu.astro` side navigation, full-viewport-width infinite plugin logo marquee, and compact navbar transitions, plus updated `MOTION.md`.
- Deleted the merged remote `feat/hero-curtain-marquee-nav-motion` branch and synced local `main` to `origin/main`.
- Implemented the 3-state desktop navbar & spacious floating sticky white pill bar (`--nav-measure: 1180px`/`1320px`, steady `110px` height with zero vertical jump, 100%-interruptible pure-CSS `--nav-spring` transitions, `82px` floating pill on scroll-up or desktop 3-bar hamburger click, collapsing back to compact floating cluster on scroll-down), spring hover/press pill feedback, pure-ink nav links with sibling dimming (no hover underlines), and mega-menu staggered component entry + inward card hover animation.
- Made hero plugin marquee wordmarks non-interactive (no click-to-jump section navigation), removed simulated purchase flow/modal from `ProductManager` so tool cards launch the live demo directly, and tuned `.intro h2` into a bidirectional gray-to-black word-by-word scroll-scrubbed lyrics reveal synced after pinned gallery layout.
- Verified typecheck, production build, and live Chromium stress/visual checks across desktop (`1440x900`, `1080x800`) and mobile (`390x844`), and updated `MOTION.md` and `docs/studio/DESIGN.md`.

## Next

- Plan the production `apps/api/` service (API playbook): pick the stack from the candidates, write the HTTP contract for the storefront and `LazyFX-tools`, and build the audit's production requirements in from the start (see `docs/DECISIONS.md`). Creating external accounts or cloud resources needs the user's approval through the Chief of Staff.
- Ask the Chief of Staff for the user's decision on archiving `LazyFX-api`.
- Commission the four hero characters from the image role (Codex) with `docs/briefs/hero-kinetic-image.md`. Then set `ready: true` per character, check placement, and confirm that each one reads as its letter.
- Test the hero intro with a screen reader and on real phones. Neither was tested in the build.
- Listen to the click sounds on real speakers and phones. Verification was headless, so it confirmed each sound was scheduled but not how it sounds.

1. Confirm LazyGrid compatibility, signed installation, and release details with the plugins lead before publication.
2. Decide on hosting, deployment, and commercial rollout details recorded in `docs/DECISIONS.md`.

## Blockers

- Product release still depends on verified compatibility, signed installation, and publication approval.

## Open decisions

- Commercial product and audience, verified host versions, storefront hosting, payment provider, and backend stack candidates (`apps/api/`).

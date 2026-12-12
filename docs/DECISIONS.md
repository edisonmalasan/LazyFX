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

## 2026-12-02 · Storefront frontend architecture and motion choices

**Kind**: Decided on delegation

The storefront prototype was ported into Astro (`src/components/`, `src/layouts/BaseLayout.astro`, `src/data/storefront.ts`, `src/styles/`, `src/scripts/storefront.ts`) without adding runtime dependencies. CSS transitions (`--ease-out` and GPU transforms) cover all UI and layout demo motion, keeping GSAP unbundled until coordinated multi-step timelines are needed. Bundled fonts (`Dela Gothic One`, `Space Grotesk`) and their OFL notices live in `public/fonts/`. The newsletter preview remains client-side only, and dialogs mark LazyGrid compatibility and release details as pending verification. Revisit when product discovery confirms host support, pricing, and commerce flows.

## First product and launch audience

**Kind**: Open

The first plugin, buyer segment, Adobe host, and supported versions depend on discovery. The plugins lead will gather evidence of demand, alternatives, likely build and support effort, and what still needs validation. The Chief of Staff brings the recommendation to the user for approval.

## Website and commerce

**Kind**: Open

The [storefront design system](../DESIGN.md) defines the visual rules and review process. Data storage, hosting, pricing, licensing, sales channels, and payment providers remain open. Use the Agent-Kit Web playbook during storefront planning. Evaluate checkout, refunds, license handling, privacy, and payment security against the chosen provider and markets before implementation.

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

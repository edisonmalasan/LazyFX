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

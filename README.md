# LazyFX Storefront

Static Astro + TypeScript storefront for LazyFX motion-design tools. LazyGrid is the current focus and is presented as an in-development concept preview without unverified compatibility, pricing, release dates, or checkout flows.

## Requirements

- Node.js and npm (`npm ci`)
- Project-local frontend skills (`skills-lock.json`)

## Run locally

```sh
npx skills experimental_install --agent codex antigravity --frozen-lockfile
npx skills list
npm ci
npm run dev
```

## Verify and build

```sh
npm run typecheck
npm run build
npm run preview
```

- `npm run typecheck` runs `astro check` against the strict TypeScript configuration in `apps/storefront/`.
- `npm run build` outputs the static site to `apps/storefront/dist/`.
- `npm run preview` serves the built `apps/storefront/dist/` bundle locally.

## Repository layout

```text
LazyFX/
├─ AGENTS.md  CLAUDE.md  README.md  .gitignore  skills-lock.json  .agents/
├─ package.json        # npm-workspaces root proxying dev, build, preview, typecheck
├─ package-lock.json
├─ apps/
│  ├─ storefront/      # @lazyfx/storefront (src/, public/, astro.config.mjs, tsconfig.json)
│  └─ api/             # isolated backend (spikes/keygen-ce keeps its own package.json)
└─ docs/
   ├─ SPEC.md  PLAN.md  STATE.md  DECISIONS.md  GITHUB-WORKFLOW.md  FRONTEND-SKILLS.md  STUDIO-ITERATION.md
   ├─ design/          # DESIGN.md, MOTION.md, studio/
   └─ briefs/
```

`packages/shared/` is omitted for now and will be added when the first shared type exists.

## Structure

- `apps/storefront/src/pages/index.astro`: Approved LazyFX storefront entry route with the studio navigation, hero, interactive Product Manager, scroll-driven composition gallery, and footer.
- `apps/storefront/src/pages/studio.astro`: Redirect route to `/` for previous review links.
- `apps/storefront/src/layouts/BaseLayout.astro`: Document shell, metadata, SVG sprite, skip link, stylesheets, and client script entry.
- `apps/storefront/src/components/`: Section and UI components (`AnnouncementTicker`, `SiteHeader`, `HeroSection`, `WorkflowSection`, `ToolboxSection`, `SiteFooter`, `InfoDialogs`, `BrandMark`, `IconSprite`, `CursorRing`).
- `apps/storefront/src/data/storefront.ts`: Typed copy, tile motifs, layout demo coordinates, toolbox cards, and dialog content.
- `apps/storefront/src/styles/`: Design tokens (`tokens.css`) and shared utilities, button rules, and tile motifs (`global.css`).
- `apps/storefront/src/scripts/storefront.ts`: Typed client behaviors for the ticker toggle, workflow demo transitions, toolbox rail controls, native `<dialog>` triggers, local signup preview, and pointer-only cursor ring.
- `apps/storefront/public/fonts/`: Bundled Latin WOFF2 files for Dela Gothic One and Space Grotesk along with their SIL Open Font License notices (`OFL-Dela-Gothic-One.txt`, `OFL-Space-Grotesk.txt`).
- `apps/storefront/public/favicon.svg`: Original LazyFX geometric mark icon.

## Design and behavior decisions

- **CSS over GSAP runtime**: Transitions use CSS custom easing (`cubic-bezier(0.23, 1, 0.32, 1)`), container-query transforms (`1cqw`/`1cqh`), and `@starting-style` modal entry rather than adding a JS animation dependency.
- **Input-aware motion**: Workflow layout transitions animate only on pointer clicks (`event.detail > 0`); keyboard activations apply immediately. Decorative hover, float, glitch, and cursor-ring effects require `(hover: hover) and (pointer: fine)` and `(prefers-reduced-motion: no-preference)`.
- **Concept boundaries**: The announcement bar includes a pause/resume control, dialogs state that host compatibility and installation steps await verification, and the newsletter form confirms locally without network requests or storage.
- **Narrow viewport fit**: At `<= 395px` (verified at `320x720`), the sticky header wordmark, action button, and nav link padding tighten so all controls remain inside the bordered bar while keeping `44px` minimum touch targets.

## Storefront design system

See [docs/design/DESIGN.md](docs/design/DESIGN.md), [docs/design/studio/DESIGN.md](docs/design/studio/DESIGN.md), [docs/design/MOTION.md](docs/design/MOTION.md), and the [studio iteration notes](docs/STUDIO-ITERATION.md). The previous baseline storefront remains recoverable at commit `8ca7932`.

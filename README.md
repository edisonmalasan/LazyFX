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

- `npm run typecheck` runs `astro check` against the strict TypeScript configuration.
- `npm run build` outputs the static site to `dist/`.
- `npm run preview` serves the built `dist/` bundle locally.

## Structure

- `src/pages/index.astro`: Approved LazyFX storefront entry route with the studio navigation, hero, interactive Product Manager, scroll-driven composition gallery, and footer.
- `src/pages/studio.astro`: Redirect route to `/` for previous review links.
- `src/layouts/BaseLayout.astro`: Document shell, metadata, SVG sprite, skip link, stylesheets, and client script entry.
- `src/components/`: Section and UI components (`AnnouncementTicker`, `SiteHeader`, `HeroSection`, `WorkflowSection`, `ToolboxSection`, `SiteFooter`, `InfoDialogs`, `BrandMark`, `IconSprite`, `CursorRing`).
- `src/data/storefront.ts`: Typed copy, tile motifs, layout demo coordinates, toolbox cards, and dialog content.
- `src/styles/`: Design tokens (`tokens.css`) and shared utilities, button rules, and tile motifs (`global.css`).
- `src/scripts/storefront.ts`: Typed client behaviors for the ticker toggle, workflow demo transitions, toolbox rail controls, native `<dialog>` triggers, local signup preview, and pointer-only cursor ring.
- `public/fonts/`: Bundled Latin WOFF2 files for Dela Gothic One and Space Grotesk along with their SIL Open Font License notices (`OFL-Dela-Gothic-One.txt`, `OFL-Space-Grotesk.txt`).
- `public/favicon.svg`: Original LazyFX geometric mark icon.

## Design and behavior decisions

- **CSS over GSAP runtime**: Transitions use CSS custom easing (`cubic-bezier(0.23, 1, 0.32, 1)`), container-query transforms (`1cqw`/`1cqh`), and `@starting-style` modal entry rather than adding a JS animation dependency.
- **Input-aware motion**: Workflow layout transitions animate only on pointer clicks (`event.detail > 0`); keyboard activations apply immediately. Decorative hover, float, glitch, and cursor-ring effects require `(hover: hover) and (pointer: fine)` and `(prefers-reduced-motion: no-preference)`.
- **Concept boundaries**: The announcement bar includes a pause/resume control, dialogs state that host compatibility and installation steps await verification, and the newsletter form confirms locally without network requests or storage.
- **Narrow viewport fit**: At `<= 395px` (verified at `320x720`), the sticky header wordmark, action button, and nav link padding tighten so all controls remain inside the bordered bar while keeping `44px` minimum touch targets.

## Storefront design system

See [DESIGN.md](DESIGN.md), [docs/studio/DESIGN.md](docs/studio/DESIGN.md), [MOTION.md](MOTION.md), and the [studio iteration notes](docs/STUDIO-ITERATION.md). The previous baseline storefront remains recoverable at commit `8ca7932`.

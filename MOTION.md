# LazyFX Storefront Motion Specification

This specification documents the approved GSAP and CSS motion system for the LazyFX storefront at `/` (`/studio/` redirects to `/`). All animations follow [DESIGN.md](DESIGN.md), [docs/studio/DESIGN.md](docs/studio/DESIGN.md), and [docs/FRONTEND-SKILLS.md](docs/FRONTEND-SKILLS.md) (`gsap-skills` for complex choreography and `emil-design-eng` for interaction restraint and UI polish).

## Motion Architecture & Easing Tokens

GSAP (`gsap` v3.15+) is initialized once in [src/scripts/gsapConfig.ts](src/scripts/gsapConfig.ts) with `ScrollTrigger`, `Flip`, `SplitText`, `CustomEase`, `DrawSVGPlugin`, and `ScrollToPlugin`.

| Token / Ease | Curve | Usage |
| --- | --- | --- |
| `lazyOut` / `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | UI entrances, button press feedback, tab pill flips, discrete layer swaps, inspector reveal |
| `lazyInOut` / `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | On-screen FLIP transitions (Launch / Exit Demo, Workflow step reflow, gallery unfold) |
| `lazyCinema` / `--shell-ease` | `cubic-bezier(0.25, 0.46, 0.45, 0.94)` | Gallery camera dive and desktop mega-menu shell transitions |
| `lazySnap` | `cubic-bezier(0.22, 1.12, 0.32, 1)` | Restrained settle on simulated purchase confirmation (seal & artwork) |
| `--spring` | `cubic-bezier(0.22, 1.48, 0.24, 1)` | Desktop mega-menu staggered card entrance (CSS) |

All GSAP scroll and entrance timelines run inside `gsap.matchMedia()` so desktop pinning and motion automatically revert on narrow viewports or under `prefers-reduced-motion: reduce`.

## 1. Animated Plugin Ecosystem Gallery (`PluginEcosystemGallery.astro`)

The previous editor-to-gallery scroll sequence is preserved and repurposed as an isolated, reusable component ([PluginEcosystemGallery.astro](src/components/studio/PluginEcosystemGallery.astro), [pluginGallery.ts](src/scripts/pluginGallery.ts), [plugin-gallery.css](src/styles/plugin-gallery.css)) positioned between the Hero and the standalone Product Manager. It showcases six distinctive LazyFX plugin visual identities (`LazyGrid`, `LazyEcho`, `LazySnap`, `LazyEase`, `LazyStagger`, `LazyMask`).

At `>= 850px` width, `>= 600px` height, and `prefers-reduced-motion: no-preference`, a pinned GSAP `Timeline` + `ScrollTrigger` (`end: "+=240%"`, `scrub: 0.6`, `invalidateOnRefresh: true`) drives five continuous phases:

| Progress | Choreography |
| --- | --- |
| `0–10%` | Hold the framed `LazyFX Suite` showcase card at reading scale with all six plugin identities arranged in a 3×2 mosaic. |
| `10–34%` | Camera dive: the outer suite frame scales (`1 → 1.24`) and dissolves (`opacity: 1 → 0`) while the `#f2f1f3` gallery backdrop fades in. |
| `14–40%` | Horizontal unfold: top-row cards (`0–2`) expand symmetrically while bottom-row cards (`3–5`) clear horizontally (`power2.out`) before rising into the strip line (`y: 12`), preventing row overlap. |
| `40–78%` | Editorial horizontal pan across all six plugin identity cards with subtle inner emblem parallax (`xPercent: -3 → 3`). |
| `78–100%` | Settle into a balanced six-card ecosystem lockup (`scale <= 0.56`) and reveal the centered editorial heading (`autoAlpha: 0 → 1, y: 18 → 0`). |

- Clicking **Try in Product Manager ↗** on `LazyGrid` or `LazyEcho`, or **Open Product Manager ↓**, shares the `#workspace` anchor handler (preserving modified clicks), scrolls smoothly via `ScrollToPlugin`, dispatches `lazyfx:select-tool`, and moves focus to the selected destination in the Product Manager.
- Focused card actions stay horizontally visible inside the viewport across gallery pin/pan, including when scrolling while a card action is focused.
- Narrow viewports and `prefers-reduced-motion: reduce` render a non-pinned horizontal scroll-snap rail with accessible `←` / `→` controls; at `<= 650px`, hero study wordmarks use a static, natively scrollable rail without auto-looping.

## 2. Standalone Interactive Product Manager (`ProductManager.astro`)

The Product Manager ([ProductManager.astro](src/components/studio/ProductManager.astro), [manager.ts](src/scripts/manager.ts), [manager.css](src/styles/manager.css)) sits in its own independent showcase band (`.pm-stage`), never scaled or disabled by page scroll. Motion prioritizes crisp, native desktop-application responsiveness:

- **View navigation (Discover / Library / Settings):** Active tab pill glides between tabs using GSAP `Flip` (`240ms`, `lazyOut`). View panel crossfades subtly (`200ms`, `opacity` + `y: 6 → 0` + `scale: 0.99 → 1`). Library cards enter with a `40ms` stagger.
- **Product details dialog:** Native `<dialog id="pm-detail">` opens via CSS `@starting-style` (`opacity: 0, scale(0.96)`, `200ms var(--ease-out)`).
- **Simulated purchase (delight budget):** A sequenced GSAP `Timeline` confirms ownership: brief `120ms` blur-bridge confirm beat → header art surface tints lavender `#d9cbff` → sage `#d8edc4` (`340ms`) → icon lifts and settles (`lazySnap`) → ownership seal scales from `0.88 → 1` while its inline SVG checkmark draws via `DrawSVGPlugin` (`280ms`, `power3.out`) → Library `#pm-count` badge micro-pops (`1 → 1.24 → 1`) → CTA morphs into `Launch demo →` with a `2px` blur crossfade (`180ms`).
- **Launch & Exit Demo:** GSAP `Flip` transfers `#composition` smoothly between `#pm-poster` and `#pm-screen` (`440ms` launch / `380ms` exit, `lazyInOut`, `scale: true`) synchronized with `.pm-demohead` (`220ms`) and `.pm-inspector` (`260ms`, `x: 16 → 0`) reveals. Focus moves to `#pm-exit` on launch and returns to the triggering control on exit.
- **Live composition & controls:** Discrete layout changes (LazyGrid column steps, `Move layer forward →`, and drag-and-drop layer swaps) tween smoothly (`240ms`, `lazyOut`, `overwrite: "auto"`). Dragged layers lift (`scale * 1.05`) and highlight hovered drop targets. Continuous slider scrubs (`Spacing`, `Wave amplitude`) and `Play motion ▸` playback update synchronously (`gsap.set`) with zero tween lag. Playback pauses automatically on tab hide, off-screen scroll, or exit.
- **Press & hover restraint (CSS):** Pressable controls use `:active { transform: scale(0.97) }` (`160ms var(--ease-out)`). Hover lifts are gated behind `@media (hover: hover) and (pointer: fine)`.

## 3. Typography, Navigation & Workflow Story

- **Hero entrance ([studio.ts](src/scripts/studio.ts)):** One-time `SplitText` (`type: "lines"`, `mask: "lines"`, `autoSplit: true`, `aria: "auto"`) masked reveal (`680ms`, `80ms` stagger, `lazyOut`) paired with chip/CTA fade-rise. Replaced the legacy `font-weight: 900` keyframe to avoid glyph-width reflow.
- **Scroll-reading statement (`.intro h2`):** `SplitText` (`type: "words"`, `autoSplit: true`, `aria: "auto"`) scrubbed via `ScrollTrigger` (`scrub: 0.35`, `start: "top 84%"`, `end: "bottom 44%"`) from `#aaa8af` to `#19171c`.
- **Navigation & mega menu:** Compact header state (`>150px`) is driven by `ScrollTrigger.create` (zero raw scroll listeners). Desktop Product mega menu remains pure CSS transitions (`450ms` shell, `500ms` radius/shadow, `800ms` staggered cards) for instant hover interruptibility. `Escape` closes the menu and restores trigger focus.
- **Workflow Story ([FeatureStory.astro](src/components/studio/FeatureStory.astro)):** Pinned via `ScrollTrigger` on wide screens (`end: "+=115%"`). Step changes (`Select` / `Arrange` / `Reflow`) use GSAP `Flip` (`480ms`, `lazyInOut`, `24ms` stagger) instead of layout-thrashing CSS `top`/`left`/`width` transitions, with `220ms` copy crossfades.
- **Reduced motion:** Under `prefers-reduced-motion: reduce`, pinned scroll timelines do not mount, `SplitText` reveals skip cleanly, FLIP/purchase timelines collapse to instant state swaps with gentle `120ms` opacity fades, and CSS transitions collapse cleanly.

# LazyFX Storefront Motion Specification

This specification documents the approved GSAP and CSS motion system for the LazyFX storefront at `/` (`/studio/` redirects to `/`). All animations follow [DESIGN.md](DESIGN.md), [docs/studio/DESIGN.md](docs/studio/DESIGN.md), and [docs/FRONTEND-SKILLS.md](docs/FRONTEND-SKILLS.md) (`gsap-skills` for complex choreography and `emil-design-eng` for interaction restraint and UI polish).

## Motion Architecture & Easing Tokens

GSAP (`gsap` v3.15+) is initialized once in [src/scripts/gsapConfig.ts](src/scripts/gsapConfig.ts) with `ScrollTrigger`, `Flip`, `SplitText`, `CustomEase`, `DrawSVGPlugin`, and `ScrollToPlugin`.

| Token / Ease | Curve | Usage |
| --- | --- | --- |
| `lazyOut` / `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | UI entrances, button hover/press feedback, navbar hide/entry, tab pill flips, discrete layer swaps, inspector reveal |
| `lazyInOut` / `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | On-screen FLIP transitions (Launch / Exit Demo, Workflow step reflow, gallery unfold) |
| `lazyDrawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | Layered curtain side-menu sweeps (open and natural reverse) |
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

- **Try in Product Manager ↗** selects and focuses the corresponding tool. **Open Product Manager ↓** preserves the current selection and focuses the active view or demo exit. Both links preserve modified clicks and use smooth scrolling unless reduced motion is enabled.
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

## 3. Typography, Marquee, Navigation & Workflow Story

- **Hero headline animation ([studio.ts](src/scripts/studio.ts), [presentation.css](src/styles/presentation.css)):** `SplitText` (`type: "lines, words"`, `autoSplit: true`, `aria: "auto"`) with descender-safe masked line wrappers (`padding-bottom: 0.14em; margin-bottom: -0.14em`). Words rise line by line (`yPercent: 112 → 0`, `rotate: 1.8deg → 0`, `opacity: 0 → 1`, `720ms`, `55ms` word stagger, `160ms` line cadence, `lazyOut`) while emphasized words (`layers.`, `one.`) perform a non-reflowing `#783fed → #19171c` color settle (`650ms`). The announcement chip enters ahead (`440ms`) and the primary CTA settles from `scale: 0.96, y: 12` (`480ms`).
- **Button hover & press states (CSS):** All hero and navigation controls use GPU-composited transitions with `--ease-out` (`140–200ms`). Hover elevation/shadows and link underline sweeps (`scaleX(0 → 1)`) are gated inside `@media (hover: hover) and (pointer: fine)`. Press feedback applies universally via `:active` (`scale(0.96)` on hero/nav pills and links, `scale(0.92)` on the circular hamburger and close buttons).
- **Infinite plugin logo marquee ([studio.ts](src/scripts/studio.ts), [presentation.css](src/styles/presentation.css)):** Full-viewport-width strip (breaking out beyond the divider line measure) with dual cloned 12-logo `.marks-group` / `.marks-repeat` halves and matching seam padding looping seamlessly across desktop, ultra-wide, and mobile viewports via `gsap.to(marksTrack, { xPercent: -50, duration: 44, ease: "none", repeat: -1 })` inside a `5%` edge-fade CSS mask. Fine-pointer hover smoothly decelerates `timeScale` (`1 → 0`, `350ms`) and resumes on leave; keyboard focus pauses cleanly.
- **Navbar hide & compact floating entry ([studio.ts](src/scripts/studio.ts)):** Triggered by `ScrollTrigger.create({ start: 150 })` with full bidirectional interruptibility. Entering compact mode glides `.mast-logo`, `.mast-links`, and `.mast-help` upward (`y: -14`, `opacity: 0`, `180ms`, `18ms` stagger, `lazyOut`), uses GSAP `Flip` (`260ms`, `lazyOut`) to shift `Release status` and `Open manager` smoothly leftward, and brings in the circular hamburger button from `scale: 0.86, x: 14, opacity: 0` (`240ms`, `lazyOut`). Scrolling back to top reverses cleanly.
- **Layered curtain reveal side menu ([CurtainMenu.astro](src/components/studio/CurtainMenu.astro), [curtain-menu.css](src/styles/curtain-menu.css), [studio.ts](src/scripts/studio.ts)):** Clicking the hamburger trigger plays a paused GSAP `Timeline` sweeping three sequential right-to-left layers (`#00afff` cobalt at `0ms`, `#783fed` violet at `55ms`, crisp white panel at `110ms`; `440–480ms`, `lazyDrawer`) over a blurred scrim, followed by staggered editorial nav links (`x: 26 → 0`, `36ms` stagger, `lazyOut`) and footer CTA. Closing (`×`, backdrop click, `Escape`, or link click) reverses naturally at `timeScale(1.22)` and restores focus to `#nav-trigger`.
- **Scroll-reading statement (`.intro h2`):** `SplitText` (`type: "words"`, `autoSplit: true`, `aria: "auto"`) scrubbed via `ScrollTrigger` (`scrub: 0.35`, `start: "top 84%"`, `end: "bottom 44%"`) from `#aaa8af` to `#19171c`.
- **Desktop mega menu:** Remains pure CSS transitions (`450ms` shell, `500ms` radius/shadow, `800ms` staggered cards) for instant hover interruptibility. `Escape` closes the menu and restores trigger focus.
- **Workflow Story ([FeatureStory.astro](src/components/studio/FeatureStory.astro)):** Pinned via `ScrollTrigger` on wide screens (`end: "+=115%"`). Step changes (`Select` / `Arrange` / `Reflow`) use GSAP `Flip` (`480ms`, `lazyInOut`, `24ms` stagger) instead of layout-thrashing CSS `top`/`left`/`width` transitions, with `220ms` copy crossfades.
- **Reduced motion:** Under `prefers-reduced-motion: reduce`, pinned scroll timelines do not mount, `SplitText` reveals skip cleanly, the plugin logo marquee becomes a static centered strip (duplicate hidden), the curtain menu uses a `160ms` opacity fade without lateral sweep, navbar compact mode switches with zero movement, and FLIP/purchase timelines collapse to instant state swaps with gentle opacity fades.

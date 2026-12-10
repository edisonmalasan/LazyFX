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

- **View navigation (Discover / Library / Settings):** Active tab pill glides between tabs using GSAP `Flip` (`240ms`, `lazyOut`). View panel crossfades subtly (`200ms`, `opacity` + `y: 6 → 0` + `scale: 0.99 → 1`). Library cards (`LazyGrid`, `LazyEcho`) enter with a `40ms` stagger and launch directly into the live demo on click (simulated purchase dialog retired).
- **Launch & Exit Demo:** Clicking `Explore tool ↗` or any tool card runs GSAP `Flip` directly to transfer `#composition` smoothly between `#pm-poster` and `#pm-screen` (`440ms` launch / `380ms` exit, `lazyInOut`, `scale: true`) synchronized with `.pm-demohead` (`220ms`) and `.pm-inspector` (`260ms`, `x: 16 → 0`) reveals. Focus moves to `#pm-exit` on launch and returns to the triggering control on exit.
- **Live composition & controls:** Discrete layout changes (LazyGrid column steps, `Move layer forward →`, and drag-and-drop layer swaps) tween smoothly (`240ms`, `lazyOut`, `overwrite: "auto"`). Dragged layers lift (`scale * 1.05`) and highlight hovered drop targets. Continuous slider scrubs (`Spacing`, `Wave amplitude`) and `Play motion ▸` playback update synchronously (`gsap.set`) with zero tween lag. Playback pauses automatically on tab hide, off-screen scroll, or exit.
- **Press & hover restraint (CSS):** Pressable controls use `:active { transform: scale(0.97) }` (`160ms var(--ease-out)`). Hover lifts are gated behind `@media (hover: hover) and (pointer: fine)`.

## 3. Typography, Marquee, Navigation & Workflow Story

- **Hero headline animation ([studio.ts](src/scripts/studio.ts), [presentation.css](src/styles/presentation.css)):** `SplitText` (`type: "lines, words"`, `autoSplit: true`, `aria: "auto"`) with descender-safe masked line wrappers (`padding-bottom: 0.14em; margin-bottom: -0.14em`). Words rise line by line (`yPercent: 112 → 0`, `rotate: 1.8deg → 0`, `opacity: 0 → 1`, `720ms`, `55ms` word stagger, `160ms` line cadence, `lazyOut`) while emphasized words (`repetition.`, `motion.`) perform a non-reflowing `#783fed → #19171c` color settle (`650ms`). The announcement chip enters ahead (`440ms`) and the primary CTA settles from `scale: 0.96, y: 12` (`480ms`).
- **Button hover & press states (CSS):** Navigation and hero pills (`.mast-demo`, `.mast-news`, `#nav-trigger`, `.pill.primary`) scale smoothly to `1.05` on fine-pointer hover (`550ms` overshoot spring) and compress to `scale(0.91)` on `:active` (`100ms linear`). Navbar text links keep pure ink color with no hover underline, dimming sibling links to `opacity: 0.35` while another nav link is hovered or the Product menu is open.
- **Infinite plugin logo marquee ([studio.ts](src/scripts/studio.ts), [presentation.css](src/styles/presentation.css)):** Full-viewport-width decorative strip of non-interactive `<span>` wordmarks (clicking a plugin name does not jump sections) with dual cloned 12-logo `.marks-group` / `.marks-repeat` halves looping seamlessly across desktop, ultra-wide, and mobile viewports via `gsap.to(marksTrack, { xPercent: -50, duration: 44, ease: "none", repeat: -1 })` inside a `5%` edge-fade CSS mask. Fine-pointer hover smoothly decelerates `timeScale` (`1 → 0`, `350ms`) and resumes on leave.
- **3-state desktop navbar & floating sticky pill ([studio.ts](src/scripts/studio.ts), [presentation.css](src/styles/presentation.css)):** Above `1050px`, the header keeps a steady `110px` bar alignment across a wide `--nav-measure` (`min(1180px, calc(100% - 96px))`, `1320px` at `>= 1550px`) with zero vertical jump and uses 100%-interruptible pure-CSS spring transitions (`--nav-spring: cubic-bezier(0.33, 1.42, 0.05, 0.96)`, `0.8s`) driven by `#mast` state classes and native `inert` attributes: (1) flat transparent hero header (`scrollY <= 150px`), (2) minimized right-side cluster (`.mast-logo`, `.mast-links`, `.mast-help` glide to `translateY(-130px)`, `.mast-pills` shifts `translateX(-64px)`, and `.mast-burger-wrap` scales `0 → 1`) when scrolling down past `150px`, and (3) floating sticky white pill container (`82px` high, `18px` radius, soft elevation shadow) gliding down in lockstep on scroll-up (`>= 6px`) or clicking `#nav-trigger`—persisting while scrolling up back to the hero zone and collapsing back to the minimized cluster after `>= 10px` downward scroll when `#product-menu` is closed.
- **Layered curtain reveal side menu ([CurtainMenu.astro](src/components/studio/CurtainMenu.astro), [curtain-menu.css](src/styles/curtain-menu.css), [studio.ts](src/scripts/studio.ts)):** On viewports `<= 1050px`, clicking the 3-bar `#nav-trigger` plays a paused GSAP `Timeline` sweeping three sequential right-to-left layers (`#00afff` cobalt at `0ms`, `#783fed` violet at `55ms`, crisp white panel at `110ms`; `440–480ms`, `lazyDrawer`) over a blurred scrim, followed by staggered editorial nav links (`x: 26 → 0`, `36ms` stagger, `lazyOut`) and footer CTA. Closing (`×`, backdrop click, `Escape`, or link click) reverses naturally at `timeScale(1.22)` and restores focus to `#nav-trigger`.
- **Scroll-reading statement (`.intro h2`):** `SplitText` (`type: "words"`, `autoSplit: true`, `aria: "auto"`) scrubbed word-by-word via `ScrollTrigger` (`duration: 0.14`, `stagger: 0.1`, `scrub: 0.2`, `start: "top 78%"`, `end: "bottom 36%"`, `refreshPriority: -1`, sorted/refreshed after `document.fonts.ready` and `load`) from light gray `#c6c4cc` to `#19171c` on scroll-down and smoothly reversed last-to-first back to `#c6c4cc` on scroll-up.
- **Desktop mega menu:** Opens smoothly from both the top hero header and the floating sticky pill navbar over a translucent backdrop scrim (`.mast-backdrop`), expanding into a rounded-bottom sheet (`40px` radius). Cards enter with staggered `scale(1.12) → 1` spring settle (`50ms`–`275ms`), side-column items cascade in (`200ms`–`460ms`), and fine-pointer card hover scales `.mega-tile-inner` inward (`0.96`), counter-scales `.tile-art` (`1.05`), and slides `.mega-tile-cta` (`+5px`). `Escape` or backdrop click closes the menu cleanly.
- **Workflow Story ([FeatureStory.astro](src/components/studio/FeatureStory.astro)):** Pinned via `ScrollTrigger` on wide screens (`end: "+=115%"`, `refreshPriority: -2`). Step changes (`Select` / `Arrange` / `Reflow`) use GSAP `Flip` (`480ms`, `lazyInOut`, `24ms` stagger) instead of layout-thrashing CSS `top`/`left`/`width` transitions, with `220ms` copy crossfades.
- **Reduced motion:** Under `prefers-reduced-motion: reduce`, pinned scroll timelines do not mount, `SplitText` reveals skip cleanly (keeping `.intro h2` solid `#19171c`), the plugin logo marquee becomes a static centered strip (duplicate hidden), the curtain menu uses a `160ms` opacity fade without lateral sweep, navbar state changes switch with zero movement, and FLIP demo transitions collapse to instant state swaps with gentle opacity fades.

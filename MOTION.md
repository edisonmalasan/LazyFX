# Studio motion specification

This specification follows the working review route at `/studio/`. The original storefront remains at `/`.

## Editor camera

At 850 CSS pixels wide and 600 pixels high or greater, a 365 vh story pins the workspace for one viewport. Scroll progress is the distance through the pin divided by its available travel, clamped to 0–1. Each phase uses smoothstep, `t²(3 − 2t)`.

| Progress | Visible result |
| --- | --- |
| 0–10% | Hold the workspace at reading scale. Visitors can browse, simulate a purchase, and open a live plugin demo. |
| 10–33% | Increase editor scale from 1 to 2.55 around the composition. |
| 29–35% | Introduce a viewport-clipped SVG that references the same six images. Each layer starts at its measured screen position, including the visitor's preview magnification. |
| 34–52% | Fade the chrome and expand the composition into a single horizontal strip. Frame each study at the smaller of 28% viewport width and 57% viewport height. |
| 51–73% | Pan by two and a half tile intervals. Gutters occupy 9% of viewport width. |
| 74–94% | Move each tile into its final print position, computed from the live composition and the print's screen matrix. |
| 94–98% | Hand the image to the print. Reveal the caption and enable Edit composition. |

Natural scrolling controls direction and speed. The handoff has no timer, wheel interception or scroll snap. Small screens and reduced-motion views show the editor and print in reading order. Returning to the workspace preserves its state.

## Navigation and product presentation

- The desktop menu shell opens over 450 ms. Its radius and shadow transition over 500 ms with cubic-bezier(.25,.46,.45,.94). Cards translate into place over 800 ms with a spring-like cubic-bezier(.22,1.48,.24,1). Their entry delays are 125, 200, 275 and 350 ms. Escape dismisses the menu and restores trigger focus.
- The hero emphasizes two words with a single seven-second typographic cycle. The second line trails by 120 ms. Text is readable throughout.
- The source reel rotates each form on a six-second alternating phase. Pause motion holds the reel, and reduced-motion users start with it paused.
- On phones, the study wordmarks move one group width in 22 seconds at constant speed. Hover pauses the strip. Keyboard focus restores its first group and allows native scrolling. Reduced motion shows one manually scrollable group.
- The workflow presentation uses a 215 vh track on wide screens. Each third of its pinned travel selects one arrangement. The same controls work by click, tap or keyboard. The compact layout keeps these controls in document flow.
- The purchase confirmation changes the artwork background and scales in an ownership check over 420 ms. Launch and exit move the same composition between its catalog and demo bounds over 420 ms. Reduced motion skips both effects. Playback advances from animation-frame timestamps and pauses on exit or when the manager leaves the viewport.

See the [scene controller](src/scripts/studio.ts), [presentation styles](src/styles/presentation.css) and [workspace styles](src/styles/studio.css).

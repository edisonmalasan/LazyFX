# LazyFX Studio storefront proposal

Open `/studio/` after starting the Astro app. The approved storefront is at `/`. The branch begins at `8ca7932`. Both routes build from the same checkout. The review route opts out of indexing.

This document records the first iteration and the identity usage guide. The current [visual specification](design/studio/DESIGN.md) and [motion score](design/MOTION.md) describe the revised opening, workspace and gallery.

## Visual direction

The supplied visual specification governs this iteration. The opening uses a white canvas. Soft gray frames the artwork and a pale-violet pill introduces the demo. Ink carries the typography and navigation. Violet marks the primary invitation to try the plugin. Lilac, blue and yellow belong to the form studies. The six original geometric and typographic studies are the same assets in the strip, layer thumbnails, viewer and gallery. This lets a visitor recognize the layer they just edited.

Inter Tight provides the display lettering. Inter handles controls and reading text. Both fonts are bundled with their licenses. Headings use slightly more open tracking and smaller sizes on phones so the hero retains its two-line composition. The editor uses compact controls, square internal seams and dark panel chrome. The contrast in density gives the workspace a distinct editing context.

## Motion score

| Reference sequence | LazyFX interpretation |
| --- | --- |
| 0–3 s. A centered headline holds while the navigation and action stay readable. | A quiet headline and one violet invitation introduce the product. The form strip begins below the copy. |
| 3–6 s. Close-ups show individual product moments, then yield to a short introduction. | Six independently phased form studies preview the actual source layers. A pause control sits beneath them. |
| 6–11 s. An editor enters, holds, then its contents grow to occupy the frame. | A pinned live workspace scales around the composition. Visitors can instead enter the editor directly from either demo link. |
| 11–17 s. The focus travels across individual designs and opens into a horizontal strip. | The composition reappears as a print, using the live SVG artwork. The source layers sit in a separate browseable gallery with previous and next controls. |
| 17–23 s. The same work appears in a new context before the next editorial section. | The print, product details and release-news preview connect the study to the plugin. |

Scroll distance controls the transition. The seconds above describe the recording. Visitors control the pace on the site. Small viewports and reduced-motion mode present the editor at reading size. Playback and scrubbing are explicit actions. Reel motion starts paused in reduced-motion mode.

## Workspace

Drag a panel heading over another dock to move it. Drop it over the viewer to float it. Drop above or below a panel to change the order within a vertical dock. The position menu also places a panel at the left, right, bottom or in a floating window. Drag the lower corner to size it, or focus the corner and use arrow keys. **Reset panels** restores the opening arrangement while preserving the composition.

Choose Scattered, Grid or Reflow. Change columns and spacing in either organized arrangement. Select a layer in the list, viewer or timeline. Play or scrub the four-second study to see the underlying animation survive a layout change. The website simulates a composing workflow in the browser. Host compatibility and signed installation still require separate release verification.

## Identity

The recommended mark forms a forward-leaning L from two offset layer shapes. The gap carries the idea of successive frames, and the foot gives the mark a recognizable silhouette at 16 px. This is a host-independent identity that can move from the storefront into other plugin interfaces.

| Application | Asset and usage |
| --- | --- |
| Storefront header, cards and release material | Use the outlined `wordmark-ink.svg` lockup on light surfaces. Use `wordmark-white.svg` on ink. Prefer at least 80 px width. |
| Plugin tabs, favicon and narrow controls | Use `mark-ink.svg` or `mark-white.svg` alone at 16, 24 or 32 px. Preserve its square viewBox. |
| Clear space | Leave at least one quarter of the symbol height on each side. Keep the two shapes and the wordmark at their supplied spacing. |
| Color and motion | Use a single ink, white or high-contrast foreground. The mark stays steady in the header and panel while the artwork moves. |

[Logo assets and font licenses](../apps/storefront/public/studio/)

## Review boundaries

The proposal keeps the baseline release, documentation, support and local-only signup information. The dark workspace uses original LazyFX chrome and six live studies. The horizontal strip features source layers in place of third-party endorsements. Premiere Pro and DaVinci Resolve remain future brand contexts. The demo presents After Effects as the current product focus.

## Verification

The production build generated both static pages. Astro checked 19 files with 0 errors, 0 warnings and 0 hints. Browser checks exercised the built site in Chromium, Firefox and WebKit at 1440, 768, 501, 500, 390 and 320 CSS pixels. The checks covered layer selection, arrangement changes, playback, playhead scrubbing, dock placement, pointer dragging, keyboard resizing, gallery navigation, dialog dismissal, email preview and reduced motion.

An additional Chromium run exercised pointer undocking, floating-panel resizing, same-dock reordering and layout reset. Chromium touch emulation covered dragging, menu activation and pausing the reel. Physical touch hardware and an installed host plugin remain unverified.

The desktop comparison recording pairs a full 23-second scroll through the built page with the supplied reference. The first comparison exposed a missing composition zoom in optimized CSS. The revised build drives the zoom from the pinned section's measured scroll distance. A second recording showed the viewer expanding to the artwork before the print reveal.


## Cinematic revision

Desktop playback now moves the actual composition into the print during the pinned scene. The browser measures the composition’s screen transform and maps those coordinates to the print. The chrome fades, the studies settle into place, and the caption appears. Scrolling back reverses that sequence. Edit composition returns to the first pose with the current grid intact. Phone layouts and reduced-motion preferences use an inline workspace followed by the live print.

The editor adds previous and next frame controls and independent preview magnification. Preview zoom affects the viewer while the print retains the full composition. The source set includes a custom numeral and a folded study alongside curved wire forms. The offset-frame logo remains the proposed identity.

The current live reference and supplied recording show different homepage versions. The live opening informed the light surface, display sizing and action treatment. The earlier recording informed the workspace transition. Desktop screenshot pairs use 1168 × 730 at 0%, 12%, 36% and 68% of each page’s scrollable distance. The mobile opening uses 390 × 844. Identical progress percentages can show different subjects because the two pages have different content and lengths.

# Reference comparison

The review compared the studio build with the live homepage at equivalent scroll percentages, and with the supplied recording at corresponding editorial moments. The live page now opens with an AI announcement. The recording follows an earlier editor-to-gallery sequence. These are different comparison targets.

## Responsive measurements

| Live viewport | Computed hero font size / line height | Tracking | Hero top |
| --- | --- | --- | --- |
| 1856 × 924 | 140 / 126 px | −4.5 px | 288 px |
| 1168 × 730, earlier desktop capture | 80 / 72 px | −2.4 px | 255 px |
| 1024 × 768 | 64 / 53.76 px | −2.4 px | 228 px |
| 768 × 1024 | 64 / 53.76 px | −2.4 px | 228 px |
| 390 × 844 | 64 / 53.76 px | −2.4 px | 228 px |

The browser reported an 800-weight display face. Expanded desktop navigation appeared at 1856 px. The compact header appeared at all three tested widths at or below 1024 px. These samples establish rendered states, rather than the exact breakpoint between them.

## Homepage and interaction findings

The inspected desktop document measured 20,219 px tall. Its sequence moves from an announcement and hero into a media-led product introduction, feature presentations, detail cards, customer quotations, team workflows, collaboration, templates, customer work and a footer with a newsletter form. Media inventories changed across sections. The network resource list included Lottie and a fluid Lottie player. Their presence establishes that the page loads those modules. It does not identify which library drives every transition.

Pointer hover opened the desktop product menu. Browser animation inspection showed 500 ms transitions on its shell radius and shadow. Individual elements used 800 ms transforms with sampled overshoot. Observed entry delays included 125, 200, 275 and 350 ms. Supporting text exposed a separate 900 ms opacity transition with a 325 ms delay. A simple uniform fade would lose the ordering visible in intermediate frames.

## Differences and evidence

The revised page uses a desktop mega menu with two illustrated cards, two stacked actions and a resource column. Its header, two-line hero, pill and study wordmarks use the desktop alignment measured above. The full-width composition gallery and pinned workflow demonstration use original assets. The licensed display substitute, different copy, single-product scope and absence of customer endorsements affect line widths, section count and total page travel. The live-site recording compares whole-page scroll progress. The supplied-video comparison is more useful for judging the editor handoff because it shows the earlier sequence.

Review files are stored locally in the LazyFX review-fidelity directory outside Git. The matched viewport sheet, both paired recordings and the workspace gesture recording are separate artifacts. The source video gives elapsed screen time, not the original wheel deltas or scroll trigger coordinates. Exact historical trigger thresholds, complete frame timings for every interaction, and per-library ownership of all effects remain unverified.

Open `%LOCALAPPDATA%/LazyFX/review-fidelity` for the review files.

| Artifact | What to inspect |
| --- | --- |
| `matched-states.jpg` | Desktop opening and product menu at 1856 × 924, then phone opening at 390 × 844. Both columns are scaled equally within each row. |
| `live-site-comparison.mp4` | The live page and review route follow the same normalized scroll schedule at 1168 × 730. Durations compare page rhythm; section boundaries differ. |
| `reference-left-lazyfx-right.mp4` | The supplied 23-second film runs alongside a scripted scroll through the review route. Compare the editor enlargement, separation of layers and lateral movement. |
| `handoff-frames.jpg` | Paired intermediate frames for inspecting the camera and layer spacing. |
| `workspace-interactions.mp4` | Independent recording of the editable browser workspace. |
| `live-inspection.json` | Rendered section positions, responsive measurements and sampled animation observations. |
| `frame-motion.csv` | Adjacent-frame luminance change, active-pixel coverage and median flow in each film, measured at 192 × 120. These measurements include both artwork motion and camera travel. |

# LazyFX Studio visual specification

This specification covers the approved LazyFX storefront at `/` (`/studio/` redirects to `/`). The previous Neo-Brutalism storefront remains recoverable from commit `8ca7932`.

| Component | Implemented behavior |
| --- | --- |
| Masthead | Ink wordmark at left across a spacious `--nav-measure` (`1180px` desktop, `1320px` wide). Desktop links stay pure ink on hover (no underline, sibling dimming) and Product opens an illustrated desktop mega menu with staggered card entry and inward card hover feedback. Alongside `Release status` and `Open manager`, a round sound-effects mute toggle (`#sfx-mute`, `48px` desktop / `44px` mobile, `aria-pressed` true when muted, speaker waves on vs. `×` off) remains visible and keyboard-reachable across the full bar, compact floating actions, expanded sticky pill navbar, and mobile header. Scrolling down collapses to floating actions and a 3-bar circular menu button; scrolling up or clicking the circular button expands a floating sticky white pill navbar. |
| Opening | White canvas, centered two-line Inter Tight headline with a once-per-load spring entrance (CSS, also without JavaScript) whose squeeze bursts into a kinetic type intro (OFL display faces, plugin emblems, LazyFX characters and vector marks) that resolves into the resting headline by 2.8 s; static under reduced motion, spring only without JavaScript or when assets miss the 1.5 s deadline; see MOTION.md, compact product announcement, lilac primary action and a full-width decorative marquee of six original plugin identity wordmarks (non-interactive text, static under reduced motion). |
| Identity | Use the offset-frame L in small plugin contexts. Use the ink wordmark on light surfaces and white on dark surfaces. Minimum standalone mark size is 16 px. |
| Product Manager | A light desktop shell with Discover, Library (`02` ready tools) and Settings, a lavender featured-tool poster and a signed-in Studio profile. Clicking `Explore tool ↗` or any tool card launches the live interactive demo directly (no simulated purchase modal). Composition guides are saved in this browser. |
| Plugin demo | A live SVG composition sits beside a dedicated plugin panel and stacks above it on phones. Select or swap artwork directly, or use the layer selector and move button. Exit Demo restores the originating view and focus. |
| Galleries (print retired) | The earlier interactive print section was retired in the approved `/` layout. `PluginEcosystemGallery` showcases six original plugin identities in a pinned desktop horizontal pan (keeping focused card actions visible across pin, pan, and scroll, and moving keyboard focus to the selected Product Manager card on activation) or a non-pinned scroll-snap rail on narrow/reduced-motion viewports. The `Composition studies` section exposes each original form study asset separately, with horizontal browsing and named `Previous study` / `Next study` controls. |
| Footer | Release information, support and an explicitly local signup preview. |

See [motion specification](../../MOTION.md), [comparison findings](REFERENCE-COMPARISON.md), and the [full usage guide](../STUDIO-ITERATION.md).


## Review-route dimensions

| View | Header and hero |
| --- | --- |
| Wide desktop, 1550 px and above | 1320 px content measure. The header is 129 px high. The announcement begins 212 px from the top. Display type is 140 px at 800 weight, 126 px line height and -4.5 px tracking. The primary pill is 245 by 60 px. |
| Desktop, 1051–1549 px | 860 px measure. The announcement begins at 190 px. Display type is 80 px with 72 px line height. Full navigation gives way to floating controls after 150 px of scroll. |
| Tablet and phone, through 1050 px | 100 px opening header and compact menu. Display type is 64 px with 53.76 px line height. The text measure contracts to 320 px and to 285 px on small phones. |

Use white for the opening canvas, near-black for type and navigation, pale violet for the hero action, and soft gray for gallery trays. The study wordmarks refer to original layer assets. They link directly to the relevant work. The closing section sets a centered product invitation above resource links, followed by the black newsletter footer.

The baseline preceding this pass is commit `c3eaadd`. The original root storefront remains recoverable at `8ca7932`.

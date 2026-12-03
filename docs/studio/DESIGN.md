# LazyFX Studio visual specification

This specification covers the review route at `/studio/` on branch `design/motion-studio-review`. The approved storefront at `/` retains its own specification in the repository root.

| Component | Implemented behavior |
| --- | --- |
| Masthead | Ink wordmark at left. Desktop links lead to the plugin, studies and support. Product opens an illustrated desktop mega menu. The compact action and circular menu stay within reach during scrolling. |
| Opening | White canvas, centered two-line Inter Tight headline, compact product announcement, lilac primary action and six original source-layer previews. |
| Identity | Use the offset-frame L in small plugin contexts. Use the ink wordmark on light surfaces and white on dark surfaces. Minimum standalone mark size is 16 px. |
| Product Manager | A light desktop shell with Discover, Library and Settings, a lavender featured-tool poster and a signed-in Studio profile. The native product dialog handles simulated purchases. Ownership and composition guides are saved in this browser. |
| Plugin demo | A live SVG composition sits beside a dedicated plugin panel and stacks above it on phones. Select or swap artwork directly, or use the layer selector and move button. Exit Demo restores the originating view and focus. |
| Print and gallery | The print renders the visitor’s arrangement. The source gallery exposes each original asset separately, with horizontal browsing and named controls. |
| Footer | Release information, support and an explicitly local signup preview. |

See [motion specifications](MOTION.md), [comparison findings](REFERENCE-COMPARISON.md), and the [full usage guide](../STUDIO-ITERATION.md).


## Review-route dimensions

| View | Header and hero |
| --- | --- |
| Wide desktop, 1550 px and above | 1320 px content measure. The header is 129 px high. The announcement begins 212 px from the top. Display type is 140 px at 800 weight, 126 px line height and -4.5 px tracking. The primary pill is 245 by 60 px. |
| Desktop, 1051–1549 px | 860 px measure. The announcement begins at 190 px. Display type is 80 px with 72 px line height. Full navigation gives way to floating controls after 150 px of scroll. |
| Tablet and phone, through 1050 px | 100 px opening header and compact menu. Display type is 64 px with 53.76 px line height. The text measure contracts to 320 px and to 285 px on small phones. |

Use white for the opening canvas, near-black for type and navigation, pale violet for the hero action, and soft gray for gallery trays. The study wordmarks refer to original layer assets. They link directly to the relevant work. The closing section sets a centered product invitation above resource links, followed by the black newsletter footer.

The baseline preceding this pass is commit `c3eaadd`. The original root storefront remains recoverable at `8ca7932`.

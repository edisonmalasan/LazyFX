# LazyFX storefront design system

Use this file when designing, revising, implementing, or reviewing the LazyFX storefront. [Shared foundations](#shared-foundations) define the design rules. [Storefront recipes](#storefront-recipes) record how the Astro site implements them. [Design review](#design-review) covers changes to either.

## Creative reference

Superdesign’s Neo-Brutalism Style is the primary creative reference. Preserve its editorial scale, paper and ink contrast, Acid accent, hard-edged controls, asymmetric composition, and physical feedback. Rebuild those ideas with original LazyFX copy, artwork, icons, and demos. [Superdesign Neo-Brutalism Style](https://superdesign.dev/library/neo-brutalism-style)

The library’s written prompt and its rendered example make different choices. The written column describes the published prompt. The preview column describes the supplied example, using its page source and earlier viewport measurements where noted. These observations explain the direction. The LazyFX rules and implemented values follow below.

| Detail | Written reference | Rendered reference |
| --- | --- | --- |
| Color and texture | Paper `#F8F4E8`, ink `#09090B`, and Acid `#D2E823`. A page grain overlay at 3% opacity. | White page and zinc-black type, a dark marquee, and an Acid headline underline. |
| Type and composition | Dela Gothic One display, Space Grotesk body at 400–700. A 7:5 hero split with an `8rem` headline and `0.85` line height. | The previous 1440px measurement found a 128px headline, 128px line height, and −6.4px tracking. Tablet and phone previews stacked the hero. The preview source specifies a 7:5 split at its large breakpoint. |
| Edges and elevation | 2px ink borders and zero-blur shadows, with a 4px sample offset. The nav uses a 12px radius and 24px backdrop blur. The hero image frame uses a 32px radius. | The nav uses a 2px border, 12px corners, and backdrop blur. Hero art uses gradient imagery with a dashed backing and an overlapping callout. |
| Sections | Asymmetric bento, arrow-operated horizontal rail with 320px cards and square art, inverted footer with monospace labels. | The product cards declare a 320px minimum at the medium breakpoint and a 280px minimum below it. The measured desktop cards were 320px wide. |
| Motion | A 20s linear marquee, a 300ms repeated hover jitter at ±2px, and floating accent cards at roughly ±10px. Press feedback compresses hard shadows. A 32px difference-blend pointer circle follows at `0.2` and scales to `2.5` over controls. | Preview CSS declares a 20s linear marquee and a 4s repeating float with `ease-in-out`. The cursor and button states were not measured independently for this record. |

## Shared foundations

### Visual hierarchy

- Use large, tightly set display type for the main statement. Keep explanatory copy in sentence case and give it room to breathe. Lead each section with a clear heading or action, then use alignment and spacing to group supporting material.
- Use paper and ink for most surfaces. Spend Acid on the primary emphasis in each region, such as a key action, selection, or headline mark. A contrasting dark region can frame an interactive study or give long pages a clear break.
- Use visible outlines and solid offset shadows to make controls feel pressable. Keep illustrations geometric and related to the subject. Reuse the storefront’s original layer motifs where they explain a workflow. Keep texture quiet. The storefront uses a fixed, non-interactive grain overlay at 3% opacity and small dot grids behind the layer studies. [Texture and tile styles](src/styles/global.css)
- Give actions visible labels or accessible names and expose state with text, semantics, or a recognizable shape change as well as color. Preserve reading order, keyboard access, and a clear focus indicator across layouts.

### Palette

Use the existing tokens for their semantic roles. The hex values are the storefront defaults. Decorative motif colors stay with their components. [Palette declarations](src/styles/tokens.css)

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#F8F4E8` | Page canvas and text on ink |
| `--white` | `#FFFDF5` | Raised paper surfaces, cards, secondary controls |
| `--ink` | `#09090B` | Primary text, outlines, shadows, dark sections |
| `--acid` | `#D2E823` | Accent, selected control, dark-surface focus ring |
| `--muted` | `#4D4B43` | Supporting text on light surfaces |
| `--chalk` | `#C9C7BC` | Supporting text and control boundaries on dark surfaces |
| `--board` | `#18181C` | Recessed artwork or demo stage |
| `--rule` | `#61615F` | Subordinate rules and frame detail |

Pair Ink with Paper, White, or Acid. Use Chalk for small text on Ink or Board and Muted on light paper. Check actual foreground/background combinations where artwork, opacity, or overlays change the result. Use Acid on light paper as a fill or detail with Ink for the readable content. [WCAG 2.2 use of color](https://www.w3.org/TR/WCAG22/#use-of-color), [contrast minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum), [non-text contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast)

### Typography

Use `--display` for the wordmark and editorial headings, `--body` for reading and controls, and `--mono` for short labels, coordinates, and metadata. The storefront bundles Dela Gothic One at 400 and Space Grotesk at 400–700 with `font-display: swap`. Fallbacks are Arial Black for display, Arial for body, and system monospace with Consolas for metadata. [Font tokens](src/styles/tokens.css), [local fonts and notices](public/fonts/)

| Role | Storefront default |
| --- | --- |
| Body | `1rem / 1.55` Space Grotesk, 400. Use 700 for action labels. Hero copy ranges from `1–1.18rem` and is capped at `40ch`. Section intros use `1.1rem / 1.52` and up to `34ch`. |
| Hero display | `clamp(2.3rem, 0.75rem + 5.45vw, 6.35rem) / 0.99`, uppercase, `-0.04em` tracking on wide layouts. See responsive overrides below. |
| Section display | `clamp(2.1rem, 1.35rem + 3.9vw, 4.25rem) / 1.04`, uppercase, `-0.035em`. |
| Card headings | Feature display `1.2–1.9rem / 1.15`, uppercase. Toolbox display `1.1–1.5rem / 1.2`, mixed case. Demo headings use the body family at `1.12–1.5rem / 1.2`. |
| Secondary section headings | Footer display `1.48–2.6rem / 1.15`. Dialog display `1.15–2rem` with wrapping enabled. |
| Supporting labels | Monospace, typically `0.6–0.73rem`, with uppercase or extra tracking where it aids scanning. Keep instructions in the body family. |

### Spacing and geometry

- Align major sections to `.shell`. Its width is `min(100% - var(--gutter) * 2, 1320px)` and its gutter is `clamp(1rem, 4.1vw, 4rem)`. Use `--section-gap` (`clamp(3.5rem, 7vw, 7rem)`) for large section intervals. Common internal gaps are 8–12px for controls and 16–24px for groups. Reuse nearby component values when composing a new section.
- Use `--line` (2px solid Ink) for primary boundaries and `--radius` (8px) for buttons and panels. Use 12px on the hero frame and dialogs. Use 1px rules for subordinate dividers. Circle geometry is reserved for circular artwork and indicators.
- Use `--hard-sm` (3px × 3px) for controls and the header, `--hard` (6px × 6px) for panels and hero actions, and `--hard-lg` (8px × 8px) for the hero frame and dialogs. All three are Ink with zero blur. Allow space for shadows and focus rings at clipping edges. [Geometry tokens](src/styles/tokens.css), [global recipes](src/styles/global.css)

### Interaction and motion

- Animate to show a press, a change in spatial arrangement, or a discrete entrance. Keep repeated keyboard actions immediate. Prefer CSS transitions for states that can change again during motion, select the properties explicitly, and reserve keyframes for deliberate decorative effects. Keep static content readable before JavaScript runs. [Frontend skills guidance](docs/FRONTEND-SKILLS.md)
- Use `--press-time` (`140ms`) for button feedback and `--layout-time` (`280ms`) for the demo. `--ease-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. Use it for displacement and entrances. Color changes use CSS `ease`, and continuous ticker movement is linear.
- Provide the same action on touch and keyboard. Use fine-pointer hover queries for decorative movement. Respect `prefers-reduced-motion` by removing nonessential movement and preserve state changes and feedback. Give prolonged automatic motion a visible pause control. [WCAG 2.2 keyboard](https://www.w3.org/TR/WCAG22/#keyboard), [pause, stop, hide](https://www.w3.org/TR/WCAG22/#pause-stop-hide)

## Storefront recipes

The initial storefront leads with the LazyGrid concept and follows with the workflow demo, toolbox, and updates. Keep the status of the product and signup explicit. Product compatibility and install claims come from the verified release record. The page structure, accessible labels, and concept content are maintained in Astro and typed data. [Page composition](src/pages/index.astro), [base layout](src/layouts/BaseLayout.astro), [storefront data](src/data/storefront.ts)

| Component | Layout, appearance, and states |
| --- | --- |
| [Header and navigation](src/components/SiteHeader.astro) | Sticky paper masthead, opaque White nav, 65px minimum height, 2px border, 8px radius, and 3px shadow. Brand, links, and updates action occupy three columns on wide screens. Nav and footer text links underline on hover. Preserve the original [brand mark](src/components/BrandMark.astro) and [favicon](public/favicon.svg). |
| [Announcement ticker](src/components/AnnouncementTicker.astro) | 38px minimum-height Acid strip with Ink text. Repeated visual copy is hidden from assistive technology, with a separate static announcement. `initTicker` reveals a 44px-wide play/pause button and updates its icon and accessible name. Once initialized, the strip loops in 20s and pauses in place. Reduced motion keeps the strip static and hides the toggle. |
| [Hero](src/components/HeroSection.astro) | `1.17:1` editorial split with a `clamp(22px, 4.25vw, 72px)` gap. The three headline spans carry the headline with an irregular Acid underline on the final line. Use a −4° bordered sticker, two wrap-capable actions with a 53px minimum height, and a 4 × 3 original layer study. Its dark 12px frame, dotted Board, dashed backing, and selection handles depict the workflow. The overlapping callout labels LazyGrid and its development status. Fine-pointer hover with motion enabled plays the ±2px headline jitter once for `300ms` using `steps(1, end)`, or lifts the callout by up to `8px` once over `1.15s` with `--ease-out`. |
| [Buttons and panels](src/styles/global.css) | Secondary buttons use White/Ink and primary buttons Ink/Acid. Both have 2px borders, 8px corners, and a 44px minimum height. Icon buttons are 44px wide and need a name. On fine-pointer hover, secondary controls turn Acid with Ink text, while primary, callout, and signup controls turn White with Ink text. With motion enabled, hover moves the button `2px` on both axes and reduces the shadow to `1px`. Active moves it `3px` on both axes, or `4px` on fine pointers, and removes the shadow. Native disabled buttons are dimmed. Use `.panel` for contained content, with a 6px hard shadow. |
| [Workflow bento](src/components/WorkflowSection.astro) | The Ink demo spans two rows in a `1.65:1` grid with a 20px gap. Pair it with static reflow and motion panels, using dotted paper and Acid. Three real buttons switch among `loose`, `grid`, and `reflow` through `initWorkflowDemo`. The chosen button uses Acid and `aria-pressed`. Unselected buttons use Paper on Ink with Chalk borders and turn Paper on fine-pointer hover. A polite `output` describes the layout. The stage artwork is decorative. In browsers supporting container units, transforms animate for `280ms` only when the initiating click has positive `event.detail` and full motion is enabled. Keyboard activation and the percentage-position fallback switch immediately. |
| [Toolbox rail](src/components/ToolboxSection.astro) | Use the product, demo, and release-information cards in that order. White panels use original `1.45:1` artwork, a 17px gap, and 9px of end clearance for shadows. The rail snaps horizontally, hides its scrollbar, and supports native touch scrolling. `initToolRail` steps by one card via the named arrow buttons and Left/Right on the focused rail. Pointer-triggered button movement is browser-native smooth scrolling when motion is allowed. Keyboard activation and focus correction scroll instantly. Endpoint controls remain in the tab order with `aria-disabled`, reduced opacity, and activation suppressed. Focused card actions are brought into view without moving focus. |
| [Footer and signup](src/components/SiteFooter.astro) | Full-width Ink with Paper text, Chalk descriptions, and Acid monospace group labels. Pair updates with Tools, Resources, and Help. The wrap-capable signup has a transparent 48px email field with a 2px Chalk border, an accessible label, a preview note, and an Acid action. Controls start disabled and `initSignupPreview` enables them after binding the submit handler. The browser checks required email syntax. A valid submit is intercepted, the form resets, and a `role="status"` message announces completion. The concept has no request, persistence, or enrollment. |
| [Information dialogs](src/components/InfoDialogs.astro) | `initDialogs` opens a labelled native `dialog` via `showModal()`. Center a Paper panel at `min(100% - 36px, 520px)` with 12px corners, an 8px shadow, and a 70% Ink backdrop. Use the named close button and native Escape dismissal. The browser handles modal focus and restoration. With full motion and `@starting-style` support, entry uses `200ms` `--ease-out` from `opacity: 0` and `scale(0.96)`, including keyboard-triggered opens. |
| [Cursor ring](src/components/CursorRing.astro) | A decorative 32px white circle uses difference blending and `pointer-events: none`. `initCursorRing` follows mouse input under the fine-pointer, hover, and full-motion media query. It interpolates position and scale with `0.2` and uses `2.5×` scale on links and buttons. It preserves the native cursor and hides over dialogs, on keyboard input, on pointer exit, on window blur, and when the query changes. |

The script owns state changes in the recipes above. Focus uses a 3px Ink outline with a 4px offset, or Acid in the footer and demo. The ticker uses an inset Acid outline. A skip link jumps to the focusable main region. [Interaction handlers](src/scripts/storefront.ts), [focus styles](src/styles/global.css), [skip link markup](src/layouts/BaseLayout.astro)

### Responsive layout

Use breakpoints where content stops fitting. Keep labels, actions, and reading order usable at each width. The rules below are inclusive CSS viewport widths and can overlap. Validate wrapping, focus and zoom at the boundary and just above it.

| Width | Implemented behavior |
| --- | --- |
| Above 1080px | Three full toolbox cards fit the rail. The wide hero stays split. |
| At most 1080px | Two full toolbox cards fit until the 700px breakpoint. The third is reached through the rail controls or native scrolling. |
| At most 970px | The header tightens and the footer main grid becomes a single column. The hero stays split through the tablet range with headline `clamp(2.2rem, 0.42rem + 6.05vw, 4.7rem)`. From 701px through 970px, the workflow intro heading uses `clamp(2.1rem, 0.85rem + 3.6vw, 3rem)` and the intro copy is capped at `27ch`. |
| At most 700px | Header links move to a second row and page scroll padding rises from 114px to 137px. The hero stacks copy before art and uses `clamp(2.15rem, 0.85rem + 7.7vw, 4.5rem)` for its headline. The bento stacks at 16px gap. Section intros stack, with the toolbox intro wrapping its controls. The rail shows one full card. |
| At most 395px | The wordmark, header links, and updates CTA use smaller type and tighter spacing. Hero actions and figure metadata also tighten. Footer links shrink and the tagline wraps to its own row. Check that the masthead fits at 320px. |

### Adaptations and open checks

| Reference departure | Storefront treatment and design rationale |
| --- | --- |
| White preview canvas and dark marquee | The storefront uses the written reference’s warmer Paper field and moves Acid to the announcement strip to mark it as a distinct utility region. Keep Ink text and a static reduced-motion state. |
| Translucent, blurred nav and oversized hero | The opaque header keeps the sticky controls readable across sections. A fluid headline, tighter corners, and longer split layout keep the layer study beside its explanation at tablet widths. The final-line underline and original tile art make the composition specific to LazyGrid. |
| Hover-reactive category tiles and fixed-width product cards | The bento puts interaction in the labelled demo controls. Static explanatory panels keep their edge and shadow. Fluid rail cards give the current three-item set full artwork and readable actions. Explicit development and compatibility copy describes the product’s availability. |
| Repeating novelty motion | The headline and callout move once per hover. Motion stays decorative. The ticker retains its rhythm with a pause control, and the optional ring preserves the native cursor. The local-only form communicates the scope of the signup concept. |

The implementation values come from CSS, Astro markup, and TypeScript. Current computed styles, physical touch behavior, zoom, assistive-technology output, and browser-specific focus restoration still need runtime verification for a visual change.

The two-row masthead visually places its CTA before the second-row links, while DOM order puts the links first. Dialog entrance motion currently applies to keyboard opens. Verify the mobile tab sequence and consider an input-specific dialog entrance if keyboard testing shows friction. Any adjustment goes through the same design review as a new component.

## Accessibility standard

Target WCAG 2.2 AA. Code inspection identifies the current patterns and their intent. Claim conformance only after testing the applicable criteria over the complete experience. [WCAG 2.2 conformance requirements](https://www.w3.org/TR/WCAG22/#conformance-reqs)

| Review area | What to verify |
| --- | --- |
| Readability | Use at least 4.5:1 for ordinary text and 3:1 for large text under the WCAG definition. Required control boundaries and graphics need 3:1 against adjacent colors, subject to the criterion’s exceptions. Check affordances in each state and avoid color-only meaning. [1.4.3 Contrast (Minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum), [1.4.11 Non-text Contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast), [1.4.1 Use of Color](https://www.w3.org/TR/WCAG22/#use-of-color) |
| Reflow and text | Test 200% text sizing, the required text-spacing overrides, and reflow at a 320 CSS px equivalent width. Review the rail against reflow too. Keep its content and actions reachable and prevent page-level horizontal overflow. [1.4.4 Resize Text](https://www.w3.org/TR/WCAG22/#resize-text), [1.4.10 Reflow](https://www.w3.org/TR/WCAG22/#reflow), [1.4.12 Text Spacing](https://www.w3.org/TR/WCAG22/#text-spacing) |
| Navigation and focus | Tab through the skip link, masthead, demo, rail, footer, and dialogs. Check meaningful order, visible focus, dialog dismissal and return, and that sticky UI and scroll clipping leave focused controls visible. Verify named icon actions and native roles. [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard), [2.4.1 Bypass Blocks](https://www.w3.org/TR/WCAG22/#bypass-blocks), [2.4.3 Focus Order](https://www.w3.org/TR/WCAG22/#focus-order), [2.4.7 Focus Visible](https://www.w3.org/TR/WCAG22/#focus-visible), [2.4.11 Focus Not Obscured (Minimum)](https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum), [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) |
| Pointer and motion | Aim for 44 × 44 CSS px controls. WCAG AA requires 24 × 24 CSS px or a permitted exception, such as sufficient spacing. Keep rail buttons available alongside swiping. Check the ticker pause and motion preference across layouts. [2.5.8 Target Size (Minimum)](https://www.w3.org/TR/WCAG22/#target-size-minimum), [2.5.7 Dragging Movements](https://www.w3.org/TR/WCAG22/#dragging-movements), [2.2.2 Pause, Stop, Hide](https://www.w3.org/TR/WCAG22/#pause-stop-hide) |
| Artwork and feedback | Hide purely decorative layers from assistive technology and give meaningful visuals a text equivalent. Check form instructions, native error feedback, demo state, and the signup status announcement. [1.1.1 Non-text Content](https://www.w3.org/TR/WCAG22/#non-text-content), [3.3.1 Error Identification](https://www.w3.org/TR/WCAG22/#error-identification), [3.3.2 Labels or Instructions](https://www.w3.org/TR/WCAG22/#labels-or-instructions), [4.1.3 Status Messages](https://www.w3.org/TR/WCAG22/#status-messages) |

## Reuse in future plugins

Use the shared palette roles, hierarchy, geometry, and feedback principles as candidates for a future plugin design brief. A host may require denser spacing, different fonts or sizes, smaller radii, a host theme palette, or stricter motion and focus behavior. Record each override in the plugin’s own design guidance with the shared rule, the host/platform reason, the replacement value, and how it was verified. The storefront’s layout, breakpoints, promotional motion, and components apply to the storefront. Plugin UI design requires its own review in the owning repository.

## Proposed component expansion

The homepage covers discovery and a workflow demo. The next design work should connect a product to its compatibility record, release notes, installation guide, and support. These are proposed recipes. See the [component priorities and desktop companion concept](docs/DESKTOP-CONCEPT.md) for sequencing and surface ownership.

| Component | Reusable recipe |
| --- | --- |
| Product detail and availability | Pair original workflow evidence with a concise facts panel and one action suited to the product’s release state. Use a text label for availability. Keep product version and release status distinct from compatibility. An in-development product leads to its demo or release status. |
| Compatibility matrix | Use a titled table for tested host, host version, OS, architecture, and result. Keep the source release and known limitations nearby. On narrow surfaces, let each record wrap or present it as a labelled group. Display **Unverified** for combinations with no evidence. Use **Unsupported** only when the release record says so. |
| Release summary and history | Show version, date when confirmed, changes, and known limits. Link each entry to the corresponding compatibility and installation guidance. Keep previous releases below the current one. If no release is published, explain the state and offer a useful next action. |
| Installation and troubleshooting steps | Use ordered steps when sequence matters. State prerequisites before the first step and put recovery guidance beside the step it addresses. Keep host names and paths selectable. Keep releases and signed downloads tied to the plugins lead’s record. |
| Status and recovery | Use a named status with supporting text and one next action. Keep a persistent message beside the affected item if it needs attention. Reserve brief announcements for completed actions. Distinguish empty, pending, offline, failed, and restricted states so the next action stays clear. |

## Design review

Consult this file at the start of each storefront design, revision, or implementation. Update it in the same PR when a shared rule or storefront recipe changes. If code and this file disagree, document the difference and resolve it through review before treating the new behavior as a default. Follow the frontend skills and repository PR workflow. [Frontend skills guidance](docs/FRONTEND-SKILLS.md), [GitHub workflow](docs/GITHUB-WORKFLOW.md)

- [ ] Identify the affected tokens, recipes, and states. Explain any departure from the creative reference or shared foundations and preserve the original LazyFX assets.
- [ ] Include before/after evidence for visual changes at 320px, tablet, and desktop widths and around any affected breakpoint. Verify text zoom, wrapping, and focus near sticky or clipped regions.
- [ ] Check default, hover, focus, active, selected, and disabled states where applicable. For forms, include invalid input and completion. Exercise keyboard, touch, and reduced motion.
- [ ] Check the relevant WCAG criteria above, including accessible names and announcements. Record the browsers, input modes, and viewport sizes used alongside any unverified behavior.
- [ ] Update this file and its source links alongside the change. Record design review and verification evidence against the latest PR head.

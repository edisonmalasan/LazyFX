# LazyFX business foundation

The user approved Part A on 2026-12-01 and selected **hardened** scope.

## Part A · Approved

### Outcome

LazyFX is an independent business that develops and sells its own Adobe After Effects and Premiere Pro plugins. It will build a portfolio of products and give customers one place to understand what each product does, check compatibility, and get help. The team will use market evidence to choose the first product.

### Audience and positioning

Start discovery with After Effects motion designers and Premiere Pro video editors who use Adobe tools regularly. Freelancers, independent creators, and small post-production teams are starting points for research. The first buyer segment and host application are open decisions.

The proposed brand promise is **practical plugins that take repetitive work out of editing and motion design**. Show the workflow before and after, state the versions and systems supported before purchase, and give buyers a clear way to install the product and get help. Use plain product names and demos based on actual workflows. Quantify time savings only when a repeatable comparison supports the claim.

### Repository ownership

> **Amendment, 2026-12-12 (user decisions relayed by the Chief of Staff):** `LazyFX` now also holds the backend (`apps/api/`). That backend serves customer accounts, purchases, licensing, device activation and downloads, and its HTTP contract is published for the storefront and the desktop Product Manager in `LazyFX-tools`. `LazyFX-api` has been folded into this repo. Accounts, one-device licensing with offline files, self-hosted Keygen CE, and server-side payment confirmation are now decided; see [DECISIONS](DECISIONS.md) for 2026-12-12. Pricing, the payment provider, hosting and the final API stack are still open. The text below is the original approved Part A.

`LazyFX` is the storefront repository and holds the shared foundation brief. `LazyFX-plugins` is the source and release repository for the full plugin portfolio.

| Owner | Responsibilities |
| --- | --- |
| `LazyFX` lead | Website, storefront, product pages, customer-facing compatibility and release information, and first-line support. Owns customer communication on install, purchase, and download issues. |
| `LazyFX-plugins` lead | Product research, feasibility, development, testing, packaging, distribution, and technical support escalations. Owns the tested compatibility record and release artifacts. Documents and versions each product independently within the shared repository. |
| Chief of Staff | Coordinates both leads, resolves ownership and sequencing issues, and brings product recommendations, blockers, and release decisions to the user in one thread. |
| User | Approves business direction, selection of the first product, and publication. |

### Release and compatibility

1. The plugins lead prepares the release record with the product name and version, exact Adobe host and version, operating system and architecture tested, evidence of passing checks, installation and update steps, download location, release notes, and known limitations. Test clean installation, the main workflow, and update or removal paths where applicable. List untested combinations as unverified.
2. The storefront lead checks the listing against the release record and verifies the customer journey in a test environment from product information through the intended purchase or access step, download, and installation help. Resolve discrepancies with the plugins lead before requesting approval.
3. The Chief of Staff brings the evidence and remaining risks to the user for publication approval. If a bad release reaches customers, the plugins lead identifies a known-good version or a safe workaround. The storefront lead coordinates the listing and customer notice with the Chief of Staff.

### Customer support

The storefront lead owns each customer conversation. Ask for the product version, Adobe host and version, OS and architecture, symptoms, and reproduction steps when relevant. Share only the diagnostic details the plugins lead needs. Keep customer media, license keys, payment details, and personal data out of repository records. The plugins lead returns a diagnosis, workaround, or fix status. The storefront lead follows up and updates installation or compatibility guidance when needed.

### How product discovery will work

The plugins lead will use the user's recommendations, existing plugin listings and demos, and community reports to identify recurring editing problems. For each candidate, record who has the problem, how often it occurs, what it costs in time or rework, and how people solve it today. Capture evidence of gaps in alternatives, signs people would pay, and the likely build, compatibility, and support effort. Cite sources, distinguish observations from assumptions, and record what would disprove the case. The Chief of Staff will present a shortlist and a recommendation for the user to approve.

### Foundation deliverables and open decisions

The foundation includes this shared brief and repo-specific `AGENTS.md`, `docs/STATE.md`, and `docs/DECISIONS.md` files. The brief lives with `LazyFX`. Each repo's local notes will point to it and cover that lead's work. The decision logs will record the approved portfolio direction, ownership, and scope alongside remaining questions.

The discovery phase will inform the first plugin, launch audience, host, and supported versions. Pricing, licensing, sales channels, payment providers, storefront design, and technical stacks belong to later decisions. Release readiness takes extra coordination across two repos, and every additional supported host or OS combination adds testing and support work.

### How done is judged

- **Given** either lead opens their repo notes, **when** they look up who owns a storefront, product, or support task, **then** they find the same assignment and a reference to this brief.
- **Given** a plugin release candidate in a tabletop check, **when** the storefront lead prepares the listing, **then** the tested compatibility, artifact version, and installation steps agree with the release record, and the user has a clear point to approve publication.
- **Given** a hypothetical install failure, **when** the storefront lead needs engineering help, **then** the plugins lead receives reproducible details and the storefront lead remains responsible for the customer reply.
- **Given** a discovery candidate, **when** the Chief of Staff considers recommending it, **then** the notes show who needs it, the evidence for demand, alternatives, delivery risk, and what still needs validation.

### Standards applied

- Use Given/When/Then for checks the leads can review. [Cucumber Gherkin reference](https://cucumber.io/docs/gherkin/reference/)
- Use Semantic Versioning for independently released products once each product defines what it promises users about compatibility. The release record carries the specific host and system combinations verified for that version. [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html)
- Use WCAG 2.2 AA when designing customer-facing product information, purchase flows, and support pages. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Check Adobe's host documentation during product discovery before committing to a plugin format or distribution route. [After Effects developer documentation](https://developer.adobe.com/after-effects/) · [Premiere Pro developer documentation](https://developer.adobe.com/premiere-pro/)

## Part B · Technical notes

- Use the Agent-Kit Web playbook for storefront planning. The plugin lead will select host-specific development and testing guidance once discovery identifies a feasible plugin format.
- Use a simple versioned release record alongside the corresponding product. The storefront can publish the customer-facing fields manually at first. Evaluate automation when release volume makes it worthwhile.
- The foundation checks use sample records and a support walkthrough. When commerce design starts, assess checkout, refunds, license handling, privacy, and payment security against the chosen provider and markets before implementation.

---

# Feature: Hero headline kinetic typography intro

Status: Part A revision 5, approved by the user on 2026-12-10 (spring entrance with the burst at the squeeze, picked from a side-by-side mock). History, all on 2026-12-10: revision 1 used single-font style swaps (balanced). Revision 2 moved to an expressive version at the user's request. Revision 3 added the legibility rule after the sketch preview hid whole letters. Revision 4 adds more expressive motion, a new typeface mix, and more swaps and art. Revision 5 opens with a spring scale entrance of the clean headline and bursts the letters at the bottom of the squeeze, which also keeps LCP early.

## Part A · Plain language

### What changes for the visitor

On page load, the clean hero headline "Less repetition. More motion." springs in: it appears oversized and faint, contracts below its normal size, then expands back and settles. At the bottom of that squeeze, its letters burst apart into an expressive kinetic-typography intro: scattered, oversized and tilted, in a loud mix of display typefaces. Several letters are replaced in turn by LazyFX plugin emblems and hand-drawn LazyFX characters shaped like those letters. Graphic marks burst around them. Then a resolve wave snaps everything into today's clean, bold headline. The intro plays once and finishes within about 2.8 seconds.

The headline stays a real `<h1>` text element. It is not a video.

Everything is original to LazyFX: our own plugin emblems, characters drawn for LazyFX, and openly licensed typefaces. The intro follows the general technique of expressive kinetic type. It does not copy any other site's letterforms, characters, choreography or timing (AGENTS.md rule 4).

### Visual ingredients

| Ingredient | Source |
| --- | --- |
| Typefaces | Six openly licensed (OFL) display faces, each subset to the headline's letters only. Candidates: Rubik Wet Paint (dripping), Monoton (inline multi-stroke), Climate Crisis (melting, variable), Rampart One (3D outline), Shrikhand (heavy retro italic) and Bagel Fat One (fat rounded), plus the bundled Dela Gothic One. The design pass confirms the set. |
| Experimental letterforms | Variable-axis extremes (Climate Crisis melt), skews, stretches, and per-letter flips around the vertical axis. |
| Glyph substitutions | Plugin emblem tiles from `apps/storefront/public/studio/plugins/` replace the "o" in "More" and the first "o" in "motion.". |
| Hand-drawn illustrations | Four small LazyFX characters, each drawn so its body forms its letter: the "L" in "Less" (a character leaning back on its heels), the "p" in "repetition." (stem and round belly), the "M" in "More" (arms raised in a stretch), and the "i" in "motion." (body as stem, head as dot). The image role produces them from a written brief. |
| Graphic marks | A spark that pops off the dot of the "i" in "repetition.", a starburst that collapses into its "o", a hand-drawn squiggle that underlines "motion.", and speed streaks behind "More". These are simple vector shapes in plugin colours. |

### Legibility rule

Every word stays readable in every frame. A letter may change typeface or be replaced by an emblem or character only when the replacement still reads as that letter. No letter disappears or is left as an empty gap, and at most one letter per word is substituted at a time. Substitutions in the same word take turns.

### Storyboard

| Time | What the visitor sees |
| --- | --- |
| 0.00–0.35 s | Spring entrance, from the first paint. The whole clean headline appears at 125 % scale and about 30 % opacity, reaches full opacity by about 0.1 s, and contracts to about 82 % at 0.35 s. The chip fades in. |
| 0.35–0.60 s | The burst, at the bottom of the squeeze. Letters burst apart from the line in a quick left-to-right ripple (about 0.15 s across the headline), landing scattered up to about a quarter of a line off the baseline, scaled 0.8 to 1.3 with large and small letters alternating, tilted up to 15°, each in a display typeface. (Tuned down from 0.6–1.5 and 25° during the build, because the wider values broke the legibility rule.) Speed streaks whip behind "More". Meanwhile, the headline as a whole springs back past full size to about 102 %. |
| 0.60–0.90 s | The headline block settles at 100 % while the scattered letters ease into the first wave. |
| 0.34 s | The CTA rises in on its current timing, so the call to action is not delayed. |
| 0.60–1.60 s | Three coordinated typeface waves, about 8 swaps per second, each wave rolling through the line. Letters bob on uneven baselines and a few flip. Substitutions take turns within each word: in "repetition." the "p" character, then the spark and starburst; in "More" the "M" character, then the emblem "o"; in "motion." the emblem "o", then the "i" character. |
| 1.60–2.35 s | The resolve wave runs left to right. Each letter drops onto the baseline with a squash into the clean Studio Display 800 style. Characters hop out and emblems shrink away as their letters return. The squiggle draws under "motion." and then fades. |
| 2.35–2.80 s | The final settle. "repetition." and "motion." run the existing violet-to-Ink sweep, and the headline is identical to today's resting design. |

### Scope

In: the intro above on desktop, tablet and phone; up to six subset display typefaces; reuse of the six plugin emblems; four new LazyFX character illustrations from the image role; vector graphic marks; reduced-motion, no-JavaScript and slow-loading fallbacks; updates to `docs/design/MOTION.md` and `docs/design/studio/DESIGN.md`.

Out: changes to the headline copy, chip, CTA or marquee; replaying the intro on hover or scroll; sound; a video version.

### Size and order of work

This is larger than balanced: about 3 to 4 days of build and review, plus the image role's turnaround for the four characters.

1. Design pass: typeface set, substitution map, frame storyboard, then DESIGN.md review.
2. Image role: four LazyFX characters from a written brief, with at most two revision rounds.
3. Implementation worker: build to this spec.
4. Verification and design review, then a PR.

The image role runs through Codex, which this Claude Code session cannot reach. Until the art exists, the build uses marked placeholders, and the intro ships without characters.

### Risks

- Extra fonts and art add weight. Each font is subset to about ten glyphs and preloaded only when motion is allowed. The burst waits for its assets, and if they are not ready within 1.5 s of navigation, the visitor sees only the spring entrance.
- This much motion on the page's most important line can feel noisy. Design review may cut ingredients. The ceiling is three typeface waves and six substitutions in total.
- Each letter keeps its final width to prevent layout shift. Wide display glyphs are scaled to fit their slot, so some typefaces look compressed during the intro.
- If a character is late, rejected, or does not read as its letter, that substitution is dropped and the rest of the intro ships.

### How done is judged

- **Given** a visitor with full motion, **when** the page loads, **then** the letters appear in at least five typefaces, two plugin emblems and at least three graphic marks take part, and the headline matches today's resting design by 2.8 s.
- **Given** any frame of the intro, **when** a viewer reads the headline, **then** every letter is present and recognisable, whether as a typeface variant, an emblem or a character shaped like that letter, and no word has more than one substituted letter.
- **Given** the intro plays, **when** it reaches 0.34 s, **then** the CTA has started its usual entrance, unchanged from today.
- **Given** a visitor with full motion, **when** the intro plays, **then** the headline box, chip, CTA and content below do not move (no layout shift from the hero).
- **Given** a visitor with `prefers-reduced-motion: reduce`, **when** the page loads, **then** the headline renders static and no intro assets are downloaded.
- **Given** a visitor with full motion, **when** the page first paints, **then** the clean headline is visible (spring entrance at 125 % and fading in), it contracts to about 82 % by 0.35 s, and it settles at 100 % by about 0.9 s with one small overshoot. This happens even if JavaScript fails.
- **Given** the script and intro assets are ready by the bottom of the squeeze, **when** the spring reaches about 82 %, **then** the letters burst from that point.
- **Given** the script or assets are ready later than the squeeze but within 1.5 s of navigation, **when** they become ready, **then** the burst starts from the settled headline. Later than 1.5 s, there is no burst, only the spring entrance.
- **Given** a visitor with full motion on a fast connection, **when** the page loads, **then** LCP is the first paint of the clean headline (well under 2.5 s), and the intro's end does not create a later LCP entry.
- **Given** a screen reader user, **when** they reach the headline, **then** it is announced once as "Less repetition. More motion.", and emblems, characters and marks are hidden from assistive technology.
- **Given** JavaScript is disabled or fails, **when** the page loads, **then** the headline is plain, readable text in its final style.
- **Given** the intro plays, **when** colour elements appear and leave, **then** no region changes between light and dark more than three times in any second.
- **Given** the intro has finished, **when** the window is resized or a font loads late, **then** the intro does not replay.
- **Given** widths of 1440, 1080 and 390 px, **when** the intro plays and settles, **then** nothing clips outside the hero and the final line breaks match today's design.
- **Given** the change is built, **when** typecheck and production build run, **then** both pass, and the added fonts and art total no more than 120 KB.
- **Given** the repository, **when** the change is reviewed, **then** it contains no other company's name, link, assets or captured footage.

### Standards applied

- WCAG 2.2 AA: 1.1.1 Non-text Content (decorative art hidden), 1.3.1 Info and Relationships (real heading text), 2.3.1 Three Flashes or Below Threshold, 2.2.2 Pause, Stop, Hide (the intro ends under 5 s), and reduced-motion support per DESIGN.md. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Core Web Vitals: CLS of 0.1 or less, and LCP not delayed, because the clean headline paints at first paint (the spring is CSS) and the intro never blocks it. [web.dev CLS](https://web.dev/articles/cls), [web.dev LCP](https://web.dev/articles/lcp)
- Fonts: self-hosted, subset `.woff2` files, loaded on demand, with licence notices kept beside them. [web.dev font best practices](https://web.dev/articles/font-best-practices), [SIL Open Font License](https://openfontlicense.org/)
- Motion: animate `transform` and `opacity`; typeface swaps are class changes inside fixed-size boxes. [web.dev animations guide](https://web.dev/articles/animations-guide)
- Originality: AGENTS.md rule 4, and Agent-kit's image rule (characters come from the image role; never drawn by the lead).

## Part B · Technical notes

- `apps/storefront/src/scripts/studio.ts`, hero block (inside the existing `prefers-reduced-motion: no-preference` `matchMedia`): extend `SplitText` to `type: 'lines, words, chars'` with `charsClass: 'hero-char'`, keeping `aria: 'auto'` and the descender-safe mask.
- Lock each `.hero-char` to its measured final width. Glyph variants render inside it, centred, with `scaleX` to fit when wider. Scattered entrances and bobbing use transforms only; lift the line mask (`overflow: clip`) during the intro and restore it after, keeping all motion inside the hero section.
- Spring entrance: a CSS `@keyframes` animation on `.hero h1` inside `@media (prefers-reduced-motion: no-preference)`, running from first paint without JavaScript: `scale(1.25)` with `opacity 0.3` → `scale(1)` with `opacity 1` at about 11 % → `scale(0.82)` at about 39 % (0.35 s) → `scale(1.025)` at about 80 % → `scale(1)` at 900 ms. Use eased segments, keep `transform-origin` centred, and never hide the headline with `opacity: 0` (it must count for LCP at first paint).
- Burst timing: the script reads the spring's `currentTime` from `getAnimations()` and starts the burst at 350 ms of the spring if assets are ready. Otherwise it starts the burst when ready, up to 1.5 s after navigation (`performance.now()`), and skips it after that. Remove the old `hk-pending` hide. The chip and CTA keep their timings.
- Add `@font-face` rules for the intro faces under a `hero-kinetic` scope, preloaded with `media="(prefers-reduced-motion: no-preference)"`, and await them with `document.fonts.load` within the timing above.
- Put substitution layers (emblem `<img>`, character art, inline SVG marks) as `aria-hidden` absolutely positioned children of their char slot, so the text flow never changes. A substitution layer and its letter crossfade, so the letter is never absent.
- Use one GSAP timeline: scattered pop-in, three swap waves (class toggles on a step), turn-taking substitutions, resolve wave, then the existing `em .hero-word` colour sweep. The chip and CTA keep their timings. Draw the squiggle with `DrawSVGPlugin`, which the site already uses.
- `autoSplit` re-runs `onSplit` on resize and font load: guard with a played-once flag so a re-split builds the settled state without replaying.
- Fonts go in `apps/storefront/public/fonts/` with OFL notices. Character art goes in `apps/storefront/public/studio/hero/` as WebP or SVG with transparency.
- Update the hero headline entry in `docs/design/MOTION.md` and the hero row in `docs/design/studio/DESIGN.md`. Run the `docs/design/DESIGN.md` review before merge.
- Implementation goes to the implementation worker (AGENTS.md rule 5). The brief includes the project skill restore and verification commands from rule 6, and contains no other company's name or links.

---

# Feature: Click sound effects

Status: Part A approved by the user on 2026-12-12, from the interactive mockup in [docs/briefs/click-sfx-mock.html](briefs/click-sfx-mock.html). Size: balanced.

## Part A · Plain language

### What changes for the visitor

Clicking or pressing the site's buttons and links plays a short, original sound effect. Each kind of control has its own sound, and each of the six plugins has a sound that matches its identity. Sound is on by default. A mute toggle in the header turns it off, and the site remembers that choice.

### Sound map

The mockup holds the exact recipes. All sounds are synthesized in the browser with the Web Audio API, so the site downloads no audio files.

| Control | Sound |
| --- | --- |
| Hero primary CTA | A bright two-note pop |
| Header pills (open manager, release status, news) | A short tick. Opening ticks high, and closing ticks low. |
| Menu trigger and curtain menu | A rising two-note sound on open and a falling one on close |
| Product Manager tabs and tool pills | A crisp click |
| A layer landing on a Product Manager drop target | A snap |
| Plugin cards and plugin links | One sound per plugin: LazyGrid a wood clack, LazyEcho a blip with echoes, LazySnap a finger snap, LazyEase an eased glide up, LazyStagger four staggered notes, LazyMask a muffled thump |
| Dialogs | A whoosh in on open and a whoosh out on close |
| Unmuting | A short "sound on" chirp. Muting is silent. |

### Rules

- Sound plays only in response to the visitor's own click, tap, Enter or Space. There is never sound on hover, scroll, page load or the hero intro.
- Repeats of the same sound within 70 ms are skipped, and overlapping sounds are capped, so rapid clicks never pile up.
- Sounds are short (under about 400 ms) and quiet, at the mockup's master volume.
- No sound plays while the tab is hidden.
- The mute toggle is a real button with an accessible name and a pressed state. It is reachable by keyboard at every breakpoint, including the compact header and the floating pill bar.

### Scope

In: the sound engine, the mapping above for existing controls, the mute toggle, and updates to `docs/design/MOTION.md` and `docs/design/studio/DESIGN.md`.

Out: audio files, music, hover sounds, sound settings beyond on and off, and new controls.

### How done is judged

- **Given** a first visit, **when** the visitor clicks the hero CTA, **then** the CTA pop plays, and the mute toggle shows sound as on.
- **Given** each control type in the sound map, **when** it is clicked or activated with Enter or Space, **then** its mapped sound plays, and each plugin plays its own distinct sound.
- **Given** the visitor mutes, **when** they click any control or reload the page, **then** no sound plays until they unmute, and unmuting plays the chirp.
- **Given** any page state, **when** the visitor hovers, scrolls or the page loads, **then** no sound plays.
- **Given** rapid repeated clicks on one control, **when** they arrive within 70 ms, **then** the extra sounds are skipped.
- **Given** a keyboard user, **when** they tab through the header at 1440, 1080 and 390 px, **then** they reach the mute toggle, with a visible focus ring, an accessible name, and `aria-pressed` that matches the state.
- **Given** the change is built, **when** typecheck and production build run, **then** both pass and the page makes no audio file requests.

### Standards applied

- WCAG 2.2: 1.4.2 Audio Control (sounds are short and user-triggered, with a visible mute), 2.1.1 Keyboard, 4.1.2 Name, Role, Value for the toggle. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Browser autoplay policy: create or resume the `AudioContext` only after a user gesture. [MDN autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Autoplay_guide)

## Part B · Technical notes

- Add a small `apps/storefront/src/scripts/sfx.ts` module. Port the recipes from the mockup unchanged. Create the context lazily on the first gesture, use one master gain, throttle per sound, cap voices, and skip when `document.hidden` is true.
- Bind sounds through delegated listeners and `data-sfx` attributes on existing elements, not per-element handlers. Plugin sounds key off the plugin id from `apps/storefront/src/data/plugins.ts`. Paired open and close sounds follow the real state (`aria-expanded`, dialog `open`).
- Store mute in `localStorage` under `lazyfx-sfx-muted`, and treat storage failures as "sound on".
- Put the mute toggle in `StudioNavigation.astro` beside the existing pills, styled with the existing pill and round-button recipes, and visible in every header state.

---

# Feature: Production API v1 (`apps/api`)

**Scope: hardened**, picked by the user on 2026-12-12. The user handed every open choice in this feature to the Lead ("I'll leave the decisions to you"), so Part A stands as approved on delegation. Each choice the Lead made is recorded in [DECISIONS](DECISIONS.md) as *Decided on delegation* and listed for the user to confirm.

## Part A · Plain language

### What changes

LazyFX gets the real backend behind the storefront and the desktop Product Manager. A customer who signs in can buy a plugin, see the plugins they own, activate one on one computer, move it to a new computer within a set limit, keep working offline for up to 30 days, and download the installer through a short-lived link. Nothing here is deployed and no outside accounts are created; everything runs and is tested on a local stack.

### Scope

In scope:

1. The `@lazyfx/api` service: versioned HTTP API under `/v1`, an OpenAPI 3.1 contract checked into the repo, and errors as RFC 9457 problem details.
2. Sign-in check: the API accepts short-lived access tokens from the identity provider (Supabase Auth planned) and creates the customer's account record on first use. The API stores no passwords.
3. Checkout and payment confirmation: the API starts a checkout for a signed-in customer and grants ownership only from a verified payment webhook. Refunds remove ownership and suspend the license.
4. Licensing through self-hosted Keygen CE: one license per owned product, one active device, transfers through the API with a limit, signed offline files valid for 30 days, and our own audit log.
5. Downloads: short-lived signed links to installers, only for products the customer owns.
6. A local stack (Postgres, Keygen CE, S3-compatible storage) and an end-to-end script that runs the whole customer journey with fake data.

Out of scope: wiring the storefront pages or `LazyFX-tools` to the API, creating provider, Supabase, Cloudflare or host accounts, deploying, transactional email, admin UI, taxes and pricing.

### Delivery

Four stacked pull requests, each small enough to review and each audited by a fresh-context Auditor before merge approval is requested:

1. Foundation: service skeleton, configuration, errors, limits, logging, database and migrations, sign-in check, accounts, OpenAPI.
2. Purchases: product catalog, checkout, payment webhooks, ownership, license provisioning, refunds.
3. Devices: activation, transfer limit, offline files, audit log.
4. Downloads and the end-to-end script.

### Risks

- Supabase Auth's OAuth 2.1 server, the planned path for desktop sign-in, is in public beta. Registering a loopback redirect (`http://127.0.0.1:<port>`) has not been tested. The API only checks tokens, so it does not depend on this, but `LazyFX-tools` does. Test it before the desktop work starts.
- The candidate payment provider's webhook signature has no timestamp, so stale-message rejection is not possible; replay protection relies on unique event records. Recheck when the provider is final.
- A license transfer leaves the old device's offline file valid until it expires. The transfer limit bounds this; see DECISIONS.
- Nothing is deployed, so hosting, backups of the production Keygen keys and secret storage stay open and block the first paid release (project rule 11).

### How done is judged

Every Given/When/Then below passes in automated tests, with output pasted in the PR. Each PR meets the Agent-kit Definition of Done and gets a fresh-context Auditor pass at its exact head. Merging needs the user's specific approval.

#### Acceptance criteria

Foundation

- **AC1** Given a request without a token or with an expired, wrongly signed, wrong-issuer or wrong-audience token, when it calls `GET /v1/me`, then the API returns 401 problem details and creates no account.
- **AC2** Given a valid token for a new subject, when it calls `GET /v1/me` twice, then the API returns the same account both times and stores exactly one account row.
- **AC3** Given a request body larger than the route's cap, when it arrives, then the API returns 413 without parsing it.
- **AC4** Given any server error, when the API responds, then the body is problem details with no stack trace, SQL, or internal message.
- **AC5** Given a browser origin not on the allowlist, when it sends a CORS preflight, then the API does not allow it.
- **AC6** Given a caller over a route's rate limit, when it calls again, then the API returns 429 with `Retry-After`.
- **AC7** Given the checked-in `openapi.json`, when the contract check runs, then it matches the routes the app serves.

Purchases

- **AC8** Given a signed-in customer and an active product, when they start a checkout, then the API records a checkout intent for their account and returns a checkout URL that carries only the intent ID.
- **AC9** Given a webhook with a missing or wrong signature, or a body that fails the schema, when it arrives, then the API returns an error, changes nothing, and logs a security event.
- **AC10** Given a valid paid-order webhook for a known intent, when it arrives, then the API records the order, creates one ownership row per product keyed by account ID, and creates one Keygen license, all once.
- **AC11** Given the same paid-order webhook delivered again, or twice at the same time, when both are processed, then there is still one order, one ownership row and one license.
- **AC12** Given a valid refund webhook for a provisioned order, when it arrives, then ownership is revoked, the license is suspended, and the event is audited.
- **AC13** Given a paid-order webhook whose intent is unknown, when it arrives, then the API records it for review and grants nothing.

Devices

- **AC14** Given a customer who owns a product, when they list their products, then they see only their own active ownership rows.
- **AC15** Given an owned product with no active device, when the customer activates with a fingerprint, then Keygen gets one machine bound to that license and the activation is audited.
- **AC16** Given an owned product with an active device, when the customer activates a second fingerprint, then the API returns 409 and does not create a machine.
- **AC17** Given a customer under the transfer limit, when they deactivate their device, then the machine is removed and the transfer is counted and audited; given they are at the limit, the API returns 429 with `Retry-After` and removes nothing.
- **AC18** Given an active device, when the customer requests an offline file for it, then they get a signed machine file that includes the license, expires in 30 days, and is bound to that fingerprint.
- **AC19** Given another customer's ownership ID, when any device or download route is called with it, then the API returns 404 and does nothing.
- **AC20** Given a revoked ownership, when the customer activates, requests an offline file, or downloads, then the API refuses.

Downloads

- **AC21** Given an owned product with a published release for the requested platform, when the customer requests a download, then they get a signed URL that expires within 5 minutes, plus the file's SHA-256.
- **AC22** Given the local stack is running, when the end-to-end script runs, then every step of the journey (sign in, checkout, webhook, list, activate, offline file, transfer, download, refund) prints PASS.

### Standards applied

- OWASP API Security Top 10:2023 (object-level and function-level authorization, rate limits, business-flow limits, safe configuration, inventory, third-party input). https://owasp.org/API-Security/editions/2023/en/0x11-t10/
- OAuth 2.0 Security BCP (RFC 9700), JWT Best Current Practices (RFC 8725) for token checks; OAuth for Native Apps (RFC 8252) and PKCE (RFC 7636) for the desktop sign-in path. https://www.rfc-editor.org/rfc/rfc9700 · https://www.rfc-editor.org/rfc/rfc8725 · https://www.rfc-editor.org/rfc/rfc8252
- HTTP Semantics (RFC 9110), Problem Details (RFC 9457), 429 Too Many Requests (RFC 6585). https://www.rfc-editor.org/rfc/rfc9457
- OpenAPI 3.1 for the published contract. https://spec.openapis.org/oas/v3.1.0
- OWASP Logging and Secrets Management cheat sheets. https://cheatsheetseries.owasp.org/
- Provider webhook signing: HMAC-SHA256 over the raw body with a constant-time compare. https://docs.lemonsqueezy.com/help/webhooks/signing-requests

## Part B · Technical notes

- **Runtime and libraries.** Node 24 LTS, TypeScript strict, ESM. Hono with `@hono/node-server`; routes and schemas with `@hono/zod-openapi` (Zod), which also generates `openapi.json`. Postgres 17 through `pg` and Kysely, with Kysely's migrator (up and down). Token checks with `jose` against the issuer's JWKS (asymmetric algorithms only). Logs with `pino` and path redaction. Tests with Vitest; integration tests start Postgres with Testcontainers. S3 presigning with `@aws-sdk/s3-request-presigner`.
- **Layout.** `apps/api` becomes the `@lazyfx/api` npm workspace: `src/app.ts` (app factory, no listen), `src/server.ts`, `src/config.ts` (Zod-validated env, fail fast), `src/db/` (schema types, migrations), `src/http/` (problem details, CORS, body limit, rate limit, request ID), `src/auth/`, `src/modules/<area>/`, `test/`. `spikes/` stays outside the workspace.
- **Accounts.** `accounts(id uuid pk, issuer, subject, created_at, unique(issuer, subject))`. Upsert on first authenticated call. Email is not a key.
- **Catalog.** `products(id, slug unique, name, status, keygen_policy_id, provider_variant_id unique)`; `releases(id, product_id, version, platform, object_key, sha256, published_at, unique(product_id, version, platform))`. Fake seed data only.
- **Purchases.** `checkout_intents(id uuid, account_id, product_id, created_at, expires_at)`. `orders(id, provider, provider_order_id, intent_id, account_id, status, unique(provider, provider_order_id))`. `webhook_events(id, provider, event_key unique, received_at, outcome)` where `event_key` is provider + order ID + event name. `entitlements(id uuid, account_id, order_id, product_id, keygen_license_id, status, unique(order_id, product_id))`. The webhook inserts the event and order and the entitlement in one transaction; the Keygen license is created with the entitlement ID in its metadata, and a lookup by that metadata runs before any create, so a retry after a crash cannot make a second license. Provider adapters sit behind a `PaymentProvider` interface (verify, parse, checkout URL); the first adapter follows Lemon Squeezy's HMAC-SHA256 `X-Signature` scheme and is tested with locally signed fixtures only.
- **Licensing.** Keygen client uses a product-scoped token from the environment; the admin credentials never reach the API. Production policies: `maxMachines: 1`, `requireFingerprintScope: true`, offline machine file TTL 30 days. Deactivation goes through the API only. `device_activations(entitlement_id, account_id, keygen_machine_id, fingerprint_hash, platform, name, activated_at, deactivated_at)` records each activation, with one active row (null `deactivated_at`) per entitlement; `fingerprint_hash` is an HMAC-SHA256 with a server-side pepper, never the raw fingerprint. Activations, transfers and offline files are also written to `audit_events` (IDs only). Transfer limit: 2 per rolling 30 days per entitlement, set by `TRANSFER_LIMIT_COUNT` and `TRANSFER_LIMIT_WINDOW_DAYS`, counted from deactivated `device_activations` rows.
- **Limits.** Body cap 32 KB by default and 256 KB on webhook routes, enforced before parsing. Postgres-backed fixed-window rate limits keyed by account or IP and route class. CORS allowlist from `CORS_ORIGINS`. Every error is `application/problem+json`; unknown errors map to a generic 500.
- **Security events.** Sign-in rejections, webhook rejections, provisioning, refunds, activations, transfers and downloads are logged with IDs only, never tokens, fingerprints, emails or payloads.
- **Local stack.** `apps/api/docker-compose.yml` with Postgres, Keygen CE (image pinned by digest), Redis for Keygen, and MinIO, all bound to `127.0.0.1`. `.env.example` with placeholders; a generator writes a local untracked `.env` with random values.

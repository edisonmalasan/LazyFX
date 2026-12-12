# Implementation brief: hero headline kinetic typography intro

**Role.** Implementation worker. **Branch.** `feat/hero-kinetic-type`. Work in this repository only, and keep one writer on the branch. **Time budget.** About 2 working days. Report progress if you run over.

## Read first

1. [AGENTS.md](../../AGENTS.md), especially rules 4, 5 and 6.
2. [The spec](../SPEC.md#feature-hero-headline-kinetic-typography-intro): Part A revision 4 (approved) and Part B. The Legibility rule and the Given/When/Then list are the acceptance tests.
3. [docs/design/DESIGN.md](../design/DESIGN.md), [docs/design/studio/DESIGN.md](../design/studio/DESIGN.md), [docs/design/MOTION.md](../design/MOTION.md) and [frontend skills guidance](../FRONTEND-SKILLS.md). `emil-design-eng` is the primary skill for visual and interaction decisions.

## Set up project skills

Use the project-level skills only, not global ones.

```
npx skills experimental_install --agent codex antigravity --frozen-lockfile
npx skills list
```

Confirm that `.agents/skills/emil-design-eng/SKILL.md` exists before you start.

## Build

- Implement Part B in `apps/storefront/src/scripts/studio.ts` (hero block) and `apps/storefront/src/styles/presentation.css`. Add the intro typefaces as subset `.woff2` files in `apps/storefront/public/fonts/`, with OFL notices beside them.
- Keep the substitution map as data: letter position, kind (character, emblem or mark), and time window. A character whose file is missing from `apps/storefront/public/studio/hero/` is skipped, so the build works before the art arrives.
- Plugin emblems come from `apps/storefront/public/studio/plugins/`. Draw the marks (spark, starburst, squiggle, speed streaks) as inline SVG or CSS shapes.
- Do not change the headline copy, chip, CTA timings, marquee or any other section.
- Update the hero headline entry in `docs/design/MOTION.md` and the hero row in `docs/design/studio/DESIGN.md`.
- Do not name or link any other company, and do not add any reference footage or assets.

## Verify

Run these and paste the real output:

```
npm run typecheck
npm run build
```

Then run `npm run preview` and capture:

- Frames at 0.3, 0.8, 1.3, 1.9 and 2.6 s at 1440, 1080 and 390 px wide. Every letter must be readable in every frame.
- One run with `prefers-reduced-motion: reduce` (static headline, and no intro fonts or art requested in the network log).
- The total size of the added fonts and art (budget 120 KB).

## Return

Pass or fail for each Given/When/Then, the commands and their output, the files touched, the captures, and anything you could not verify. Do not merge, push to `main` or open a PR. The lead reviews first.

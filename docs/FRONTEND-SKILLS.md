# Frontend Skills Guidance

This document defines the frontend skills used when planning, building, or auditing the LazyFX storefront UI. These skills are agent guidance only; they do not add runtime dependencies or application code.

## Approved skills and sources

| Skill ID | Source | Storage | Role |
| --- | --- | --- | --- |
| `emil-design-eng` | https://github.com/emilkowalski/skills | Tracked in Git (`.agents/skills/emil-design-eng/`) + `skills-lock.json` | Primary frontend design skill by Emil Kowalski for visual and interaction craft (layout, typography, spacing, hierarchy, color restraint, micro-interactions, tactile feedback). |
| `find-animation-opportunities` | https://github.com/emilkowalski/skills | Tracked in Git (`.agents/skills/find-animation-opportunities/`) + `skills-lock.json` | Read-only audit for identifying where motion adds clarity and rejecting unnecessary animation. |
| `gsap-skills` | `greensock/gsap-skills` | Tracked in Git (`.agents/skills/gsap-skills/`) | Primary animation and motion design skill pack: lightweight mapper (`SKILL.md`) routing to all 8 nested GSAP skill directories (`gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-utils`, `gsap-performance`, `gsap-react`, `gsap-frameworks`). |
| `accessibility` | https://github.com/addyosmani/web-quality-skills | Tracked in Git (`.agents/skills/accessibility/`) + `skills-lock.json` | Accessibility and WAI-ARIA guidance for custom menus, dialogs, keyboard focus management, and reduced motion. |
| `performance` | https://github.com/addyosmani/web-quality-skills | Tracked in Git (`.agents/skills/performance/`) + `skills-lock.json` | Web and animation performance guidance (compositor-only transforms, font loading, avoiding scroll layout thrashing). |
| `playwright-best-practices` | https://github.com/currents-dev/playwright-best-practices-skill | Tracked in Git (`.agents/skills/playwright-best-practices/`) + `skills-lock.json` | End-to-end and visual regression testing practices for Playwright browser checks. |

## Scope and usage

- **Primary design craft (visual and interaction):** Use `emil-design-eng` for visual hierarchy, spacing, press/hover polish, and interaction decisions. Use `find-animation-opportunities` when auditing what should or should not animate.
- **Primary animation and motion design:** Use `gsap-skills` as the primary animation and motion reference (core tweens, timelines, ScrollTrigger, plugins, utilities, and 60fps performance). Simple hover/focus state changes can still use CSS transitions where appropriate.
- **Quality and verification:** Use `accessibility`, `performance`, and `playwright-best-practices` when reviewing interactive components, scroll-driven motion, and browser tests.
- **Accessibility and control:** Interactive demos must stay user-controlled (no forced auto-play loops) and remain usable with `prefers-reduced-motion`.
- **Originality:** Use original LazyFX interfaces, demos, copy, and assets. Keep competitor names, product names, identifying links, and source material out of all briefs and repository artifacts.

## Project-only installation and restore

- **Tracked and lockfile-pinned skills:** `accessibility`, `emil-design-eng`, `find-animation-opportunities`, `performance`, and `playwright-best-practices` are tracked directly in Git under `.agents/skills/<id>/` and pinned (commit SHA and content hash) in `skills-lock.json` for `codex` and `antigravity`. Upstream MIT attribution and license notices are recorded in [THIRD-PARTY-NOTICES.md](../.agents/skills/THIRD-PARTY-NOTICES.md).
- **Consolidated project skill:** `.agents/skills/gsap-skills/SKILL.md` (with its 8 nested sub-skills) is tracked directly in Git so it is always available in every checkout without re-merging.
- **Restore and lock verification command:** From the repository root, run:
  `npx skills experimental_install --agent codex antigravity --frozen-lockfile`
  Because the five pinned skill directories are tracked in Git, this confirms they are installed against `skills-lock.json` without modifying tracked files (and restores any missing local copy).
- **No global dependency:** Do not rely on global skill installations; always verify and restore at the project level.

## Verification

- **Skill availability:** Before delegating or starting UI work, run `npx skills experimental_install --agent codex antigravity --frozen-lockfile` and `npx skills list` from the repository root, and confirm `.agents/skills/<id>/SKILL.md` exists for all six approved skill IDs (`emil-design-eng`, `find-animation-opportunities`, `gsap-skills`, `accessibility`, `performance`, `playwright-best-practices`).

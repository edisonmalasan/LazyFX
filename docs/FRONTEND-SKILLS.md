# Frontend Skills Guidance

This document defines the frontend skills used when planning or building the LazyFX storefront UI. These skills are agent guidance only; they do not add runtime dependencies or application code.

## Approved skills and sources

| Skill ID | Official source | Role |
| --- | --- | --- |
| `emil-design-eng` | https://github.com/emilkowalski/skills | Primary frontend design skill by Emil Kowalski for visual and interaction decisions (layout, typography, spacing, hierarchy, color restraint, micro-interactions, transitions, tactile feedback). |
| `gsap-core` | https://github.com/greensock/gsap-skills | Optional for complex coordinated playback when simple CSS transitions are not enough. |
| `gsap-timeline` | https://github.com/greensock/gsap-skills | Optional for coordinating multi-step timelines when needed. |

## Scope and usage

- **Primary design guidance (visual and interaction):** Use `emil-design-eng` by Emil Kowalski as the primary skill for visual and interaction decisions, including layout structure, typography, spacing, hierarchy, color restraint, responsive feedback, and purposeful transitions.
- **Role distinction:** Use `emil-design-eng` in both the configured Designer role (visual direction, component hierarchy, and interaction planning) and the configured Implementation role (building UI components, CSS transitions, and optional GSAP motion).
- **Motion implementation:** CSS suffices for simple transitions and state changes. Use `gsap-core` and `gsap-timeline` only when complex coordinated playback is genuinely needed.
- **Accessibility and control:** Interactive demos must stay user-controlled (no forced auto-play loops) and remain usable with `prefers-reduced-motion`.
- **Originality:** Use original LazyFX interfaces, demos, copy, and assets. Keep competitor names, product names, identifying links, and source material out of all briefs and repository artifacts.

## Project-only installation and restore

- **Project-local storage:** Skills are managed per repository using `skills-lock.json` (Vercel `skills` CLI `1.9.1+`) and installed in copy mode into `.agents/skills/<id>/` for `codex` and `antigravity`. The three installed skill directories are excluded from Git via `.gitignore`, while `skills-lock.json` pins each source commit SHA and content hash.
- **Restore command:** From the repository root, run:
  `npx skills experimental_install --agent codex antigravity --frozen-lockfile`
- **No global dependency:** Do not rely on global skill installations; always verify and restore at the project level.

## Verification

- **Skill availability:** Before delegating or starting UI work, run `npx skills list` from the repository root and confirm `.agents/skills/<id>/SKILL.md` exists for all three approved skill IDs (`emil-design-eng`, `gsap-core`, `gsap-timeline`). If any are missing or modified, run the restore command above (or `npx skills experimental_install --agent codex antigravity --frozen-lockfile --dry-run` to check lock status).
- **Implementation review:** Confirm simple transitions use CSS rather than GSAP, GSAP is only added when coordinated playback requires it, and all demos remain user-controlled and functional under reduced motion.

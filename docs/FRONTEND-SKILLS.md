# Frontend Skills Guidance

This document defines the frontend skills used when planning or building the LazyFX storefront UI. These skills are agent guidance only; they do not add runtime dependencies or application code.

## Approved active skills and sources

| Skill ID | Official source | Role |
| --- | --- | --- |
| `emil-design-eng` | https://github.com/emilkowalski/skills | Governs interaction intent (micro-interactions, transitions, tactile feedback, restraint). |
| `gsap-core` | https://github.com/greensock/gsap-skills | Implements complex coordinated playback once needed. |
| `gsap-timeline` | https://github.com/greensock/gsap-skills | Coordinates multi-step timelines once needed. |

## External read-only reference

- **Taste (`design-taste-frontend`):** External read-only reference only at https://github.com/Leonxlnx/taste-skill/blob/952435f63acece7d2fcb4b4d3c1786c1c43603e0/skills/taste-skill/SKILL.md. It must never be active or installed in this repository.
- **Forbidden actions:** Do not invoke the `design-taste-frontend` skill, its hooks, downloads, or scripts for LazyFX work.

## Scope and usage

- **Visual direction:** Consult the external read-only Taste reference above for layout structure, typography, and visual restraint concepts without installing or invoking it.
- **Interaction intent:** Use `emil-design-eng` to design responsive feedback and purposeful transitions.
- **Motion implementation:** CSS suffices for simple transitions and state changes. Use `gsap-core` and `gsap-timeline` only when complex coordinated playback is genuinely needed.
- **Accessibility and control:** Interactive demos must stay user-controlled (no forced auto-play loops) and remain usable with `prefers-reduced-motion`.
- **Originality:** Use original LazyFX interfaces, demos, copy, and assets. Keep competitor names, product names, identifying links, and source material out of all briefs and repository artifacts.

## Project-only installation and restore

- **Project-local storage:** Active skills are managed per repository using `skills-lock.json` (Vercel `skills` CLI `1.9.1+`) and installed in copy mode into `.agents/skills/<id>/` for `codex` and `antigravity`. The three active skill directories (plus the `.agents/skills/design-taste-frontend/` guard entry) are excluded from Git via `.gitignore`, while `skills-lock.json` pins each active source commit SHA and content hash.
- **Restore command:** From the repository root, run:
  `npx skills experimental_install --agent codex antigravity --frozen-lockfile`
- **No global dependency:** Do not rely on global skill installations; always verify and restore at the project level.

## Verification

- **Skill availability:** Before delegating or starting UI work, run `npx skills list` from the repository root and confirm `.agents/skills/<id>/SKILL.md` exists for all three active skill IDs (`emil-design-eng`, `gsap-core`, `gsap-timeline`) and that `.agents/skills/design-taste-frontend/` is absent. If any active skill is missing or modified, run the restore command above (or `npx skills experimental_install --agent codex antigravity --frozen-lockfile --dry-run` to check lock status).
- **Implementation review:** Confirm simple transitions use CSS rather than GSAP, GSAP is only added when coordinated playback requires it, and all demos remain user-controlled and functional under reduced motion.

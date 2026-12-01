# LazyFX

LazyFX is the storefront for Adobe After Effects and Premiere Pro plugins developed in `LazyFX-plugins`. The [approved business foundation](docs/SPEC.md) defines which lead owns each part of the customer experience.

Agent-Kit global rules and preferences usually come from the harness. If they are missing, read `rules/GLOBAL.md`, `local/MODELS.md`, and `local/PREFS.md` in `~/Desktop/Agent-kit/`. This file takes precedence for project-specific rules.

## Playbooks

- Use the Agent-Kit Web playbook at `~/Desktop/Agent-kit/skills/playbooks/web.md` when storefront planning starts.

## Stack

The website design, language, framework, data storage, and hosting are open. Pricing, licensing, sales channels, and payment providers are also open. See the [decision log](docs/DECISIONS.md).

## Commands

| Job | Command |
| --- | --- |
| Check staged documentation | `git diff --cached --check` |
| Restore project-local frontend skills | `npx skills experimental_install --agent codex antigravity --frozen-lockfile` |
| Verify project-local frontend skills | `npx skills list` |
| Install, dev, test, lint, typecheck, build, preview, end-to-end tests | Record when the storefront stack is selected. |

## Layout

- [Foundation spec](docs/SPEC.md) and [plan](docs/PLAN.md) cover both repositories.
- [State](docs/STATE.md) and the [decision log](docs/DECISIONS.md) track the storefront.
- [Frontend skills guidance](docs/FRONTEND-SKILLS.md) covers UI visual direction, interaction intent, and motion implementation.

## Project rules

1. The LazyFX lead owns the website, storefront listings, product pages, and customer communication for installation, purchase, and download issues.
2. Use the plugins lead's release record for the artifact version, tested host and system combinations, installation and update steps, and known limitations. Label untested combinations as unverified. Check the customer journey in a test environment before asking the Chief of Staff to bring the release to the user for publication approval.
3. For support escalations, collect the plugin version, Adobe host and version, OS and architecture, symptoms, and reproduction steps as relevant. Share only the diagnostic details engineering needs. The plugins lead returns a diagnosis, workaround, or fix status. The LazyFX lead replies to the customer and updates installation or compatibility guidance as needed.
4. Work only within approved scope and keep competitor names, product names, identifying links, and source material out of all briefs and repository artifacts; use original LazyFX interfaces, demos, copy, and assets.
5. Use configured Agent-Kit routing for implementation and other roles, with the lead planning, directing, reviewing, and handling small coordination. Keep one writer per repo or worktree.
6. Follow [frontend skills guidance](docs/FRONTEND-SKILLS.md) when planning or building storefront UI, interactions, and motion. Applicable implementation briefs must include project-level skill restore (`npx skills experimental_install --agent codex antigravity --frozen-lockfile`) and verification (`npx skills list` and `.agents/skills/<id>/SKILL.md`) for the three active skills (`emil-design-eng`, `gsap-core`, `gsap-timeline`), with no dependency on global skills. Taste (`design-taste-frontend`, external read-only reference at https://github.com/Leonxlnx/taste-skill/blob/952435f63acece7d2fcb4b4d3c1786c1c43603e0/skills/taste-skill/SKILL.md) must never be active; invoking its skill, hooks, downloads, or scripts for LazyFX work is forbidden.
7. Before declaring work done, review the diff, run appropriate verification, make a Conventional Commit on a non-main branch, push with `git push -u origin <branch>`, compare `git ls-remote --heads origin refs/heads/<branch>` against local `HEAD`, and report the branch, commit SHA, and proof (or the exact blocker).

## Never

- Commit credentials or `.env*` files.
- Put customer media, license keys, payment details, or personal data in repository records.
- Commit or push directly to `main`, force-push, merge, or deploy without prior permission.

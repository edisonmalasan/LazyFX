# LazyFX

LazyFX is the storefront for Adobe After Effects and Premiere Pro plugins developed in `LazyFX-plugins`. The [approved business foundation](docs/SPEC.md) defines which lead owns each part of the customer experience.

Agent-Kit global rules and preferences usually come from the harness. If they are missing, read `rules/GLOBAL.md`, `local/MODELS.md`, and `local/PREFS.md` in `~/Desktop/Agent-kit/`. This file takes precedence for project-specific rules.

## Playbooks

- Use the Agent-Kit Web playbook at `~/Desktop/Agent-kit/skills/playbooks/web.md` when storefront planning starts.

## Stack

Static Astro + TypeScript (`strict` config), with no user accounts in the initial scope. Data storage, hosting, pricing, licensing, sales channels, and payment providers remain open. See the [decision log](docs/DECISIONS.md).

## Commands

| Job | Command |
| --- | --- |
| Check staged documentation | `git diff --cached --check` |
| Restore project-local frontend skills | `npx skills experimental_install --agent codex antigravity --frozen-lockfile` |
| Verify project-local frontend skills | `npx skills list` |
| Install dependencies | `npm ci` |
| Start dev server | `npm run dev` |
| Typecheck | `npm run typecheck` |
| Build static site | `npm run build` |
| Preview production build | `npm run preview` |
| Test, lint, end-to-end tests | Not yet configured in the initial minimal scaffold. |

## Layout

- [Foundation spec](docs/SPEC.md) and [plan](docs/PLAN.md) cover both repositories.
- [State](docs/STATE.md) and the [decision log](docs/DECISIONS.md) track the storefront.
- [Frontend skills guidance](docs/FRONTEND-SKILLS.md) covers primary frontend design guidance (`emil-design-eng` for visual and interaction decisions) and optional motion implementation.

## Project rules

1. The LazyFX lead owns the website, storefront listings, product pages, and customer communication for installation, purchase, and download issues.
2. Use the plugins lead's release record for the artifact version, tested host and system combinations, installation and update steps, and known limitations. Label untested combinations as unverified. Check the customer journey in a test environment before asking the Chief of Staff to bring the release to the user for publication approval.
3. For support escalations, collect the plugin version, Adobe host and version, OS and architecture, symptoms, and reproduction steps as relevant. Share only the diagnostic details engineering needs. The plugins lead returns a diagnosis, workaround, or fix status. The LazyFX lead replies to the customer and updates installation or compatibility guidance as needed.
4. Work only within approved scope and keep competitor names, product names, identifying links, and source material out of all briefs and repository artifacts; use original LazyFX interfaces, demos, copy, and assets.
5. Leads must delegate all application implementation to the configured implementation worker through Agent-Kit, including small application code changes. Leads must not write or modify application code themselves. Leads plan, brief workers, review and integrate their changes, and handle small coordination or documentation edits. Follow configured routing for other roles and keep one writer per repo or worktree.
6. Consult [DESIGN.md](DESIGN.md), the storefront design authority, for every storefront design, revision, and implementation, and follow its review process. Follow [frontend skills guidance](docs/FRONTEND-SKILLS.md) for storefront UI, interactions, and motion, with `emil-design-eng` as the primary skill for visual and interaction decisions. Applicable Designer and Implementation briefs must include project-level skill restore (`npx skills experimental_install --agent codex antigravity --frozen-lockfile`) and verification (`npx skills list` and `.agents/skills/<id>/SKILL.md`), with no dependency on global skills.
7. Follow the [GitHub workflow checklist](docs/GITHUB-WORKFLOW.md) from triage through closure. Work destined for main requires a PR. The Lead verifies the latest PR head, records the review disposition, and obtains specific user approval through the Chief of Staff before merging.

## Never

- Commit credentials or `.env*` files.
- Put customer media, license keys, payment details, or personal data in repository records.
- Commit or push directly to `main`, force-push, merge, or deploy without prior permission.

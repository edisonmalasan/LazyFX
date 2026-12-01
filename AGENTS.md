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
| Install, dev, test, lint, typecheck, build, preview, end-to-end tests | Record when the storefront stack is selected. |

## Layout

- [Foundation spec](docs/SPEC.md) and [plan](docs/PLAN.md) cover both repositories.
- [State](docs/STATE.md) and the [decision log](docs/DECISIONS.md) track the storefront.

## Project rules

1. The LazyFX lead owns the website, storefront listings, product pages, and customer communication for installation, purchase, and download issues.
2. Use the plugins lead's release record for the artifact version, tested host and system combinations, installation and update steps, and known limitations. Label untested combinations as unverified. Check the customer journey in a test environment before asking the Chief of Staff to bring the release to the user for publication approval.
3. For support escalations, collect the plugin version, Adobe host and version, OS and architecture, symptoms, and reproduction steps as relevant. Share only the diagnostic details engineering needs. The plugins lead returns a diagnosis, workaround, or fix status. The LazyFX lead replies to the customer and updates installation or compatibility guidance as needed.

## Never

- Commit credentials or `.env*` files.
- Put customer media, license keys, payment details, or personal data in repository records.

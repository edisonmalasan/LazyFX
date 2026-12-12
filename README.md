# LazyFX

Storefront and backend for LazyFX, an independent maker of Adobe After Effects and Premiere Pro plugins. Plugin source and releases live in `LazyFX-plugins`. The desktop Product Manager lives in `LazyFX-tools` and calls the API in this repo.

| Part | Where | Status |
| --- | --- | --- |
| Storefront | `apps/storefront/` | Static Astro + TypeScript site. Not yet deployed. Plugins appear as in-development previews, without unverified compatibility, pricing, release dates or live checkout. |
| API | `apps/api/` | Backend for accounts, purchases, licensing, device activation and downloads. Only the local Keygen CE spike exists so far; the production service is not started. |

Project rules and commands are in [AGENTS.md](AGENTS.md). The current status is in [docs/STATE.md](docs/STATE.md), and decisions are in [docs/DECISIONS.md](docs/DECISIONS.md).

## Requirements

- Node.js 22 or later, and npm.
- Project-local frontend skills (`skills-lock.json`) for storefront UI work.
- Docker with Compose v2, only for the licensing spike.

## Storefront

Run these commands from the repository root. They call the `@lazyfx/storefront` workspace.

```sh
npx skills experimental_install --agent codex antigravity --frozen-lockfile
npx skills list
npm ci
npm run dev        # local dev server
npm run typecheck  # astro check, strict TypeScript
npm run build      # static output in apps/storefront/dist/
npm run preview    # serve the built site
```

## Licensing spike

This is a throwaway proof of concept for self-hosted Keygen CE and is not production code. The steps and evidence are in [apps/api/spikes/keygen-ce/README.md](apps/api/spikes/keygen-ce/README.md).

```sh
cd apps/api/spikes/keygen-ce
npm run env && npm run setup && npm run e2e
npm run teardown -- --all
```

## Repository layout

```text
LazyFX/
├─ AGENTS.md  CLAUDE.md  README.md  .gitignore  skills-lock.json  .agents/
├─ package.json        # npm-workspaces root that runs dev, build, preview and typecheck in the storefront
├─ apps/
│  ├─ storefront/      # @lazyfx/storefront
│  │  ├─ src/pages/        index.astro (home), studio.astro (redirects to /)
│  │  ├─ src/layouts/      BaseLayout.astro (document shell, sprite, cursor ring)
│  │  ├─ src/components/studio/   current sections: navigation, curtain menu, plugin gallery,
│  │  │                           Product Manager, motion studies, footer
│  │  ├─ src/components/   earlier landing-page components, no longer used by the home page
│  │  ├─ src/data/         plugins.ts (plugin catalog), storefront.ts (copy and dialogs)
│  │  ├─ src/scripts/      GSAP setup and client behavior (gallery, manager, motion studies, sfx)
│  │  ├─ src/styles/       tokens, global and per-section CSS
│  │  └─ public/           fonts (with OFL notices), studio and plugin SVGs, favicon
│  └─ api/             # backend; spikes/keygen-ce has its own package.json, outside the workspaces
└─ docs/
   ├─ SPEC.md  PLAN.md  STATE.md  DECISIONS.md  GITHUB-WORKFLOW.md  FRONTEND-SKILLS.md  STUDIO-ITERATION.md
   ├─ design/          # DESIGN.md (design authority), MOTION.md, studio/
   └─ briefs/
```

`packages/shared/` will be added when the storefront and the API first share a type.

## Design

Storefront visuals and motion follow [docs/design/DESIGN.md](docs/design/DESIGN.md), [docs/design/studio/DESIGN.md](docs/design/studio/DESIGN.md) and [docs/design/MOTION.md](docs/design/MOTION.md). Motion uses GSAP (ScrollTrigger, Flip, SplitText) and CSS transitions, and every animation has a reduced-motion fallback. The earlier baseline storefront can be recovered at commit `8ca7932`.

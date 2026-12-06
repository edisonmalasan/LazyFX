---
name: gsap-skills
description: Router and mapper for the LazyFX GSAP animation and motion design skill pack. Use as the primary animation and motion reference for GSAP Core API, Timelines, ScrollTrigger, Plugins (Flip, Draggable, SplitText, Observer, ScrollTo, CustomEase, SVG), Utilities, Performance, React, and Astro/vanilla/other frameworks. Read only the specific sub-skill file(s) needed for your task.
---

# GSAP Skills Mapper

This skill is a lightweight router for the 8 official `greensock/gsap-skills` modules stored inside `.agents/skills/gsap-skills/`.

**Rule:** Read only the sub-skill file(s) relevant to the current task instead of loading all 8 at once.

## Skill Map

| Module | File | Read when working on |
| --- | --- | --- |
| **Core API** | [gsap-core/SKILL.md](gsap-core/SKILL.md) | `gsap.to()`, `from()`, `fromTo()`, `set()`, easing, duration, stagger, defaults, `gsap.matchMedia()` (responsive & `prefers-reduced-motion`) |
| **Timelines** | [gsap-timeline/SKILL.md](gsap-timeline/SKILL.md) | `gsap.timeline()`, sequencing, position parameter, labels, nested timelines, playback controls |
| **ScrollTrigger** | [gsap-scrolltrigger/SKILL.md](gsap-scrolltrigger/SKILL.md) | Scroll-driven animations, pinning, `scrub`, triggers, `ScrollTrigger.refresh()`, cleanup |
| **Plugins** | [gsap-plugins/SKILL.md](gsap-plugins/SKILL.md) | `Flip`, `Draggable`, `Inertia`, `Observer`, `ScrollToPlugin`, `ScrollSmoother`, `SplitText`, `ScrambleText`, `MorphSVG`, `DrawSVG`, `CustomEase`, `EasePack`, `GSDevTools` |
| **Utilities** | [gsap-utils/SKILL.md](gsap-utils/SKILL.md) | `gsap.utils` helpers (`clamp`, `mapRange`, `normalize`, `interpolate`, `random`, `snap`, `toArray`, `selector`, `wrap`, `pipe`) |
| **Performance** | [gsap-performance/SKILL.md](gsap-performance/SKILL.md) | 60fps animation, transforms over layout properties, `will-change`, batching, ScrollTrigger optimization |
| **React** | [gsap-react/SKILL.md](gsap-react/SKILL.md) | React `useGSAP()` hook, refs, `gsap.context()`, cleanup, SSR |
| **Other Frameworks** | [gsap-frameworks/SKILL.md](gsap-frameworks/SKILL.md) | Astro, vanilla JS, Vue, Svelte, Angular lifecycle hooks, scoped selectors, cleanup on unmount |

## Common LazyFX Combinations

- **Storefront entrance / micro-interactions:** `gsap-core/SKILL.md` + `gsap-performance/SKILL.md`
- **Multi-step UI choreography (Product Manager / demo transitions):** `gsap-timeline/SKILL.md` + `gsap-plugins/SKILL.md` (`Flip`, `CustomEase`)
- **Scroll-driven gallery / pinned sections:** `gsap-scrolltrigger/SKILL.md` + `gsap-timeline/SKILL.md` + `gsap-performance/SKILL.md`
- **Astro client scripts (`src/scripts/*.ts`):** `gsap-frameworks/SKILL.md` + `gsap-core/SKILL.md`

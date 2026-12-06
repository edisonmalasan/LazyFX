# State

Updated: 2026-12-06 · Branch: `design/motion-studio-review`

## Now

The approved redesigned LazyFX storefront (with the interactive Product Manager and motion gallery) has been promoted from `/studio/` to `/` and is being merged to `main` via PR. `/studio/` redirects to `/`. The previous baseline storefront remains recoverable at `8ca7932`.

## Done this session

- Promoted the approved studio redesign from `/studio/` to `/` (`src/pages/index.astro`, removing `noindex`) and converted `/studio/` (`src/pages/studio.astro`) into a redirect to `/`.
- Updated `DESIGN.md`, `docs/studio/DESIGN.md`, `README.md`, `docs/DECISIONS.md`, and `docs/STATE.md` to reflect promotion to `/` and approval for `main`.
- Verified `npm run typecheck` (0 errors/warnings) and `npm run build` (2 pages built cleanly).

## Next

1. Confirm compatibility, signed installation, and release details with the plugins lead before publication.
2. Clean up unused legacy storefront components if no longer needed after `main` verification.
3. Resolve open commercial decisions (hosting, pricing, licensing, sales channels, payments).

## Blockers

- Product release still depends on verified compatibility, signed installation, and publication approval.

## Open decisions

- Commercial product and audience, verified host versions, hosting, storage, pricing, licensing, sales channels, and payments.

# LazyFX API (`apps/api`)

Isolated backend service for LazyFX: customer accounts, purchase and ownership records, licensing, device activation, and download authorization. The Astro storefront (`LazyFX`) and the desktop Product Manager (`LazyFX-tools`) call this service over HTTPS.

## Boundary and layout

- **Separate deploy and secrets**: `apps/api` runs and deploys independently from the static Astro storefront. Astro pages and routes never import server code or secrets from `apps/api`.
- **Published HTTP contract**: Storefront and `LazyFX-tools` treat `apps/api` endpoints, auth flows, and error shapes as a versioned interface. Breaking changes are announced through the Chief of Staff before merge.
- **Zero privileged client secrets**: Neither the storefront nor `LazyFX-tools` holds Keygen admin/product tokens, database service keys, payment secrets, or storage write keys. Clients receive only user-scoped short-lived tokens or signed, scoped download URLs.
- **Monorepo layout**: `apps/api` lives alongside `apps/storefront` (`@lazyfx/storefront`, an npm workspace in root `package.json`). `apps/api/spikes/keygen-ce` keeps its own `package.json` outside root workspaces, and `packages/shared` will be added when the first shared type exists.

## Spikes

- [`spikes/keygen-ce/`](spikes/keygen-ce/README.md): Throwaway local proof of concept verifying self-hosted Keygen Community Edition for webhook-driven license provisioning, one-device node-locking, device transfer, offline signed machine files, and database + encryption-key backup/restore. Not production code and does not lock the API stack.

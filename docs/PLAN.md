# LazyFX business foundation plan

**Goal.** Give both leads a shared business brief and the local documentation they need to pick up work in their existing threads.

**Spec.** [LazyFX business foundation](SPEC.md). Part A was approved on 2026-12-01.

The storefront repo keeps the shared spec and plan. Each repo keeps its own instructions, state, and decision log. This phase uses Markdown and Git. Product selection, implementation, market research, and publication belong to later phases.

## LazyFX storefront lead

- [x] Adapt the Agent-Kit templates for `AGENTS.md`, `docs/STATE.md`, and `docs/DECISIONS.md`. Point each file to the shared spec. List the Web playbook and record that website and commerce choices are open.
- [x] Record responsibility for storefront listings, first-line support, and customer communications. Use a hypothetical install issue to check that the handoff sends only diagnostic details to the plugins lead and keeps the customer reply with the storefront lead.
- [x] Verify the Markdown references and run `git diff --cached --check`. Commit only foundation docs on `docs/business-foundation` and report the commit and check output.

## LazyFX-plugins lead

- [x] Adapt the Agent-Kit templates for `AGENTS.md`, `docs/STATE.md`, and `docs/DECISIONS.md`. Reference the shared spec in sibling `LazyFX`, using a path relative to each file. Record the portfolio model and independent product versioning. Leave host and technology choices open.
- [x] Record ownership of release artifacts and tested compatibility. Walk through a sample release with an unverified host or OS combination. Confirm the listing would label that combination unverified and that publication goes to the user for approval. Check that the discovery criteria cover demand, alternatives, delivery risks, and what remains to validate.
- [x] Verify the Markdown references and run `git diff --cached --check`. Commit only foundation docs on `docs/business-foundation` in this repo and report the commit and check output.

## Chief of Staff

- [x] Check both commits, the spec references, and both walkthroughs. Confirm the decision logs agree about ownership, the first product, and publication approval. Bring the result to the user in this thread.

Foundation commits were `bcbe680` in `LazyFX` and `16bb620` in `LazyFX-plugins`. The support walkthrough kept the reply with the storefront lead. The release walkthrough kept the untested system marked unverified and reserved publication approval for the user.

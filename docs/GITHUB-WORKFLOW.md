# GitHub workflow

The Chief of Staff coordinates both repository Leads and routes user decisions and approvals. The LazyFX Lead owns each task from triage through integration and any release. Existing Agent-Kit authorization applies to issue edits, other PR edits, deletions, merges, deployments, and publication.

## Triage and brief

- [ ] Use a GitHub issue for nontrivial, multi-step, cross-repo, or deferred work. Reuse an existing issue and record the owner, scope, acceptance criteria, status, and evidence there when authorized. A small change that fits one PR can use the PR alone. For a read-only or throwaway experiment, the Lead may record the reason, status, and evidence in a branch-only handoff. Durable changes destined for `main` require a PR.
- [ ] The Lead names the work branch, links the issue if used, and gives the worker acceptance criteria, verification commands, and the PR requirement. Branch from current `origin/main` unless an approved dependency requires another base. Use `type/[issue-]kebab-case` and Conventional Commits. Route application edits through Agent-Kit and keep one writer per checkout. Keep competitor names, product names, identifying links, and raw source materials out of briefs, issues, PRs, and repository artifacts.
- [ ] Never put secrets, real customer data, or real payment provider payloads in a brief, issue, or PR. Use clearly fake test data and point to untracked `.env` variables by name only.

## Implement and hand off

- [ ] The implementation worker runs the agreed checks (including `git status --short`, `git diff --cached --name-only`, `git diff --check`, and `git diff --cached --check` to confirm no secrets or `.env` files are staged), makes a Conventional Commit, runs `git push -u origin <branch>`, and compares `git ls-remote --heads origin refs/heads/<branch>` with local `HEAD`. The worker opens or updates the assigned PR when required and uses a draft for incomplete work. Include scope, check results, gaps, and the issue reference when used. Use a closing keyword only if the PR targets `main` and completes the entire issue. Use a plain issue reference for partial work. [GitHub issue linking](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)
- [ ] Return the PR URL, exact head SHA, check evidence, and limitations. Link the PR and any issue in T3 when its runtime calls for it. If push or PR creation fails, return the exact blocker and commit. The Lead preserves reviewed commits and completes the missing step when authorized. Worker handoff starts Lead review.

## Review and integrate

- [ ] The Lead personally reviews the diff and evidence, records the reviewed SHA and disposition, and tracks checks and findings in the PR. Route application revisions to the implementation worker. Review relevant changes after each revision and verify resolutions and required checks on the latest head. Record the Lead's review as a disposition when the author and reviewer share a GitHub identity. Never self-approve or present this as independent review.
- [ ] Route a fresh-context Auditor through Agent-Kit for security, auth, payments, webhooks, licensing, signing keys, download authorization, or material data or compatibility risk. Ask for findings against the exact PR head and a targeted recheck when a fix changes the audited risk.
- [ ] When the PR is ready, request specific user approval to merge through the Chief of Staff. After an authorized merge, verify the resulting commit on `origin/main` and the issue or task status. Confirm the branch is merged and has no dependents before requesting deletion permission. Record withheld steps as pending or blocked.

## Contract, maintain, and release

- [ ] Keep state, relevant decisions, and current docs accurate. Link the issue or PR from handoffs and cross-repo updates so progress has one record.
- [ ] Publish `apps/api/` contract changes (endpoints, auth flow, error shapes) to the storefront and tools leads through the Chief of Staff, and flag breaking changes before merge.
- [ ] Obtain explicit user approval through the Chief of Staff before creating external accounts, provisioning cloud resources, signing up with providers, or deploying. Record each deploy with the commit, environment, migrations run, and rollback step.
- [ ] For an approved release from verified `main`, manage version, changelog, tags, and release notes as applicable. Preserve the plugins lead's release record and LazyFX's customer-facing compatibility, release, and support guidance. Route publication approval through the Chief of Staff before publishing. [Business foundation](SPEC.md)

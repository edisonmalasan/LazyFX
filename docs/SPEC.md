# LazyFX business foundation

The user approved Part A on 2026-12-01 and selected **hardened** scope.

## Part A · Approved

### Outcome

LazyFX is an independent business that develops and sells its own Adobe After Effects and Premiere Pro plugins. It will build a portfolio of products and give customers one place to understand what each product does, check compatibility, and get help. The team will use market evidence to choose the first product.

### Audience and positioning

Start discovery with After Effects motion designers and Premiere Pro video editors who use Adobe tools regularly. Freelancers, independent creators, and small post-production teams are starting points for research. The first buyer segment and host application are open decisions.

The proposed brand promise is **practical plugins that take repetitive work out of editing and motion design**. Show the workflow before and after, state the versions and systems supported before purchase, and give buyers a clear way to install the product and get help. Use plain product names and demos based on actual workflows. Quantify time savings only when a repeatable comparison supports the claim.

### Repository ownership

`LazyFX` is the storefront repository and holds the shared foundation brief. `LazyFX-plugins` is the source and release repository for the full plugin portfolio.

| Owner | Responsibilities |
| --- | --- |
| `LazyFX` lead | Website, storefront, product pages, customer-facing compatibility and release information, and first-line support. Owns customer communication on install, purchase, and download issues. |
| `LazyFX-plugins` lead | Product research, feasibility, development, testing, packaging, distribution, and technical support escalations. Owns the tested compatibility record and release artifacts. Documents and versions each product independently within the shared repository. |
| Chief of Staff | Coordinates both leads, resolves ownership and sequencing issues, and brings product recommendations, blockers, and release decisions to the user in one thread. |
| User | Approves business direction, selection of the first product, and publication. |

### Release and compatibility

1. The plugins lead prepares the release record with the product name and version, exact Adobe host and version, operating system and architecture tested, evidence of passing checks, installation and update steps, download location, release notes, and known limitations. Test clean installation, the main workflow, and update or removal paths where applicable. List untested combinations as unverified.
2. The storefront lead checks the listing against the release record and verifies the customer journey in a test environment from product information through the intended purchase or access step, download, and installation help. Resolve discrepancies with the plugins lead before requesting approval.
3. The Chief of Staff brings the evidence and remaining risks to the user for publication approval. If a bad release reaches customers, the plugins lead identifies a known-good version or a safe workaround. The storefront lead coordinates the listing and customer notice with the Chief of Staff.

### Customer support

The storefront lead owns each customer conversation. Ask for the product version, Adobe host and version, OS and architecture, symptoms, and reproduction steps when relevant. Share only the diagnostic details the plugins lead needs. Keep customer media, license keys, payment details, and personal data out of repository records. The plugins lead returns a diagnosis, workaround, or fix status. The storefront lead follows up and updates installation or compatibility guidance when needed.

### How product discovery will work

The plugins lead will use the user's recommendations, existing plugin listings and demos, and community reports to identify recurring editing problems. For each candidate, record who has the problem, how often it occurs, what it costs in time or rework, and how people solve it today. Capture evidence of gaps in alternatives, signs people would pay, and the likely build, compatibility, and support effort. Cite sources, distinguish observations from assumptions, and record what would disprove the case. The Chief of Staff will present a shortlist and a recommendation for the user to approve.

### Foundation deliverables and open decisions

The foundation includes this shared brief and repo-specific `AGENTS.md`, `docs/STATE.md`, and `docs/DECISIONS.md` files. The brief lives with `LazyFX`. Each repo's local notes will point to it and cover that lead's work. The decision logs will record the approved portfolio direction, ownership, and scope alongside remaining questions.

The discovery phase will inform the first plugin, launch audience, host, and supported versions. Pricing, licensing, sales channels, payment providers, storefront design, and technical stacks belong to later decisions. Release readiness takes extra coordination across two repos, and every additional supported host or OS combination adds testing and support work.

### How done is judged

- **Given** either lead opens their repo notes, **when** they look up who owns a storefront, product, or support task, **then** they find the same assignment and a reference to this brief.
- **Given** a plugin release candidate in a tabletop check, **when** the storefront lead prepares the listing, **then** the tested compatibility, artifact version, and installation steps agree with the release record, and the user has a clear point to approve publication.
- **Given** a hypothetical install failure, **when** the storefront lead needs engineering help, **then** the plugins lead receives reproducible details and the storefront lead remains responsible for the customer reply.
- **Given** a discovery candidate, **when** the Chief of Staff considers recommending it, **then** the notes show who needs it, the evidence for demand, alternatives, delivery risk, and what still needs validation.

### Standards applied

- Use Given/When/Then for checks the leads can review. [Cucumber Gherkin reference](https://cucumber.io/docs/gherkin/reference/)
- Use Semantic Versioning for independently released products once each product defines what it promises users about compatibility. The release record carries the specific host and system combinations verified for that version. [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html)
- Use WCAG 2.2 AA when designing customer-facing product information, purchase flows, and support pages. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Check Adobe's host documentation during product discovery before committing to a plugin format or distribution route. [After Effects developer documentation](https://developer.adobe.com/after-effects/) · [Premiere Pro developer documentation](https://developer.adobe.com/premiere-pro/)

## Part B · Technical notes

- Use the Agent-Kit Web playbook for storefront planning. The plugin lead will select host-specific development and testing guidance once discovery identifies a feasible plugin format.
- Use a simple versioned release record alongside the corresponding product. The storefront can publish the customer-facing fields manually at first. Evaluate automation when release volume makes it worthwhile.
- The foundation checks use sample records and a support walkthrough. When commerce design starts, assess checkout, refunds, license handling, privacy, and payment security against the chosen provider and markets before implementation.

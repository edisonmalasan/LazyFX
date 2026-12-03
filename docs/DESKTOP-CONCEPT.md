# LazyFX desktop companion concept

The proposed desktop companion would give motion designers and editors a place to check a plugin’s release, compatibility, and installation instructions while they work. The website remains the product discovery and demo surface. Editing stays inside the Adobe host. This concept defines the screens, components, and states for design review. The product scope, platform support, and implementation are open decisions. [Business foundation](SPEC.md) · [LazyFX design system](../DESIGN.md)

## What to design first

| Order | Surface | Components and states | Ready for review when |
| --- | --- | --- | --- |
| 1 | Storefront product detail | Product summary, availability label, workflow evidence, primary action, compatibility preview | Someone arriving from the homepage can explain what LazyGrid does, see whether it is available, and find the right next step. |
| 2 | Storefront release and support | Compatibility table, release summary and history, installation steps, troubleshooting and contact paths | A customer can find the exact version and host combination or see that it is unverified. Help remains useful before any downloadable release is available. |
| 3 | Desktop companion design | Window shell, tool row and details, releases, compatibility, help, empty/offline/retry states | The same product can be traced from its details to a release or to help. The compact window still exposes the important facts and actions. |

Design product and version data as a shared record before adding another presentation. Each record needs a product identifier, release state, and release version when known. Each tested result belongs to an exact product version, Adobe host and version, OS and architecture. Installation steps, limitations, and a path to help belong to the same release. [Release and compatibility ownership](SPEC.md#release-and-compatibility)

## Desktop screens

| Screen | Primary job | Layout and components |
| --- | --- | --- |
| Tools | Pick a tool and understand its status | Sidebar for Tools, Releases, and Help. Tool list shows name, host, and availability. Selecting a row opens a detail pane with workflow evidence, availability, and compatibility. Start with a single LazyGrid entry. Add search only when the list makes browsing difficult. |
| Releases | Check what changed and which combinations were tested | Release list with date and version when verified. Keep the selected release’s notes, compatibility and known limitations together. Keep an unknown or stale release record visibly labelled. |
| Help | Follow installation steps or recover from a problem | Prerequisites, ordered instructions, troubleshooting, and a route to first-line support. A later diagnostic summary may contain product version, Adobe host/version, OS/architecture, symptoms, and reproduction steps. Let the customer review what they share. |

### Window and component behavior

- **Wide concept, 1280px.** Use a 208px sidebar, a tool list roughly 290px wide, and a flexible detail pane. Keep the selected product and its status at the top of the detail. Use 24px page spacing, 16px between related groups, and 8px inside compact groups as starting values for the prototype.
- **Compact concept, 840px.** Keep destination names visible in the app’s top navigation. Put the product list and details on successive views within the selected destination, with an explicit **Back to tools** action and preserved selection and scroll when returning. Verify that resizing keeps the current destination and does not bring an obscured control into the tab order. Treat both widths as design test points, with a minimum window size to be determined through testing.
- **Navigation and selection.** Use the OS window controls, menu conventions, and a predictable keyboard order. Give selected destinations and tool rows a visible state independent of color. Update the detail heading when selection changes and restore focus to the invoking row when leaving a compact detail view. Use visible button labels for common actions and tooltips for supplemental icon hints.
- **Compact visual language.** Keep Paper, Ink, and Acid from the storefront, with Acid reserved for selection or a primary action. Use platform text for dense controls and Dela Gothic One for sparse branding or page headings. Use 1px dividers and reserve 2px borders and hard shadows for primary actions or emphasis. Routine interaction stays immediate. Keep the marquee, cursor ring, and decorative hover motion on the storefront.
- **Feedback.** Put release or compatibility conditions next to the relevant item. Keep status and progress legible when motion is reduced. Preserve contrast in high-contrast modes and relayout with larger system text. [Apple macOS guidance](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos) · [Windows navigation guidance](https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

### States to design

| State | What the person sees | Next action |
| --- | --- | --- |
| LazyGrid in development | **In development** near the product name and **Compatibility not yet published** in its details. Installation and update controls are withheld. | View the workflow or open release status. |
| Published release | Version, publication date, release notes, and compatibility relevant to the exact host and system. Installation status is a separate field and remains unknown when there is no reliable signal. | Read installation guidance for that release. |
| Compatibility unverified or unsupported | Show the actual combination and explain whether testing is missing or the release record excludes it. | Choose another combination or open compatibility guidance. |
| No tools or releases | Keep the destination visible and state which content is missing. | Open the storefront or return to Tools. |
| Loading | Keep the destination and previous content identifiable. Show the status where content will appear and prevent duplicate requests. | Continue browsing other sections. |
| Offline or failed lookup | Identify the failed or offline lookup. If a saved record exists, show when it was last checked and label it as saved. Preserve selection through retry. | Retry or read available guidance. |
| Installation needs help | Show the release and the step that failed if known, along with a plain-language explanation. | Read recovery steps or contact support with a reviewed summary. |

## Review criteria

- **Given** an unreleased tool, **when** someone opens it from Tools, **then** availability is explicit, no install action is available, and release status is reachable.
- **Given** a published record for one tested configuration, **when** someone checks a different configuration without evidence, **then** it reads **Unverified** and the original release details stay available.
- **Given** a failed refresh with a saved record, **when** someone selects retry, **then** their selected tool stays selected and the saved record retains its date and label until fresh data is available.
- **Given** someone using only the keyboard, **when** they move between Tools, Releases, and Help or resize the window, **then** they can identify the active destination, read notices, and regain their position after returning from a detail view.

First evaluate the product-to-help path using the in-development state and a clearly marked sample release. Consider a desktop build only if those workflows benefit from a desktop surface. A real build would need a platform decision and verified release and installation evidence. Accounts, checkout, licensing, host detection, background updates, and any installer belong to separate product decisions.

# sanity-plugin-taxonomy-manager

Orientation for working in this repo (human or AI-assisted). User-facing install/usage lives in the
[README](README.md) and the docs site ([sanitytaxonomymanager.com](https://sanitytaxonomymanager.com),
built from [`docs/`](docs/)); the design rationale lives in [`docs/development/`](docs/development/).
This file is the "how we work here" summary.

## What this plugin is

A Sanity Studio plugin for building and maintaining [SKOS](https://www.w3.org/TR/skos-reference/)-compliant
taxonomies. It contributes two document types — `skosConcept` and `skosConceptScheme` — and a **Taxonomy**
structure tool with two views on a scheme: **Tree View**, which renders and edits its concept
hierarchy, and **Stats**, a read-only governance view showing each concept with a count of the
resources tagged with it ([ADR 0006](docs/development/decisions/0006-governance-view.md)). Two field input components,
`ReferenceHierarchyInput` and `ArrayHierarchyInput`, replace the default reference inputs with a hierarchy
browser — one internal `HierarchyInput` behind both, where a click adds, removes or replaces a term
([ADR 0007](docs/development/decisions/0007-hierarchy-input-selection.md)). **Auto Tag**, tagging with
dataset embeddings, is being built on `feat/embeddings-tagging`
([#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)); the old semantic
term recommendations it replaces were removed there
([#186](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/186)). The public API is
exactly **six exports**, pinned by [`src/index.test.ts`](src/index.test.ts).

## Architecture (preserve this shape)

Concentric layers: all logic in a pure core, Sanity coupling isolated in thin seams, components as a thin
shell. Full rationale in [ADR 0001](docs/development/decisions/0001-pure-core-data-port.md).

- **Pure core — `src/core/*`** (no React, Sanity Studio, or network; unit-tested directly): GROQ builders
  (`queries.ts`), id math (`ids.ts`, `createId.ts`), mutation planning (`mutations.ts`), filters and
  validation, tree transforms (`tree/`), and Auto Tag's tagger (`autoTag/`). **Logic lives here —
  extend the core, don't thread it into components.**
- **The data-port seam — [`src/core/ports.ts`](src/core/ports.ts)** (`TaxonomyDataPort`): the single
  interface for everything that touches Studio or the network — the live concept-tree query and the
  watches beside it, the insert picker's search, and concept mutations. Implemented by
  `seams/StudioDataAdapter`, reached via
  `seams/TaxonomyPortContext`. The adapter is the **default**, so production needs no provider; tests
  inject `test/FakeDataPort`.
- **Thin shell — `src/components/*`, `src/hooks/*`, `src/views/*`**: render the core's output and route
  interactions through the port. Don't reach for Studio clients/form values beyond the established seams.
- **Assembly:** `src/index.ts` (the six public exports), `src/structure.tsx` (the `'taxonomy'` tool +
  `createDefaultDocumentNode`).

Deliberately **not** behind the port (see ADR 0001): the reference-field filters (`helpers/`), the
input components' field writes (the form's own `inputProps.onChange`, never the client — ADR 0007), and
`views/ConceptUseView` (calls `useListeningQuery` directly).

## Development

- **`pnpm dev`** — runs the bundled dev Studio (`studio/`, Sanity 6, project `zw90ihi2` / `dev`); the
  plugin is served live from `src/` via Sanity's `vite.resolve.tsconfigPaths` option (in `sanity.cli.ts`),
  which reads the `paths` block in `studio/tsconfig.json` (HMR). Visual / behind-auth checks are the
  author's eyeball.
- **The gate before every commit:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint` — all green.
- **TDD is the default cadence.** The pure core makes most tests plain input→output with hand-built
  fixtures (no mocks). Component behavior is tested by injecting `test/FakeDataPort` (no Studio boot); the
  input components use a jsdom harness ([`test/inputHarness`](src/test/inputHarness.tsx)) that stubs the
  Studio hooks (`useClient` / `useFormValue` / `usePerspective`) + `FormField` and drives the seam through
  the fake. DOM tests cover interaction wiring (gating, config warnings, browse-only, the duplicate-term
  toast) — not visual correctness, which stays the author's eyeball check.
- **The studio is outside the gate** (eslint-ignored; not in typecheck/build/test). `pnpm --filter studio
  build` is the headless integration check.
- **`pnpm test:studio-install`** packs the plugin and installs it, with npm and with pnpm 10, into
  throwaway Studios across the `sanity` peer range (the 6.9.2 floor, the newest 6.x, Studio 7),
  asserting the plugin shares the Studio's own `@sanity/ui`, `@sanity/icons` and peers rather than
  nesting a copy of its own. Two copies mean two React contexts (`useToast` no-ops, theming falls
  back) — the failure that forced 6.0.0. No build step can see it, and a dev Studio structurally
  cannot either. It does not ask for one copy in the whole tree: Sanity's own dependencies carry
  copies of their own. It runs real installs, so it lives in CI (its own **Consumer install** job,
  which the release depends on) rather than the pre-commit gate. See
  [ADR 0004](docs/development/decisions/0004-sanity-ui-v4.md).
- **`@sanity/ui` is a regular dependency on `^4`, not a peer.** As a peer, pnpm 10 satisfied it with
  the `@sanity/ui` v5 alpha in Sanity's own tree, giving the plugin a different copy from its
  Studio's (#231). Only `sanity`, React and styled-components are peers. When Studio moves to another
  `@sanity/ui` major, move the range with it; the install test fails until you do.
- **Never import `@sanity/types`; lint refuses it in `src/`.** Studio types (`FieldDefinition`,
  `Reference`, `SanityDocument`, `SchemaType`) come from [`src/types.tsx`](src/types.tsx), derived from
  `sanity`'s own exports, so they are always the user's Studio's. A copy the plugin asks for can be
  another version: as a peer spanning Studio 6 and 7, npm installed 7.0.0 beside a Studio 6's own, and
  users' `defineField` output stopped matching `customConceptFields` (#216).
- **A new built-in field is an optional field.** Anyone may have a custom field of that name already, and
  two stop the Studio. Put it behind `optionalFields`, hidden until it's turned on or holds a value, and run
  custom fields through `replaceCustomFields` ([`core/optionalFields.ts`](src/core/optionalFields.ts)).
  [ADR 0009](docs/development/decisions/0009-optional-fields-and-mapping.md) has the detail.
- **Colors come from the theme, and none of them are where you would guess.** `color.selectable` is
  the palette Studio styles its current pane items from. `@sanity/ui` applies it only to a `Card`
  rendered `as="button"` or `as="a"`, and to `MenuItem` and `TreeItem`. The plugin's rows are bleed
  `Button`s, which draw `selected` in their own pale pressed colors, so `useSelectedStyle` applies
  the palette by hand. `Badge` wraps its children in a `Text` declaring
  `color: var(--card-fg-color)`, so set the *variable*, not `color`; never set an inline `boxShadow`
  on a control, which is how the focus ring is drawn; and the space scale is Fibonacci-ish —
  `paddingTop={5}` is 32px, not 20.
  [ADR 0006](docs/development/decisions/0006-governance-view.md) has the rest.
- **`@sanity/ui`'s `Tooltip` renders its content ahead of time, hidden, in a React `<Activity>`.** Tooltip
  text is in the DOM before any hover, so a test must assert it is *visible*, not present; and a clock read
  while rendering tooltip content is stale, so read it in a mount effect, which runs each time the tooltip
  opens. [ADR 0007](docs/development/decisions/0007-hierarchy-input-selection.md) has the detail. But it
  isn't there reliably for a trigger drawn later, and it never ties itself to its trigger: a label
  with a tooltip is AutoTag's `InfoLabel`, focusable, with a hidden description of its own (D77, D97).
- **GROQ claims get measured.** `explain=true` is readable: `Aggregate`/`Fetch` with the predicate in
  `Filter:` is pushed down, `Pipeline { Fetch → FilterStep }` is a scan. `^` inside a *top-level*
  filter has no scope to bind to and returns plausible, wrong numbers. System documents carry `_.**`
  ids, never `system.**`.
- Three non-obvious traps: the search GROQ parameter is `$searchQuery`, **not** `$query` (`query`
  is a reserved `@sanity/client` `QueryParams` key — a `$query` param fails typecheck cryptically); and
  reference-field `filter` functions must be **arity-1** (the inputs treat a zero-arity filter as
  misconfigured); and **`@sanity/ui` v4 / `@sanity/icons` v5 moved components off the root entry** —
  import `Tooltip` from `@sanity/ui/tooltip`, `useToast`/`ToastProvider` from `@sanity/ui/toast`, and
  each icon from its own subpath (`@sanity/icons/AddCircle`). Root imports are typed `never`. See
  [ADR 0002](docs/development/decisions/0002-semantic-recommendations.md) and
  [ADR 0004](docs/development/decisions/0004-sanity-ui-v4.md).

## Commits & releases (read before committing)

- **Conventional Commits**, enforced by **commitlint** (a `commit-msg` hook husky installs on
  `pnpm install`); `pre-commit` runs lint-staged (eslint + `tsc --noEmit`). **Body lines ≤100 chars.**
- **The commit type drives the release:** `fix:` → patch, `feat:` → minor, `feat!:` / `BREAKING CHANGE:`
  → major; `chore` / `docs` / `test` / `ci` / `refactor` → **no release**. Name commits accordingly.
- **Use `git commit -F <file>`, not `-m`,** for messages containing backticks (zsh eats backtick spans).
- **End the commit body with `Closes #N`** whenever a commit finishes an issue — not only the PR.
  The changelog is built from *commits*, so the closing keyword there is what renders the
  `closes [#N]` link on the entry, and it closes the issue whether or not a PR carries one.
  **`Refs #N` does neither** — it is not a closing keyword, and a commit carrying it ships a
  changelog line with no issue behind it. A PR that merges several commits wants the trailer on
  each, since each becomes its own line.
- **Releases are automated — never `npm publish` by hand.** Merging to `main` triggers **semantic-release**
  over OIDC trusted publishing: version bump, `CHANGELOG.md`, npm publish (with provenance), GitHub
  release. `CHANGELOG.md` is **generated — never hand-edit it.** Use **merge commits, never squash/rebase
  `main`** — semantic-release reads every commit to build the changelog and pick the version, and
  rebasing orphans the version tag. Setup + rationale: [ADR 0003](docs/development/decisions/0003-5.0.0-platform-modernization.md).
- **The changelog's title block is the one exception to that.** It is a matched pair with
  `changelogTitle` in [`release.config.cjs`](release.config.cjs): `@semantic-release/changelog`
  strips the old title only when the file starts with that exact string, and on a mismatch keeps
  the old one *and* prepends the new, leaving two title blocks interleaved with the entries. Change
  both together or neither. That config patches the Sanity preset rather than restating it, because
  `extends` cannot reach inside a plugin's options — semantic-release merges them as
  `{...rootOptions, ...pluginOptions}`, so the preset's own value always wins. It also un-hides
  `docs`, so documentation commits appear in release notes; they still cut no release on their own.
  Only those that change the README or a page of the docs site are listed: one that changes only
  `docs/development/`, this file or comments isn't.
- **A push to `beta` publishes too,** a prerelease under `@beta`, so never push one casually.
  Merges go one way, `main` → feature branch → `beta`, and `beta` is never merged into anything:
  [Beta releases](docs/development/beta-releases.md) has the steps and the reasons.

## Working on issues

GitHub Issues are the work queue (e.g.
[#93](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/93)). Loop: issue → branch
(`<type>/<issue#>-<slug>`) → implement (TDD, **`Closes #N`** in each commit body) → PR with
**`Closes #N`** in the body → merge commit.

**Assign every issue you open to the maintainer** (`gh issue create --assignee @me`). Automated
accounts sweep new public issues: #176 drew an outside PR 13 minutes after it was opened, while
its fix was already in progress. Assignment is the standard "taken" marker. It locks nothing, but
it is what well-behaved contributors check before starting.

Several fixes bound for one release go in **one PR**, not one each: the release workflow fires on
every push to `main`, so three merges are three published versions. Stack the branches, point the
last one at `main`, and let its PR carry every `Closes #N`.

## Layout

- **`src/core/`** — the pure, tested core (queries, ids, mutations, filters, validation, `tree/`,
  `autoTag/`, `activeConcept`, `usage`, `perspective`, `rowScaffolding`, and `ports.ts` — the
  data-port interface).
- **`src/seams/`** — `StudioDataAdapter` (default port impl) + `TaxonomyPortContext`.
- **`src/components/`, `src/hooks/`, `src/views/`** — the thin component shell.
- **`src/test/`** — `FakeDataPort`, `inputHarness`, `renderWithUi` (test infrastructure).
- **`studio/`** — bundled dev Studio (a pnpm workspace member).
- **[`demo/`](demo/README.md)** — the AutoTag demo packages, one Studio workspace each, and their `pnpm demo:*`
  tools. Outside the gate like the studio, not a workspace member, and never published. It has no
  `package.json` of its own, so `sanity exec` finds the plugin by name (as `dist/`); the dev server
  reads `src/`, through `demo/tsconfig.json`.
  **[`demo/site/`](demo/site/README.md)** is the exception: a Next.js site for readers, with its own
  `package.json`, workspace and lockfile. Install there, never from the root, or its dependencies reach the
  plugin's lockfile.
- **`docs/`** — user documentation site (Docsify). **[`docs/development/`](docs/development/)** —
  architecture + decision records (ADRs) for contributors and agents.

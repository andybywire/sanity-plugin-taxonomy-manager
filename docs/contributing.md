# Contributing

[filename](_includes/shields.md ':include')

<p class='large'>I welcome contributions, suggestions, and requests at all levels, from fixing a typo to improving the code to suggesting or proposing new functionality.<p>

## How to Contribute

However you'd like to contribute, check out the [project goals](/contributing?id=project-goals) and [design principles](/contributing?id=design-principles) below. These should give you a better sense of where help is most needed and of what kinds of features and improvements will make for a good fit.

Once you have a sense of the purpose and direction of this project, you might:

- **Contribute to the code**: Check out the [issues tab](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues) and pick up a feature or fix a bug, or propose an improvement to current functionality.
- **Contribute to the documentation**: This can be either by suggesting edits to the docs with a pull request, or by asking questions on the [repository discussions tab](https://github.com/andybywire/sanity-plugin-taxonomy-manager/discussions).
- **Ask questions or request features**: Not ready to fork a repo and make a PR? I'd love to hear your feedback and ideas all the same. head over to the [discussions tab](https://github.com/andybywire/sanity-plugin-taxonomy-manager/discussions) and ask a question, share an idea, or share an example of how you've used the plugin in your own Studio project.

<!-- Consider adding instructions for development: see for e.g. https://www.npmjs.com/package/sanity-plugin-order-documents/v/0.0.23 -->

## Project Goals

- Provide **tools** and **resources** for building, maintaining, and evolving standards compliant controlled vocabularies in Sanity Studio
- Provide **affordances** and **templates** for purposefully integrating and using those vocabularies with Sanity schemas in order to support connected, dynamic content
- Provide **workflows** and **utilities** for easily moving to more robust tooling when user needs outgrow what Sanity Studio can provide

## Design Principles

1. **Adhere to W3C SKOS Standards**  
   The Simple Knowledge Organization Systems (SKOS) is W3C specification and standard designed to support the creation and use of knowledge organization systems (KOS) such as thesauri, classification schemes, and taxonomies within the framework of the Semantic Web. These standards are stable and widely adopted in semantic web applications (such as knowledge graphs). By diligently adhering to the SKOS standard, the Taxonomy Manager plugin allows users to create KOSes that are interoperable with other semantic web standards and systems, and reusable across standards compliant applications.

1. **Actively Support Best Practices**  
   The SKOS model is powerful because it accommodates a wide variety of modeling and knowledge management needs. Many edge cases that are technically _correct_ in SKOS are in practice poor solutions for the most common needs. Where possible, Taxonomy Manager should provide guardrails and guidance to help users create the simplest, most effective structures for their needs.

1. **Easy to Adopt; Easy to Abandon**  
   Taxonomy Manager is intended to create a low barrier to entry for building interoperable, standards compliant taxonomies in Sanity Studio. It's goal is to help users start with a portable, semantically sound foundation. It does _not_ aspire to replace full featured standalone vocabulary management and integration tools. When a Sanity Studio user finds that their needs have outgrown what Taxonomy Manager can provide, the tool should make it as easy for them to migrate their work to another platform as it was to get started in the first place.

1. **Adhere to Industry Design Conventions**  
   Standalone taxonomy management and semantic web tools have several consistent design and navigation patterns, such as for navigating hierarchy trees, viewing concept details, and adding and deleting concepts. Where possible and in the best interest of users, Taxonomy Manager should endeavor to follow these conventions. This allows users familiar with these tools to orient themselves quickly, and introduces those new to taxonomy management tools conventions that will apply elsewhere. For examples, consider Graphite (Synaptica), Semaphore (MarkLogic), TopBraid Enterprise Data Governance (TopQuadrant), and PoolParty (Semantic Web Company)

1. **Adhere to Sanity Studio Design Conventions**  
   Taxonomy Manager is built from the ground up _for_ Sanity Studio. After the above considerations have been taken into account, all efforts should be made to use Sanity Studio's design system, tools, and components to make Taxonomy Manager feel like an integral part of the Studio experience. This applies to user interface, and to the substantial efforts Sanity has made to first class support of accessibility and usability.

## Development Setup

### Prerequisites

- **Node 22.12 or later** (the version the published package declares it supports)
- **pnpm** — the repo pins `pnpm@12.14.0` via `packageManager`, so Corepack will use the right version automatically
- Git

### Getting started

```bash
git clone https://github.com/andybywire/sanity-plugin-taxonomy-manager.git
cd sanity-plugin-taxonomy-manager
pnpm install
```

`pnpm install` also installs the Git hooks, so the first commit you make will be checked.

Two things you can run:

```bash
pnpm dev
```

The bundled development Studio in `studio/`, a workspace member. The plugin is served live from `src/`, so edits appear without a rebuild.

```bash
pnpm docs
```

This documentation site, with live reload.

### Before you commit

```bash
pnpm test && pnpm typecheck && pnpm build && pnpm lint
```

All four should pass. The pre-commit hook runs a subset of this — Prettier and ESLint over the files you changed, plus a project-wide `tsc --noEmit` — but it does not run the tests or the build, so run the full command yourself.

### Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/), enforced by commitlint when you commit. The type you choose decides what gets released:

- `fix:` → patch release
- `feat:` → minor release
- `feat!:`, or a `BREAKING CHANGE:` footer → major release
- `chore`, `docs`, `test`, `ci`, `refactor` → no release

If a commit closes an issue, put `Closes #123` in the commit body rather than only in the pull request. The changelog is generated from commits, so that is what links the entry to the issue.

## Code and Tests

### Project structure

The plugin is built as concentric layers, with all of the logic in a pure core and the Sanity coupling isolated in a thin seam:

- **`src/core/`** — the pure core: GROQ builders, identifier math, mutation planning, filters, validation, and tree transforms. No React, no Sanity Studio, no network.
- **`src/seams/`** — the only place that touches Studio or the network, behind the `TaxonomyDataPort` interface defined in `src/core/ports.ts`.
- **`src/components/`, `src/hooks/`, `src/views/`** — a thin shell that renders what the core produces and routes interactions through the port.
- **`src/helpers/`** — the reference-field filters (`schemeFilter`, `branchFilter`).
- **`src/test/`** — test infrastructure, described below.
- **`studio/`** — the bundled development Studio.
- **`docs/`** — this site. [`docs/development/`](https://github.com/andybywire/sanity-plugin-taxonomy-manager/tree/main/docs/development) holds the architecture notes and decision records.

The layering is the thing to preserve: new logic belongs in `src/core/`, where it can be tested as plain input and output, rather than threaded into a component.

### Tests

Tests run on [Vitest](https://vitest.dev/) in jsdom, alongside the source files they cover:

```bash
pnpm test        # once
pnpm test:watch  # on change
```

The core is tested directly, with hand-built fixtures and no mocks. Component behavior is tested by injecting `src/test/FakeDataPort.ts` in place of the real adapter, so tests never boot a Studio or reach the network. The field input components use the jsdom harness in `src/test/inputHarness.tsx`, which stubs the Studio hooks and drives the seam through the fake, and `src/test/renderWithUi.tsx` wraps a component in the `@sanity/ui` provider stack.

There is deliberately no mocking of the Sanity client. If you find yourself wanting to mock one, that is usually a sign the logic belongs in `src/core/` instead.

DOM tests cover interaction wiring, not visual correctness — jsdom has no layout engine, so appearance is checked by hand.

### Code quality

- TypeScript in strict mode
- ESLint, extending `@sanity/eslint-config-studio` (React and accessibility rules included)
- Prettier for everything except Markdown, which is formatted by hand

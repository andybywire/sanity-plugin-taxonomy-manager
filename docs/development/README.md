# Development docs

Design rationale and decision records for `sanity-plugin-taxonomy-manager`, for contributors and
AI-assisted development. Start with [CLAUDE.md](../../CLAUDE.md) (the "how we work here" summary); this
directory holds the deeper *why*. User-facing docs are the rest of [`docs/`](../) (the Docsify site at
[sanitytaxonomymanager.com](https://sanitytaxonomymanager.com)); these development docs live alongside it
but are kept out of the site navigation (`_navbar.md`).

## Planning

- [Feature backlog](feature-backlog.md) — what is planned after 6.2.0, in order, with the
  decisions already taken for each.
- [Embeddings-assisted tagging](embeddings-tagging/README.md) — the starting document for tagging
  at the scheme, concept and resource levels, with the research it rests on, the site's prototype
  and the v5 golden reference. Moved from the consulting site's repository on 2026-11-24.

## Releasing

- [Beta releases](beta-releases.md) — the checklist for publishing a beta under `@beta`, fixing a
  bad one, and going stable.

## Decision records

Architecture Decision Records — one per major architectural axis. Each captures the context, the decision
(with alternatives weighed), and the consequences.

- [0001 — Pure core behind a data-port seam](decisions/0001-pure-core-data-port.md)
- [0002 — Semantic recommendations via `text::semanticSimilarity`](decisions/0002-semantic-recommendations.md)
- [0003 — 5.0.0 platform modernization](decisions/0003-5.0.0-platform-modernization.md)
- [0004 — `@sanity/ui` v4 and the 6.0.0 peer floor](decisions/0004-sanity-ui-v4.md)
- [0005 — Hierarchy editing: the concept-mutation surface](decisions/0005-hierarchy-editing.md)
- [0006 — The governance ("Stats") view](decisions/0006-governance-view.md)
- [0007 — The hierarchy input: selection, the form's patch channel, one implementation](decisions/0007-hierarchy-input-selection.md)
- [0008 — Releases across the plugin: edits, markers and the version tooltip](decisions/0008-releases-across-the-plugin.md)
- [0009 — Optional fields, mapping properties, and what identifies a concept](decisions/0009-optional-fields-and-mapping.md)

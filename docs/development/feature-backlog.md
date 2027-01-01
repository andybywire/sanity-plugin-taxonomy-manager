# Feature backlog

What is planned, in order, with the reasoning behind the order and the decisions already taken.
First planned with the author on 2026-11-09/10, and reordered on 2026-12-31 after the
[standards review](standards-alignment/findings.md). This is a living document — when a feature
ships, move its decisions into an ADR and delete the entry.

Kept here rather than in `docs/` proper because it is contributor-facing: the Docsify site
navigation (`_navbar.md`) deliberately excludes this directory.

## The order

| # | Feature | Why here |
|---|---|---|
| 1 | **Checks** | Warnings for overlapping labels, `related` clashes, loops and duplicate identifiers, and labels unique within a scheme instead of the dataset. Import would otherwise create the cases these catch. |
| 2 | **Export** | A spreadsheet, JSON-LD and Turtle, with the scheme fields, the default language and `notation`. Before import, because it defines the format that import reads. |
| 3 | **Import** | A spreadsheet or RDF. A taxonomy can go to Google Sheets and come back with its tags undisturbed. #125 made it much cheaper: a bulk import is N `document.create`s plus scheme appends on the existing `conceptPlanEdits` path. |
| 4 | **Merge** | Only if the governance view, shipped in [ADR 0006](decisions/0006-governance-view.md), shows it is needed. It repoints every reference, re-parents children and retires a term — N documents the plugin does not hold. |

What each release holds, and what to settle before starting it, is in the
[standards alignment roadmap](standards-alignment/roadmap.md). The decisions behind 1 to 3 are in
[its decisions](standards-alignment/decisions.md).

**Shipped from this list:** the fixes in 6.5.4, then mapping
([ADR 0009](decisions/0009-optional-fields-and-mapping.md)).

**Changed on 2026-12-31.** CSV import was first, partly on the evidence of a community recipe that
Sanity has since retired. Export was JSON-LD only, because GROQ can't emit Turtle and a serializer
is a dependency (against #99). Writing Turtle turns out not to need one: the shape is fixed, and
the only hard part is escaping text. *Reading* it does, which is open until import.

**Dropped: the semantic-recommendations rework.** It was believed to still use a deprecated
embeddings API. It does not — [ADR 0002](decisions/0002-semantic-recommendations.md) *is* that
migration, and the code runs `score(text::semanticSimilarity($searchQuery))`, which is Sanity's
current replacement. All that remains is confirming the dev dataset has embeddings enabled. Note
these queries count against the organization's monthly semantic-search quota. *Since superseded:
the recommendations are removed in
[#186](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/186), and Auto Tag
([#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)) replaces them.*

## Incoming references — spiked, decided

Sanity shipped incoming references in Studio v5.8.0, within the plugin's `^6.9.2` peer floor.
**Neither native option can replace `ConceptUseView`:**

- `defineIncomingReferenceDecoration` is **`@beta`**, and it is a *form decoration* — it renders
  inline among the document's fields, not in a pane. Long lists of tagged content are exactly
  what should not be inline.
- The native inspector (document `⋯` menu) *is* a pane, but `sanity/structure` exports only
  `IncomingReferencesOptions` and `IncomingReferenceAction` — types, no component and no
  inspector handle. Opening it programmatically would mean internals, which
  [ADR 0005](decisions/0005-hierarchy-editing.md) warns against.

`ConceptUseView` is already the right shape: a sibling view on the document pane. It now shares
one content predicate with the governance rollup, so the two cannot disagree — see
[ADR 0006](decisions/0006-governance-view.md). Revisit if the decoration leaves beta *and* a
pane-level variant appears.

## Later — a "Health" panel

The distribution view explored during design (hero figure, usage curve, the long tail of unused
terms as a flat segment) belongs in a broader health panel rather than in the governance view.
The spec for what else belongs is the **qSKOS quality issue catalogue** —
<https://github.com/cmader/qSKOS/wiki/Quality-Issues> — orphan and loose concepts, `skos:broader`
cycles, disconnected clusters, missing or overlapping labels, omitted top concepts. Several the
plugin can already compute from the tree it holds. That is a stronger backbone than usage alone,
and it is something Contentful's native taxonomy does not offer.

**From Auto Tag: content the scheme doesn't cover** (measured 2026-12-11, D37). Documents that
match a scheme much less often than the rest are a strong Health signal. In an offline simulation
on the dev corpus's full matrix (36 concepts × 73 articles, no searches), articles about topics a
calibration hadn't seen matched about a third less often than the articles it had:

| | Good matches | Strong matches |
|---|---|---|
| A new kind of content, against the calibrated articles | 65–82% | 56–63% |
| Same-kind content (random halves, 5th–95th percentile) | 75–127% | 70–134% |

It points to a gap in the scheme, or to content outside its subject, **not to calibration**.
Recalibrating on the whole corpus moved the thresholds only from 0.37 / 0.45 to 0.36 / 0.43, so
the panel's recalibration advice (D37) rightly stays quiet. It can be computed for free from the
scores Auto Tag already keeps, each document's best 12 concepts, per document or per type.
Grouping documents by when they arrived needs a source records don't have: entries carry no
timestamp, and `_createdAt` under the drafts perspective is unmeasured. It joins the other Auto
Tag inputs the panel brief lists for Health: concepts with no matches, concepts skipped, concepts
whose text costs them results, documents left on their minimum tag, and drift.

**From AutoTag: concepts with no matches** (Andy, 2026-12-14). Concepts that no document matches,
even at the loosest strictness level, belong in Health rather than in the AutoTag panel. That isn't
necessarily a problem, and the panel has to say so. Some schemes have structural terms that
organize narrower ones and will rarely, if ever, tag a document directly. Showing the count with
that context means telling concepts with narrower terms apart from leaf concepts, where no match
more likely points to content the scheme expects but doesn't have, or to a definition or example
that doesn't say enough. It's free to compute from the scores AutoTag already keeps.

**This panel doesn't exist, and isn't part of the current slate of work.** The
[standards review](standards-alignment/decisions.md#9-validation) left these checks for it, because they
are worth seeing but not worth a warning while someone edits:

- labels that differ only in capitals, and one alternate label on two concepts
- two concepts in a scheme with the same exact match
- a top concept that has a broader one in its scheme
- concepts deeper than the tree draws
- concepts with no definition, or with no relations at all

It can also gather the warnings that Sanity's validation shows one concept at a time. Until it's
built, `sanity documents validate` is the way to check a whole dataset.

## Left open by the governance view

Shipped in [ADR 0006](decisions/0006-governance-view.md); these are the parts it deliberately did
not answer.

- **Reference density.** The query plan settles corpus size and term count — neither costs
  anything — but the batched fetch carries no projection, so density into one scheme is unmeasured.
  No density dataset was built: evaluate in use, and only build one if the view feels slow.
- **Branch rollup**, behind a per-row `⋯` → "show child counts". Two problems made it not worth
  the first iteration: it is hard to message concisely, and the number is ambiguous — for a
  document tagged with both `History` and `Classical History`, is the `History` total 2 or 1?
  Distinct is almost certainly what a steward means, and it is the harder of the two. Decide
  before building. A related gap the two-tone bar did *not* close: a wholly dead branch of eleven
  terms and a single dead leaf both render `0`, which is the largest cleanup opportunity in a
  taxonomy rendering as the smallest.
- **Sorting**, if it returns, should sort **within each branch** — ranking siblings without
  flattening, which is what loses the path and breaks the highlight.
- **Attributing a tag to a scheme or a field.** A tag records neither; counts are global. The
  better classification is by field rather than scheme, since a document could tag the same
  concept twice. Left until the view has been used enough to show where the need is.

## Also open

- **User documentation** for everything 6.2.0 shipped. Deliberately deferred so it is written
  from hands-on use rather than from the implementation; a structural sketch exists.
- **[#93](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/93)** — scope
  semantic recommendations to the branch. *Moot: the recommendations are removed in
  [#186](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/186), and Auto Tag
  ([#183](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/183)) replaces them.*
- **[#106](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/106)** — the
  published `exports` advertise a `source` condition. Not fixable with a `package.json` edit; see
  the issue for why `publishConfig.exports` is inert under `npm publish`.
- **[#130](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/130)** —
  auto-expand a collapsed branch when a drag hovers it.

## Left open by the standards review

Agreed or wanted, and not scheduled. The reasoning is in the
[decisions](standards-alignment/decisions.md).

- **Retired concepts:** a `deprecated` field and a `replacedBy` reference. The shape is agreed.
  AutoTag and both inputs have to respect it, so preferably after 7.0.0.
- **Languages.** Designed, for when a real multilingual taxonomy needs them. Only the default
  language setting comes sooner, with export.
- **Showing `related` from both sides.** It's stored on one concept, and the other never shows it.
- **Turning the new warnings into errors,** which needs a major.

## Left open by the input rework

Multi-tag and in-tree display shipped in [ADR 0007](decisions/0007-hierarchy-input-selection.md);
these are what it set aside.

- **A public `HierarchyInput`.** The one implementation behind both input components already
  reads the field's kind from its schema type, so publishing it is an export and documentation.
  Release it after the input rework ships; keep `ReferenceHierarchyInput` and
  `ArrayHierarchyInput` as thin aliases through a deprecation period of a few months; remove them
  in a major.
- **[#164](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/164)** — the Move
  dialog's candidates say `Select "X"` where `Move to "X"` says what the click does. The verb has
  to come from the dialog, since the public `TreeView` is a picker too.
- ~~**Releases, across the board.**~~ Shipped in
  [#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173); see
  [ADR 0008](decisions/0008-releases-across-the-plugin.md). What it left open is below.
- **Studio's own search box** above the browse button still offers draft-only terms on fields
  that are not `browseOnly`. Closing it means changing the filter `schemeFilter()` and
  `branchFilter()` hand to Studio, which reaches every field that uses them.

## Left open by the release pass

Release markers, the all-versions tooltip and release-aware edits shipped in
[ADR 0008](decisions/0008-releases-across-the-plugin.md); these are what it set aside.

- **A concept created and removed in the same release** leaves its version in the release, listed
  by no scheme, for the release to publish. The drafts view leaves a draft the same way. Removing a
  concept the release itself created could discard its version too.
- **A warning when a structural edit reshapes another scheme.** `broader` lives on the concept, so
  a move in one scheme moves the concept in every scheme that lists it. Worth weighing for tagging
  passes staged as releases, where that reach is least visible.
- **The tagging pass's two choices** (ADR 0008): which seed a document pulled into a release
  takes, and what the drafts view's Stats should say about tagging staged in a release.

# Auto Tag: direction

*Andy's brief and his answers to twenty design questions, 2026-12-05, recorded at the end of the
release pass ([#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173),
[ADR 0008](../decisions/0008-releases-across-the-plugin.md)). The feature is now called **Auto
Tag**. Where this differs from [`README.md`](README.md), the starting document of 2026-11-19,
this wins. The research behind both is in `research/`.*

## The feature

Tagging with Sanity's dataset embeddings, in three scenarios:

| Scenario | Where it starts | What it does |
|---|---|---|
| **1. Resource** | The field input's browse dialog, per field | Suggests concepts for one document's field; the author applies them |
| **2. Scheme** | An **Auto Tag** panel beside the scheme's Tree View and Stats | Tags a chosen set of content with the whole scheme, staged for review |
| **3. Concept** | An **Auto Tag** panel beside the concept's Tagged Resources | Finds the documents a new or changed concept describes, staged for review |

**Build order: 2, then 1, then 3.** Scenario 2 comes first because it calibrates: its full concept
× document matrix sets the floor and the bands that every other scenario reads. Scenario 1 will be
the one users meet most, but that need not decide the build order.

**v1 is assumed** to be the calibrated tagger in the pure core passing the golden v5 test, plus
Scenarios 2 and 1, with Scenario 3 in a later release. Andy didn't answer this one; confirm it.

**UI design follows the data.** Andy designs each scenario's interaction once the inputs and
validations it needs are clear. So an early deliverable is an inventory, per scenario, of what the
user must be asked, what must be checked first, and what is shown.

## Matching

- **Forward scoring decides.** One semantic search per concept, the concept as the query, on the
  anchored scale (README → "What the research established"). The research validated this over
  five rounds.
- **Body chunks build a shortlist,** and forward scoring decides among it. Chunks follow heading
  seams, split at paragraph breaks, pack short neighbors, and stay at or under 2,000 characters a
  query. A document's best concepts are ranked by its best chunk (D111; the research used the mean of
  its best two); the top ~15 are
  then scored forward, narrowed to the document. Reverse scores alone matched v5 on 9 of 37
  documents; the shortlist, scored forward, on 68 of 73.
- **Don't over-query.** A long body against a short vocabulary can cost more to shortlist than to
  score every concept forward, and won't do better. When the chunk queries plus the shortlist
  would cost at least as much as the concepts in play, skip the shortlist and score them all
  forward. Keep it a simple rule in the pure core, with a test.
- **Concept text: only `prefLabel` is required,** as it already is. The preferred set, in Andy's
  order: example, label, definition, scope note. Tagging must still work for a concept with only a
  label, with poorer results expected. A later **Scheme Health** panel will encourage richer
  definitions. (The research combined all four into a single query, where order may not matter;
  check whether it does.)
  *Superseded 2026-12-24 (`session-1-decisions.md`, D103): the scope note isn't matched on.*
- **Content fields are set in the field component's config,** defaulting to `body`. Forward
  scoring doesn't need them, since Sanity's index covers the whole document; the chunker does.

## Readiness checks

- **When the Auto Tag panel opens,** it lists the document types that have a field configured with
  the scheme's terms, and the fields themselves where a scheme serves more than one. The user
  chooses which to tag, for example with checkboxes for Posts, Articles and Product Descriptions.
- **A type that isn't in the embeddings index can't be selected,** and shows a configuration
  message instead.
  *Superseded 2026-12-07 (`session-1-decisions.md`, D19): a type the projection leaves out is
  still embedded, whole, so it stays selectable, with a warning.*
- **The same check reads each field's `Rule.max`,** so the tag limit comes from the field's own
  validation. Copying a value from one field to another is a job for the system, not the user.
- **Constraint to solve first: the check must not spend searches.** Every semantic search is a
  billed read. Find a way to learn which types are indexed, and with what projection, without
  running one. Open for the first session.

## Calibration, bands and match strength

- **The first scheme pass calibrates:** floor, and bands by percentile (about the top 15% and 5%
  of pairs, as in the research). If recommendations drift, re-running the whole scheme pass
  recalibrates.
- **Bands are visible, with sensible defaults.** Whether they're edited per scheme (Andy's lean)
  or project-wide in the plugin config is open. Explore it as the work gets there.
- **A consistent strength scale, not a percentage.** The raw numbers don't support "% match". A
  small vocabulary, such as **strong, good, weak**, mapped from the anchored scale, should read the
  same everywhere it appears: chips in the tree, the options, the review.

## Selection

- **Every rule is configurable,** with the research's values as defaults:
  - up to 3 tags at ≥ 0.45, then 3 more at ≥ 0.54
  - never a concept beside its own broader term; the more specific wins
  - at least one tag
  - author tags kept (but see "Author tags" below)
  - a removed tag is never proposed again *(replaced 2026-12-06: removal by hand records nothing,
    and an explicit Exclude mark says "don't propose this". See `session-1-decisions.md`, D13)*
- **Where they're set** follows the bands: per scheme (lean) or project-wide.
- **Field limits come from `Rule.max`** (see Readiness).
- **Single-reference fields get options:** replace an existing tag or not; and replace only with a
  strong match, or tag every field.

## Author tags, re-tagging and sticky tags

- **Re-tagging re-evaluates existing tags,** and a stronger match may bump one, visible in review.
- **Author tags come in two kinds,** and Auto Tag can't tell them apart from the data alone:
  - an author keeps a low-scoring tag because they're confident it belongs, which Auto Tag should
    not bump;
  - an author adds a tag because it showed a good match, which a stronger match found later (for
    instance after new terms are added) should replace.
- **So, a sticky mark.** An author can mark a tag sticky, and Auto Tag never bumps it. The
  affordance appears only where Auto Tag is enabled, probably in a custom component, and the mark
  lives in the concept's tracking record.
- **Over a field's limit (Scenario 3):** bump the lowest-scoring auto tag. Never a sticky one.

*Refined 2026-12-06 (`session-1-decisions.md`, D13): Auto Tag doesn't tell auto tags from author
tags at all. Sticky and an explicit Exclude are the only marks, each per document and field, both
visible and easy to undo.*

## Where scores live

- **A hidden, `liveEdit` document type the plugin ships, one record per concept,** holding:
  - the concept's query fingerprint and self-match score
  - each document's score, with a fingerprint of the document's text
  - decisions: excluded, added by hand, sticky

  Shaped for the plugin to read, not for people. A user may inspect it; no effort goes into making
  it friendly.
- **Not per field.** One taxonomy tagging two fields with different rules is rare and not good
  practice, and per-field records add complexity and brittleness. Revisit only if real use asks
  for it.
- **Courteous by default:** the type is registered only when Auto Tag is enabled in the plugin
  config, and records are created only when indexing runs. The type stays out of search,
  structure and the embeddings projection.
- **No score contract for front ends.** Auto Tag supplies tags. A ranker that wants scores, Andy's
  own included, re-runs the semantic query.
- **Reuse `core/listenerChunks`** and the adapter's chunked listening query
  ([#176](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/176)) for any watch
  keyed by many ids. A listener URL over 14,800 characters fails.

## Review and apply

- **Releases where they're available.** Content Releases is documented as a paid feature on
  certain Enterprise plans.
- **Without them, a plugin review screen:** proposed changes, accept or reject per document, with
  the document open in the adjacent pane, so review doesn't lose its context. It's also the home
  for Scenario 3's over-limit choices.
- **Andy is asking Sanity** whether a plugin may create releases or versions on plans without
  Releases (the dev project could through the API). Until that's answered, keep the apply step
  open to either target, and don't depend on it.
- **Seeding follows Releases:** a document's draft if it has one, else published. Write anyway;
  the history panel restores overwritten work.
  - **This differs from the plugin's structural edits,** which seed release versions from published
    through `document.edit` (ADR 0005 and 0008). Auto Tag needs its own write path when it creates
    a version. `sanity.action.document.version.create` is not idempotent (ADR 0005), so check for
    an existing version first.

## Cost

- **Show the estimated searches before every run,** cap a single run, and skip documents and
  concepts whose fingerprints haven't changed.
- **Overage is billed, not refused.** The research recorded the 1,000-a-month quota as "counted but
  not enforced"; in fact Andy was charged for the overage. Small, but it adds up and should be
  visible.
- **No quota dashboard.** Show what a run costs and don't waste searches; managing a project's
  overall usage is out of scope.

## Scenario 1, in the browse dialog

- **Per field,** at the point of work. Some fields, such as a Genre, need no suggestions at all.
- **Controls, when Auto Tag is enabled for the field** (details wait for the UI design):
  - **Generate recommendations,** when there are none
  - **Refresh recommendations,** when the fingerprint has changed
  - **Apply strong recommendations,** when there are some

## Removing the old suggestions

- **Remove them as a breaking change:** the `semanticSearch` prop on both input components,
  `useSemanticRecommendations`, `core/semanticRecommendations`, `core/tree/annotateRecommendations`,
  the port member and the fake's support for it.
  [ADR 0002](../decisions/0002-semantic-recommendations.md) is superseded.
- **Why:** they query from the document, uncalibrated, with `title` and `shortDescription` against
  the concepts' own embeddings, and they were never accurate. There's no evidence anyone uses them.
  (They already run on dataset embeddings, not the deprecated index; ADR 0002 moved them in
  5.0.0.)
- **Reuse a prop name only if it fits the new design.** None of the old work should become design
  debt.
- **Release:** removal and Auto Tag land together, so the feature branch's merge is one major.
  How that sits with the coming Studio 7 major is open.

## Phases, proposed

Each phase is several reviewable pieces; the plan will be revised as the work goes.

0. **Groundwork.** Merge `main` into the branch. A GitHub issue for the stream. Remove the old
   suggestions. A dev corpus with a vocabulary, and embeddings enabled on it with a projection.
1. **The pure tagger.** The anchored scale; bands and the strength scale; configurable selection
   with specificity, minimum, author and sticky tags, exclusions and limits; the golden v5 test.
   The heading-aware chunker and the over-query rule.
2. **Data and configuration.** The gated score-record type and its fingerprints; port members for
   the forward query, the chunk query and the records, each measured with `explain=true`; the
   readiness check that spends no searches; the field and plugin configuration; reading
   `Rule.max`.
3. **Scenario 2,** after Andy's UI design: the scheme's Auto Tag panel, type and field selection
   with readiness, the cost estimate, calibration, and staging through a Release or the review
   screen.
4. **Scenario 1,** after its UI design: the dialog's controls, strength chips in the tree, sticky
   tags.
5. **Scenario 3:** the concept's Auto Tag panel and over-limit bumps.
6. **Validation and docs:** the dev corpus checks calibration is reproducible; user docs; an ADR
   for the decisions as built. After it ships, Andy's site runs a full pass through a Release.

## Still open

- v1's scope (assumed above).
- Configuration per scheme or project-wide, for bands and selection rules.
- The strength scale's tiers and how they map from the anchored scale.
- Plugin-created releases on plans without Releases (Andy is asking Sanity).
- A readiness check that spends no searches.
- First parent or every parent, for polyhierarchy (README → "Open design questions").
- Timing against the Studio 7 major.

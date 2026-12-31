/**
 * Maximum hierarchy depth the builders recurse to. This is the single knob for
 * the depth cap — raising it later (if performance permits and use cases
 * warrant) is a one-line change. Kept at its long-standing value of 6.
 */
const MAX_TREE_DEPTH = 6

/**
 * #### Branch Builder
 * Recursive builder for successive branches of the concept hierarchy, down to
 * `MAX_TREE_DEPTH` levels deep.
 */
const branchBuilder = (level = 1): string | void => {
  let reference = '^.^.concepts[]._ref'
  let i = 1
  while (level > i) {
    reference = `^.${reference}`
    i++
  }
  if (level > MAX_TREE_DEPTH) {
    return ''
  }
  return `"childConcepts": *[_id in ${reference} && ^._id in broader[]._ref]|order(prefLabel)
     {
      "id": _id,
      "level": ${level},
      _originalId,
      _createdAt,
      _updatedAt,
      prefLabel,
      definition,
      example,
      scopeNote,
      ${branchBuilder(level + 1) || ''}
    }`
}

/**
 * #### Trunk Builder
 * Fetch the top concepts, their child concepts, and orphan concepts
 * and their child concepts.
 *
 * To get orphans:
 * - filter to concepts in this scheme only
 * - filter out concepts that reference a topConcept in this scheme as
 *   a broader term
 * - filter out concepts that reference other concepts in this scheme
 *   as a broader term
 *
 * A concept the scheme references but that doesn't exist yet comes back
 * separately, in `pendingTopConcepts` and `pendingConcepts`: a reference to a
 * missing concept that carries `_strengthenOnPublish`, with the template that
 * opens it. A concept opened from the Tree View isn't created until its first
 * edit, and the scheme references it from the start, so without these an
 * abandoned one would be a reference nobody can see. Studio's publish
 * strengthens every such reference, and one to a concept that was never
 * created would break the scheme's next publish
 * ([#179](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/179)).
 * The Tree View files them in as `[new concept]` rows
 * (`core/tree/pendingConcepts`). Measured against a literal on the dev
 * dataset: a missing reference with the mark is returned, with its template;
 * an existing one, and a missing one without the mark, are not.
 *
 * A reference whose concept has been deleted is dropped here, with
 * `defined(@->)`. A plain `concepts[]->` keeps a `null` in the array where the
 * document used to be, and every walk over the tree then reads through it —
 * which is not hypothetical: a concept is referenced weakly until it is
 * published, so deleting one the scheme still lists is an ordinary thing for an
 * editor to do, and it took the whole tool down. `core/tree/dropMissingConcepts`
 * closes the same hole on the way in.
 *
 * A scheme with no `topConcepts` field, or no `concepts` field, gets an empty
 * array rather than `null`, with `coalesce(…, [])`: adding a concept to one took
 * the Tree View down the same way (#228). Measured on the dev dataset: `[]` for
 * a scheme without the field; the same concepts, order and `isOrphan` for one
 * with it.
 *
 * Used in Hierarchy.tsx
 */
const PENDING_CONCEPT_PROJECTION =
  '[!defined(@->) && defined(_strengthenOnPublish)]{"id": _ref, "template": _strengthenOnPublish.template}'

export const trunkBuilder = (): string => {
  return `*[_id == $id][0] {
    _updatedAt,
    "pendingTopConcepts": topConcepts${PENDING_CONCEPT_PROJECTION},
    "pendingConcepts": concepts${PENDING_CONCEPT_PROJECTION},
    "topConcepts": coalesce(topConcepts, [])[defined(@->)]->|order(prefLabel) {
      "id": _id,
      "level": 0,
      _originalId,
      _createdAt,
      _updatedAt,
      prefLabel,
      definition,
      example,
      scopeNote,
      ${branchBuilder() || ''}
    },
    "concepts": coalesce(concepts, [])[defined(@->)]->|order(prefLabel) {
      "id": _id,
      "level": 0,
      "isOrphan": 
        coalesce(
          !array::intersects(
            broader[]._ref, (
              coalesce(^.concepts[]._ref, []) + coalesce(^.topConcepts[]._ref, [])
            )
          ),
        true),
      _originalId,
      _createdAt,
      _updatedAt,
      prefLabel,
      definition,
      example,
      scopeNote,
      ${branchBuilder() || ''}
    }
  }`
}

/**
 * #### Input Builder
 * Accept a branchId parameter, and filter to topConcepts and Concepts
 * in that branch only. Then call branchBuilder recursively — it will
 * only build terms in the scheme referenced by that concept.
 *
 * Deleted concepts are filtered out the same way `trunkBuilder` filters them.
 * The branch-scoped arm needs no filter: its predicate is false for a reference
 * that resolves to nothing, so the hole never opens. A missing field is an
 * empty array in both arms, as in `trunkBuilder` (#228).
 *
 * - trunkBuilder() is called in Hierarchy.tsx
 * - inputBuilder() is called in InputHierarchy.tsx
 */
export const inputBuilder = (): string => {
  return `
  select($branchId != null => 
    *[_id == $id][0] {
      _updatedAt,
      "concepts": coalesce(concepts, [])[$branchId in @->broader[]->.conceptId]->|order(prefLabel) {
        "id": _id,
        "level": 0,
        "isOrphan": true,
        _originalId,
        prefLabel,
        definition,
        example,
        scopeNote,
        ${branchBuilder() || ''}
      }
    },
    *[_id == $id][0] {
      _updatedAt,
      "topConcepts": coalesce(topConcepts, [])[defined(@->)]->|order(prefLabel){
        "id": _id,
        "level": 0,
        _originalId,
        prefLabel,
        definition,
        example,
        scopeNote,
        ${branchBuilder() || ''}
      }, 
      "concepts": coalesce(concepts, [])[defined(@->)]->|order(prefLabel){
        "id": _id,
        "level": 0,
        "isOrphan": 
          coalesce(
            !array::intersects(
              broader[]._ref, (
                coalesce(^.concepts[]._ref, []) + coalesce(^.topConcepts[]._ref, [])
              )
            ), 
          true),
        _originalId,
        prefLabel,
        definition,
        example,
        scopeNote,
        ${branchBuilder() || ''}
      }
    }
  )`
}

/**
 * #### Concept Versions Builder
 * Every version of the concepts on screen — published, draft, and in each
 * release — with each version's timestamps: what the Tree View's markers and
 * tooltip describe. Run under `raw`, since every version is the question and
 * any perspective would collapse them to one.
 *
 * **The shape was measured, against two others** (`explain=true`, dev dataset,
 * 24 concepts, 3 releases):
 *
 * - **This one** pushes the type and all three id clauses into one indexed
 *   `Fetch`: the concepts on screen by id, and every concept draft and version
 *   by path. Only the suffix test runs as a `FilterStep`, over what the paths
 *   fetched. Its cost follows how many concepts are drafted or in a release,
 *   not the size of the dataset.
 * - **An explicit list** of every candidate id (`$ids`, their drafts, and
 *   `versions.<release>.<id>` for each release) pushes down completely, and
 *   cannot be used. A listener's parameters ride in its URL, which
 *   `@sanity/client` caps at 14,800 characters ("Query too large for
 *   listener"); at about 41 encoded characters an id, the list fails with
 *   fifty concepts on screen across five releases.
 * - **Building that list in GROQ** from `$ids` and the release names is not
 *   folded into a constant: the plan scans every concept, and the result was
 *   wrong besides.
 *
 * So this sends `$ids` alone, as the usage watch does, and the adapter splits
 * it across as many listeners as the scheme needs (`chunkListenerIds`, #176).
 * An explicit list would multiply the ids, and with them the listeners, by the
 * number of releases.
 *
 * The suffix is the published id because the plugin's concept ids carry no
 * dots. A document id with a dot in it is private to Studio's own reads, and
 * the plugin never makes one.
 *
 * The listener cannot use the suffix test, so it listens a little wider: any
 * concept draft or version, and the published concepts on screen. A refetch it
 * did not need costs one cheap query; a mutation it missed would leave a
 * marker wrong.
 *
 * **An empty `$ids` is an off switch only because of the guard in front.**
 * The other id-scoped watches match `_id in $ids` alone, so an empty list
 * silences them by itself. This one matches drafts and versions by path too:
 * without the guard, an empty list would still fetch every concept draft and
 * version to filter them down to nothing, and its listener would wake on every
 * concept edit in the dataset. `count($ids) > 0` depends on the parameter
 * alone, and the planner folds it to a literal before it reaches the index:
 * measured, the fetch filter reads `false AND …` and returns nothing, and the
 * listen endpoint accepts the same guard.
 */
export const conceptVersionsBuilder = (): {fetch: string; listen: string} => ({
  fetch: `*[count($ids) > 0 && _type == "skosConcept"
    && (_id in $ids || _id in path("drafts.**") || _id in path("versions.**"))
    && (_id in $ids || string::split(_id, ".")[-1] in $ids)
  ]{_id, _createdAt, _updatedAt}`,
  listen: `*[count($ids) > 0 && _type == "skosConcept" && (_id in $ids || _id in path("drafts.**") || _id in path("versions.**"))]`,
})

/**
 * #### Draft Revisions Builder
 * Each of the given drafts' revision, by draft id, and a listener on the same
 * drafts (#299, D89): Tagged drafts follows an edit made in the next pane as it
 * happens. A draft published or discarded drops out of the answer. Read under
 * `raw`, as drafts are stored.
 */
export const draftRevisionsBuilder = (): {fetch: string; listen: string} => ({
  fetch: '*[_id in $ids]{_id, _rev}',
  listen: '*[_id in $ids]',
})

/**
 * #### Releases Builder
 * The active Content Releases, with what the Tree View needs to name, order
 * and draw them: title, type, and the dates Studio orders by.
 *
 * Active as Studio's `useActiveReleases` counts it: not archived and not
 * published. Agent bundles are left out — releases named `agent-…`, which
 * Studio keeps out of its version tooltip as well.
 *
 * Release documents are system documents (`_.releases.<name>`), read under
 * `raw`. The name is derived from the id in the core, by `releasesFromRows`.
 */
export const releasesBuilder = (): {fetch: string; listen: string} => ({
  fetch: `*[_type == "system.release"
    && !(state in ["archived", "published"])
    && !string::startsWith(_id, "_.releases.agent-")
  ]{
    _id,
    _createdAt,
    publishAt,
    "title": metadata.title,
    "releaseType": metadata.releaseType,
    "intendedPublishAt": metadata.intendedPublishAt
  }`,
  listen: `*[_type == "system.release"]`,
})

/**
 * #### Tagged Resource Filter
 * What counts as a resource tagged with a concept: any document that is
 * neither part of the taxonomy itself nor one of Sanity's own system
 * documents. The single predicate behind both the scheme-wide governance
 * rollup (`conceptUsageBuilder`) and the per-concept list in
 * `views/ConceptUseView`, which answer the same question at two scales and
 * must never disagree about what they are counting.
 *
 * Concepts and schemes are excluded so that `broader` and `related` links are
 * not mistaken for use: a term referenced only by its own narrower terms is
 * unused, and that is exactly what a steward is looking for.
 *
 * **System documents are excluded by `path("_.**")`, not `path("system.**")`.**
 * The usage-query spike recorded the latter, and it matches nothing: system
 * documents carry ids like `_.groups.administrator`, `_.releases.<name>` and
 * `_.schemas.<id>` — under `raw` and under a perspective alike. Measured
 * against the dev dataset, `path("system.**")` excluded 0 of the 14 present
 * and `path("_.**")` excluded all of them. Counts were right only because no
 * system document happened to reference a concept.
 *
 * Written as two `!=` comparisons rather than `!(_type in [...])` because
 * every clause here is then on Sanity's documented list of optimizable filter
 * expressions, and a `count()` is optimizable only when its interior is
 * *completely* optimizable. Both forms were measured to push down to the index
 * today; only this one is documented to.
 */
export const TAGGED_RESOURCE_FILTER =
  '_type != "skosConcept" && _type != "skosConceptScheme" && !(_id in path("_.**"))'

/**
 * #### Concept Usage Builder
 * How many resources are tagged with each of the given concepts — the
 * governance view's rollup.
 *
 * Scoped to `$ids`, the ids the tree is already showing. An empty list is the
 * off switch: the adapter opens no listener for it, and the query would match
 * nothing if it did.
 *
 * Run under the perspective the tree is rendering, which is what makes the
 * count simple. A perspective already collapses each document to one
 * normalized id, so there is no `array::unique` and no id reconciliation —
 * the complications the `raw` version of this query needed.
 *
 * The projection is the id and the count and nothing else; the tree supplies
 * every label the view draws.
 *
 * On the shape of the count: the planner does **not** run one subquery per
 * term. It unions every id in `$ids` and runs a single indexed fetch, bucketed
 * per term (`HashBatchStep` over `unionFlat`), so term count is cheap and
 * dataset growth does not affect an optimized filter. What is not yet known is
 * how this behaves as reference *density* into one scheme rises: that batched
 * fetch carries no projection, so it appears to materialize matching
 * documents. Projecting `._id` on the inner count does not change the plan.
 */
export const conceptUsageBuilder = (): {fetch: string; listen: string} => ({
  fetch: `*[_type == "skosConcept" && _id in $ids]{
      "id": _id,
      "uses": count(*[${TAGGED_RESOURCE_FILTER} && references(^._id)])
    }`,
  // Narrowed to documents that tag one of these concepts, rather than to every
  // content document, so an unrelated edit does not refetch the rollup. This
  // follows the pattern `ConceptUseView` already ships.
  //
  // The open question was whether a listener scoped this way also fires when a
  // document *stops* matching — a tag being removed, which is the decrement a
  // steward most needs to see. **Observed in the Studio on 2026-11-11: it
  // does.** Counts move in both directions as tags are added and removed
  // elsewhere. Recorded rather than reasoned about, per ADR 0005: the id math
  // said this was doubtful and the dataset says otherwise.
  listen: `*[${TAGGED_RESOURCE_FILTER} && references($ids)]`,
})

/**
 * #### Concept Use Builder
 * The resources tagged with one concept, for `views/ConceptUseView` — the
 * per-concept list the governance rollup aggregates.
 *
 * The same `TAGGED_RESOURCE_FILTER` as `conceptUsageBuilder`, which is the
 * whole point: the two answer one question at two scales, and a steward who
 * opens a term showing 12 and counts 11 rows has no reason to trust either
 * number again. Sharing the predicate is what makes that impossible rather
 * than merely unlikely.
 *
 * Projects what `Preview` needs to render a row and nothing more.
 *
 * The view stays outside the data port (see ADR 0001) and calls
 * `useListeningQuery` itself; only the GROQ is shared.
 */
export const conceptUseBuilder = (): string =>
  `*[${TAGGED_RESOURCE_FILTER} && references($refId)]{_id,_type,title}`

/**
 * How many candidates the insert picker fetches.
 *
 * This is a browse list as much as a search one — an empty query lists what is
 * available rather than nothing — so the cap has to be big enough to be worth
 * scrolling. 147 named concepts sat outside one scheme in the dev dataset, and
 * each row is three short fields, so a hundred costs almost nothing. Past the
 * cap, typing narrows.
 */
export const CONCEPT_SEARCH_LIMIT = 100

/**
 * #### Concept Search Builder
 * Concepts that are *not* members of a scheme, matched by preferred label, for
 * the "insert an existing concept" picker.
 *
 * Run under the drafts perspective, where `_id` comes back normalized to the
 * published id — so the scheme's own published references can be passed
 * straight in as `$excludeIds` with no draft/published reconciliation.
 *
 * The parameter is `$searchQuery`, never `$query`: `query` is a reserved
 * `@sanity/client` `QueryParams` key and fails typecheck cryptically.
 *
 * GROQ `match` is word-based, so "co" matches "A wee childe concept" as well as
 * "Collection". That is ordinary typeahead behavior rather than a prefix match
 * on the whole label. A `$searchQuery` of `*` matches everything, which is how
 * the picker lists what is available before anything is typed.
 *
 * Concepts with no preferred label are left out. They exist — nine of them in
 * the dev dataset — and they sort first, so without this the browse list opens
 * on a run of blank rows that identify nothing.
 *
 * `$allowBroaderInScheme` is false only when picking a **top** concept. SKOS
 * says a top concept has no broader term within its own scheme, so a candidate
 * holding one is not eligible — a broader term in some *other* scheme is fine,
 * and still eligible. Everywhere else the flag is true and the predicate costs
 * nothing: 142 of 147 candidates survived it against one scheme in the dev
 * dataset.
 */
export const conceptSearchBuilder = (): string => {
  return `*[_type == "skosConcept"
    && !(_id in $excludeIds)
    && defined(prefLabel) && prefLabel != ""
    && ($allowBroaderInScheme || !array::intersects(coalesce(broader[]._ref, []), $excludeIds))
    && prefLabel match $searchQuery]
    | order(prefLabel) [0...${CONCEPT_SEARCH_LIMIT}] {
      "id": _id,
      _originalId,
      prefLabel,
      "broaderRefs": broader[]._ref
    }`
}

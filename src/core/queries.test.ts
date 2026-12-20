import {describe, expect, it} from 'vitest'

import {
  CONCEPT_SEARCH_LIMIT,
  conceptSearchBuilder,
  conceptUseBuilder,
  conceptUsageBuilder,
  conceptVersionsBuilder,
  draftRevisionsBuilder,
  inputBuilder,
  releasesBuilder,
  TAGGED_RESOURCE_FILTER,
  trunkBuilder,
} from './queries'

// Characterization tests: pin the exact GROQ the builders emit today so the
// Stage 3 extraction into core/ (and making the depth cap configurable) cannot
// silently change behavior. The full strings are snapshotted; the structural
// assertions document the load-bearing parts.

describe('trunkBuilder', () => {
  const query = trunkBuilder()

  it('matches the characterized GROQ output', () => {
    expect(query).toMatchSnapshot()
  })

  // The Tree View's tooltip dates each version the way Studio does. Under the
  // drafts perspective these are the draft's when there is one, and the
  // published document's otherwise.
  it("projects every concept's creation and last-edit times, at every depth", () => {
    const concepts = (query.match(/_originalId,/g) ?? []).length
    expect(concepts).toBeGreaterThan(2)
    expect((query.match(/_createdAt,/g) ?? []).length).toBe(concepts)
    // One more `_updatedAt`: the scheme's own, at the top.
    expect((query.match(/_updatedAt,/g) ?? []).length).toBe(concepts + 1)
  })

  it('selects the scheme by $id and projects topConcepts + concepts, ordered by prefLabel', () => {
    expect(query).toContain('*[_id == $id][0]')
    expect(query).toContain(
      '"topConcepts": coalesce(topConcepts, [])[defined(@->)]->|order(prefLabel)',
    )
    expect(query).toContain('"concepts": coalesce(concepts, [])[defined(@->)]->|order(prefLabel)')
  })

  // A scheme with no `topConcepts` field, or no `concepts` field, would come
  // back with that array as null, and adding a concept to one took the Tree
  // View down (#228). Measured on the dev dataset: an empty array instead, and
  // no change to a scheme that has the field.
  it('returns an empty array for a missing topConcepts or concepts field', () => {
    expect(query).not.toMatch(/"topConcepts": topConcepts\[/)
    expect(query).not.toMatch(/"concepts": concepts\[/)
  })

  it('skips references whose concept has been deleted', () => {
    // A bare `concepts[]->` keeps a null where the deleted document was, and
    // the walks over the tree read through it. See `dropMissingConcepts`.
    expect(query).not.toContain('concepts[]->')
  })

  // A concept opened from the Tree View doesn't exist until its first edit,
  // and the scheme references it from the start. The Tree View shows it, so a
  // concept opened and abandoned can still be found and removed: Studio's
  // publish strengthens every `_strengthenOnPublish` reference, and one to a
  // concept that was never created would break the scheme's next publish
  // (#179). A missing reference without the mark keeps today's silent drop.
  it('returns references to concepts not yet created, with the template that opens them', () => {
    const pending =
      '[!defined(@->) && defined(_strengthenOnPublish)]{"id": _ref, "template": _strengthenOnPublish.template}'
    expect(query).toContain(`"pendingTopConcepts": topConcepts${pending}`)
    expect(query).toContain(`"pendingConcepts": concepts${pending}`)
  })

  it('computes isOrphan via array::intersects of broader refs against the scheme refs', () => {
    expect(query).toContain('"isOrphan":')
    expect(query).toContain('array::intersects')
  })

  it('recurses childConcepts to a depth cap of 6 levels', () => {
    expect(query).toContain('"level": 6')
    expect(query).not.toContain('"level": 7')
  })
})

describe('inputBuilder', () => {
  const query = inputBuilder()

  it('matches the characterized GROQ output', () => {
    expect(query).toMatchSnapshot()
  })

  // A concept not yet created can't be tagged with, so the input's tree never
  // shows one.
  it('leaves concepts not yet created out', () => {
    expect(query).not.toContain('pending')
  })

  it('branches on the presence of $branchId via select()', () => {
    expect(query).toContain('select($branchId != null =>')
    expect(query).toContain('$branchId in @->broader[]->.conceptId')
  })

  // As in the trunk (#228): a missing field is an empty array, in both arms.
  it('returns an empty array for a missing topConcepts or concepts field', () => {
    expect(query).toContain('"topConcepts": coalesce(topConcepts, [])[defined(@->)]->')
    expect(query).toContain('"concepts": coalesce(concepts, [])[defined(@->)]->')
    expect(query).toContain('"concepts": coalesce(concepts, [])[$branchId in')
    expect(query).not.toMatch(/"(topConcepts|concepts)": ?(topConcepts|concepts)\[/)
  })

  it('skips references whose concept has been deleted', () => {
    // The branch-scoped arm needs no filter: its predicate is already false for
    // a reference that resolves to nothing.
    expect(query).not.toContain('concepts[]->')
  })

  it('recurses childConcepts to a depth cap of 6 levels', () => {
    expect(query).toContain('"level": 6')
    expect(query).not.toContain('"level": 7')
  })
})

describe('conceptSearchBuilder', () => {
  const query = conceptSearchBuilder()

  it('excludes the scheme’s existing members', () => {
    expect(query).toContain('!(_id in $excludeIds)')
  })

  it('names the search parameter $searchQuery, not the reserved $query', () => {
    expect(query).toContain('prefLabel match $searchQuery')
    expect(query).not.toMatch(/\$query\b/)
  })

  it('orders by prefLabel and slices to the search limit', () => {
    expect(query).toContain('| order(prefLabel)')
    expect(query).toContain(`[0...${CONCEPT_SEARCH_LIMIT}]`)
  })

  it('projects only what the picker renders and the plan needs', () => {
    expect(query).toContain('"id": _id')
    expect(query).toContain('_originalId')
    expect(query).toContain('prefLabel')
    expect(query).not.toContain('childConcepts')
  })
})

describe('conceptSearchBuilder — browse list', () => {
  const query = conceptSearchBuilder()

  it('leaves out concepts with no preferred label, which sort first and name nothing', () => {
    expect(query).toContain('defined(prefLabel) && prefLabel != ""')
  })

  it('caps the list high enough to browse, not just to typeahead', () => {
    expect(CONCEPT_SEARCH_LIMIT).toBeGreaterThanOrEqual(100)
  })
})

describe('TAGGED_RESOURCE_FILTER', () => {
  it('counts neither concepts nor schemes, so broader/related links are not "use"', () => {
    expect(TAGGED_RESOURCE_FILTER).toContain('_type != "skosConcept"')
    expect(TAGGED_RESOURCE_FILTER).toContain('_type != "skosConceptScheme"')
  })

  // Pinning the mechanism of a bug no build step can see. The usage-query
  // spike excluded system documents with `path("system.**")`, which matches
  // nothing: system documents carry ids under `_.**` — `_.groups.administrator`,
  // `_.releases.<name>`, `_.schemas.<id>` — under `raw` and under a perspective
  // alike. Measured against zw90ihi2/dev: `path("system.**")` returned 0 of
  // them, `path("_.**")` returned all 14. Nothing was miscounted only because
  // no system document happened to reference a concept.
  it('excludes system documents by the id prefix they actually carry', () => {
    expect(TAGGED_RESOURCE_FILTER).toContain('path("_.**")')
    expect(TAGGED_RESOURCE_FILTER).not.toContain('path("system.**")')
  })

  // Every clause is on Sanity's documented list of optimizable filter
  // expressions, so the whole predicate pushes down to the index instead of
  // over-fetching. `_type in [...]` was measured to push down too, but it is
  // not on that list, and `count()` is optimizable only if its interior is
  // *completely* optimizable — so the documented form is the one worth keeping.
  it('uses the documented-optimizable != form rather than `_type in [...]`', () => {
    expect(TAGGED_RESOURCE_FILTER).not.toContain('_type in [')
  })
})

describe('conceptVersionsBuilder', () => {
  const {fetch, listen} = conceptVersionsBuilder()

  it('matches the characterized GROQ output', () => {
    expect(fetch).toMatchSnapshot()
    expect(listen).toMatchSnapshot()
  })

  // Measured with explain=true: the type and the three id clauses push down
  // into one indexed Fetch, and only the suffix test runs as a FilterStep,
  // over the concept drafts and versions the paths fetched.
  it('fetches drafts and release versions by path, and narrows them to the ids on screen', () => {
    expect(fetch).toContain('_id in path("drafts.**")')
    expect(fetch).toContain('_id in path("versions.**")')
    expect(fetch).toContain('string::split(_id, ".")[-1] in $ids')
  })

  // Drafts and versions are matched by path, so an empty `$ids` does not
  // silence this query by itself as it does the other id-scoped watches.
  it('matches nothing, fetching or listening, when it is asked about nothing', () => {
    expect(fetch.startsWith('*[count($ids) > 0 && ')).toBe(true)
    expect(listen.startsWith('*[count($ids) > 0 && ')).toBe(true)
  })

  it('projects each version’s id and timestamps, and nothing else', () => {
    expect(fetch).toMatch(/\{_id, _createdAt, _updatedAt\}$/)
  })

  // A listener's parameters ride in its URL, which @sanity/client caps at
  // 14,800 characters. An explicit list of every draft and version id would
  // multiply the tree's ids by two plus the number of releases.
  it('takes $ids as its only parameter, so the listener URL grows with the tree alone', () => {
    const params = new Set([...`${fetch} ${listen}`.matchAll(/\$\w+/g)].map(([param]) => param))
    expect([...params]).toEqual(['$ids'])
  })
})

describe('releasesBuilder', () => {
  const {fetch, listen} = releasesBuilder()

  it('matches the characterized GROQ output', () => {
    expect(fetch).toMatchSnapshot()
    expect(listen).toMatchSnapshot()
  })

  // Studio's `useActiveReleases`: archived and published releases are gone.
  it('reads active releases only', () => {
    expect(fetch).toContain('_type == "system.release"')
    expect(fetch).toContain('!(state in ["archived", "published"])')
  })

  // Studio leaves agent bundles out of its version tooltip.
  it('leaves agent bundles out', () => {
    expect(fetch).toContain('!string::startsWith(_id, "_.releases.agent-")')
  })

  it('flattens the metadata the tooltip and markers read', () => {
    for (const field of ['"title": metadata.title', '"releaseType": metadata.releaseType']) {
      expect(fetch).toContain(field)
    }
    expect(fetch).toContain('"intendedPublishAt": metadata.intendedPublishAt')
    expect(fetch).toContain('publishAt')
  })
})

describe('conceptUsageBuilder', () => {
  const {fetch, listen} = conceptUsageBuilder()

  it('matches the characterized GROQ output', () => {
    expect(fetch).toMatchSnapshot()
    expect(listen).toMatchSnapshot()
  })

  it('scopes the terms to the ids the tree is showing', () => {
    expect(fetch).toContain('_type == "skosConcept" && _id in $ids')
  })

  it('counts with references(^._id), the form the query planner optimizes', () => {
    expect(fetch).toContain('count(')
    expect(fetch).toContain('references(^._id)')
  })

  it('shares one content predicate with ConceptUseView, so the two cannot disagree', () => {
    expect(fetch).toContain(TAGGED_RESOURCE_FILTER)
  })

  it('projects only the id and the count — the tree already holds the labels', () => {
    expect(fetch).toContain('"id": _id')
    expect(fetch).toContain('"uses":')
    expect(fetch).not.toContain('prefLabel')
    expect(fetch).not.toContain('childConcepts')
  })

  it('wakes only for documents that tag one of these concepts', () => {
    expect(listen).toContain('references($ids)')
    expect(listen).toContain(TAGGED_RESOURCE_FILTER)
  })
})

describe('conceptUseBuilder', () => {
  const query = conceptUseBuilder()

  it('matches the characterized GROQ output', () => {
    expect(query).toMatchSnapshot()
  })

  it('scopes to the one concept by $refId', () => {
    expect(query).toContain('references($refId)')
  })

  it('projects what Preview renders and nothing more', () => {
    expect(query).toContain('{_id,_type,title}')
  })
})

describe('the rollup and the per-concept list agree', () => {
  // A steward who opens a term showing 12 and counts 11 rows has no reason to
  // trust either number again. Sharing one predicate makes that impossible
  // rather than merely unlikely, so the agreement is asserted directly.
  it('count what the same predicate counts', () => {
    expect(conceptUsageBuilder().fetch).toContain(TAGGED_RESOURCE_FILTER)
    expect(conceptUseBuilder()).toContain(TAGGED_RESOURCE_FILTER)
  })

  it('neither carries a predicate of its own', () => {
    for (const query of [conceptUsageBuilder().fetch, conceptUseBuilder()]) {
      expect(query).not.toContain('_type in [')
      expect(query).not.toContain('path("system.**")')
    }
  })
})

// #299, D89: Tagged drafts follows edits made in the next pane as they happen.
describe('draftRevisionsBuilder', () => {
  const {fetch, listen} = draftRevisionsBuilder()

  it('reads each draft by id, with its revision, and listens to the same drafts', () => {
    expect(fetch).toBe('*[_id in $ids]{_id, _rev}')
    expect(listen).toBe('*[_id in $ids]')
  })
})

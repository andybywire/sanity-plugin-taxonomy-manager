/**
 * #### Vocabulary
 * A scheme's concepts, linked to one another. Broader and narrower are read from `broader` alone,
 * and `related` both ways, so it holds even where only one side was stored. A reference to a
 * concept that isn't there, as when one is unpublished, is dropped rather than shown broken.
 */

/** A concept as the dataset has it. Any of the lists may be missing. */
export type RawConcept = {
  _id: string
  conceptId: string
  prefLabel: string
  baseIri?: string | null
  altLabel?: string[] | null
  hiddenLabel?: string[] | null
  definition?: string | null
  broader?: string[] | null
  related?: string[] | null
  exactMatch?: string[] | null
}

export type RawScheme = {
  _id: string
  schemeId: string
  title: string
  baseIri?: string | null
  topConcepts?: string[] | null
}

export type Concept = {
  id: string
  /** The last part of its address on the site. */
  slug: string
  conceptId: string
  /** Its identifier for other systems: the vocabulary's base IRI and the concept's own id. */
  iri: string
  label: string
  altLabels: string[]
  /** For matching a search only. **Never displayed:** they hold misspellings and brand names. */
  hiddenLabels: string[]
  definition: string
  broader: Concept[]
  narrower: Concept[]
  related: Concept[]
  exactMatches: string[]
  /** One of the scheme's top concepts, too general to say two articles are alike. */
  isTop: boolean
}

export type Vocabulary = {
  scheme: {title: string; iri: string}
  concepts: Concept[]
  tops: Concept[]
  byId: ReadonlyMap<string, Concept>
  bySlug: ReadonlyMap<string, Concept>
  byLabel: ReadonlyMap<string, Concept>
}

const byLabelOrder = (a: Concept, b: Concept) => a.label.localeCompare(b.label, 'en')

export function buildVocabulary(
  scheme: RawScheme,
  raw: readonly RawConcept[],
  conceptPrefix: string,
): Vocabulary {
  const tops = new Set(scheme.topConcepts ?? [])
  const byId = new Map<string, Concept>()
  for (const concept of raw) {
    if (!concept.prefLabel || byId.has(concept._id)) continue
    byId.set(concept._id, {
      id: concept._id,
      slug: concept._id.startsWith(conceptPrefix)
        ? concept._id.slice(conceptPrefix.length)
        : concept._id,
      conceptId: concept.conceptId,
      iri: `${concept.baseIri ?? scheme.baseIri ?? ''}${concept.conceptId}`,
      label: concept.prefLabel,
      altLabels: concept.altLabel ?? [],
      hiddenLabels: concept.hiddenLabel ?? [],
      definition: concept.definition ?? '',
      broader: [],
      narrower: [],
      related: [],
      exactMatches: concept.exactMatch ?? [],
      isTop: tops.has(concept._id),
    })
  }

  const link = (list: Concept[], other: Concept) => {
    if (!list.includes(other)) list.push(other)
  }
  for (const {_id, broader, related} of raw) {
    const concept = byId.get(_id)
    if (!concept) continue
    for (const id of broader ?? []) {
      const parent = byId.get(id)
      if (!parent || parent === concept) continue
      link(concept.broader, parent)
      link(parent.narrower, concept)
    }
    for (const id of related ?? []) {
      const other = byId.get(id)
      if (!other || other === concept) continue
      link(concept.related, other)
      link(other.related, concept)
    }
  }

  const concepts = [...byId.values()].sort(byLabelOrder)
  for (const concept of concepts) {
    concept.broader.sort(byLabelOrder)
    concept.narrower.sort(byLabelOrder)
    concept.related.sort(byLabelOrder)
  }
  return {
    scheme: {title: scheme.title, iri: `${scheme.baseIri ?? ''}${scheme.schemeId}`},
    concepts,
    // In the scheme's own order, which is an editor's choice.
    tops: (scheme.topConcepts ?? []).flatMap((id) => byId.get(id) ?? []),
    byId,
    bySlug: new Map(concepts.map((concept) => [concept.slug, concept])),
    byLabel: new Map(concepts.map((concept) => [concept.label, concept])),
  }
}

const reach = (from: Concept, next: (concept: Concept) => Concept[]): Set<Concept> => {
  const found = new Set<Concept>()
  const queue = [...next(from)]
  for (const concept of queue) {
    // Safe on a loop, which the Studio lets an editor make.
    if (concept === from || found.has(concept)) continue
    found.add(concept)
    queue.push(...next(concept))
  }
  return found
}

/** Every concept above one, at any level. */
export const ancestors = (concept: Concept) => reach(concept, ({broader}) => broader)

/** Every concept beneath one, at any level. */
export const descendants = (concept: Concept) => reach(concept, ({narrower}) => narrower)

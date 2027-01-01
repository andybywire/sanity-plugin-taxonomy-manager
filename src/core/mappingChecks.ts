/**
 * #### Mapping checks
 * Mappings that contradict each other, or that are almost surely a mistake.
 * The first two rules are SKOS integrity conditions, S46 and S27; the rest are
 * judgment, so they only warn.
 *
 * URIs are compared exactly as they're written, as RDF compares them: `http:`
 * and `https:` versions of one address are two URIs.
 *
 * Pure. `helpers/mappingValidation` hands these to Studio's validation.
 */

import {MAPPING_PROPERTIES} from './mapping'

type MappingName = (typeof MAPPING_PROPERTIES)[number]['name']

/** A problem with one mapped URI, and where it is in the document. */
export interface MappingProblem {
  path: [field: MappingName, index: number]
  message: string
}

/** What a concept in one of this concept's schemes looks like to the check. */
export interface SchemeMate {
  uri: string
  prefLabel: string | null
}

type MappedDocument = Record<string, unknown>

/** How each property is named in a message about another. */
const NOUNS: Record<MappingName, string> = {
  exactMatch: 'an exact match',
  closeMatch: 'a close match',
  broadMatch: 'a broader match',
  narrowMatch: 'a narrower match',
  relatedMatch: 'a related match',
}

const EXACT = 'An exact match can’t also be broader, narrower, or related.'
const RELATED = 'A related match can’t also be broader or narrower.'

/** The pairs of properties that shouldn't share a URI, and why. */
const CLASHES: {between: [MappingName, MappingName]; level: 'error' | 'warning'; why: string}[] = [
  {between: ['exactMatch', 'broadMatch'], level: 'error', why: EXACT},
  {between: ['exactMatch', 'narrowMatch'], level: 'error', why: EXACT},
  {between: ['exactMatch', 'relatedMatch'], level: 'error', why: EXACT},
  {between: ['relatedMatch', 'broadMatch'], level: 'error', why: RELATED},
  {between: ['relatedMatch', 'narrowMatch'], level: 'error', why: RELATED},
  {
    between: ['broadMatch', 'narrowMatch'],
    level: 'warning',
    why: 'A concept is rarely both broader and narrower than another.',
  },
  {
    between: ['exactMatch', 'closeMatch'],
    level: 'warning',
    why: 'An exact match is already a close one, so you only need one.',
  },
]

/**
 * Every mapped URI and where it is. A value that isn't a list, or an item that
 * isn't text, is left out: the field's own type check reports those.
 */
function mappings(document: MappedDocument): {uri: string; path: MappingProblem['path']}[] {
  return MAPPING_PROPERTIES.flatMap(({name}) => {
    const value = document[name]
    if (!Array.isArray(value)) return []
    return value.flatMap((uri: unknown, index) =>
      typeof uri === 'string' && uri ? [{uri, path: [name, index] as MappingProblem['path']}] : [],
    )
  })
}

/** Each URI the document maps to, once. */
export function mappedUris(document: MappedDocument): string[] {
  return [...new Set(mappings(document).map(({uri}) => uri))]
}

/**
 * #### Check mappings
 * What's wrong with a concept's mappings, from the document alone. A clash is
 * reported on both URIs, since either may be the one to remove.
 */
export function checkMappings(document: MappedDocument): {
  errors: MappingProblem[]
  warnings: MappingProblem[]
} {
  const mapped = mappings(document)
  const problems = {error: [] as MappingProblem[], warning: [] as MappingProblem[]}

  for (const {between, level, why} of CLASHES) {
    const [first, second] = between.map((name) => mapped.filter(({path}) => path[0] === name))
    const report = (from: typeof mapped, other: typeof mapped, otherName: MappingName) => {
      for (const {uri, path} of from) {
        if (other.some((match) => match.uri === uri)) {
          problems[level].push({path, message: `Also ${NOUNS[otherName]}. ${why}`})
        }
      }
    }
    report(first, second, between[1])
    report(second, first, between[0])
  }

  const {baseIri, conceptId} = document
  if (typeof baseIri === 'string' && typeof conceptId === 'string') {
    for (const {uri, path} of mapped) {
      if (uri === baseIri + conceptId) {
        problems.warning.push({path, message: 'This is the URI of this concept.'})
      }
    }
  }

  return {errors: problems.error, warnings: problems.warning}
}

/**
 * #### Scheme mates lookup
 * Of the concepts that `$uris` name, those in a scheme with the concept
 * `$self`, a published id. Run it with the `drafts` perspective, so that a
 * concept just added to a scheme counts.
 */
export const schemeMatesBuilder = (): string =>
  `*[_type == "skosConcept" && _id != $self && (baseIri + conceptId) in $uris]{
    "uri": baseIri + conceptId,
    prefLabel,
    "shared": count(*[_type == "skosConceptScheme" && references($self) && references(^._id)]) > 0
  }[shared]{uri, prefLabel}`

/**
 * #### Same-scheme problems
 * A warning for each mapping to a concept in the same scheme, where SKOS
 * expects `broader` or `related` instead (Reference §10.6.1).
 */
export function sameSchemeProblems(
  document: MappedDocument,
  mates: readonly SchemeMate[],
): MappingProblem[] {
  return mappings(document).flatMap(({uri, path}) => {
    const mate = mates.find((candidate) => candidate.uri === uri)
    if (!mate) return []
    const name = mate.prefLabel ? `“${mate.prefLabel}”` : 'This concept'
    return [
      {
        path,
        message: `${name} is in the same scheme. Use Broader or Related Concepts to link them.`,
      },
    ]
  })
}

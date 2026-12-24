/**
 * #### Document Source
 * What scoring one document reads from its form (D96): its text as it stands,
 * saved or not, and what that will cost to search. Every AutoTag field a
 * document has on one scheme is read together, since they share the searches.
 *
 * Pure.
 */

import {branchMembers} from './branch'
import {chunkContent} from './chunks'
import {documentMatches} from './documentMatches'
import type {SchemaTypeLike} from './fields'
import {fieldReaches, reachable} from './reach'
import type {RunConcept} from './run'
import type {RunFieldSpec} from './runQueries'
import {isCandidateConcept, type AutoTagRules} from './selection'
import {sureSearches, type ChunkScore, type RankedConcept} from './shortlist'

export type DocumentSource = {
  /** Its text: a search each. */
  chunks: string[]
  /** The scheme's candidate concepts, in its order. */
  candidates: string[]
  /** How many candidates its fields could take between them. */
  reachable: number
  /** How many each of its fields is always searched for (`sureSearches`). */
  sure: number[]
}

/** The content fields a document's AutoTag fields read between them, each once. */
const contentFields = (specs: readonly RunFieldSpec[]) => [
  ...new Set(specs.flatMap((s) => s.contentFields)),
]

/**
 * @param specs - the document type's AutoTag fields on the scheme
 * @param settled - by field, what an author has pinned or blocked (`settledTerms`)
 */
export function documentSource(
  document: Readonly<Record<string, unknown>>,
  specs: readonly RunFieldSpec[],
  concepts: readonly RunConcept[],
  rules: Pick<AutoTagRules, 'topConcepts'>,
  settled?: ReadonlyMap<string, ReadonlySet<string>>,
): DocumentSource {
  const candidates = concepts.filter((c) => isCandidateConcept(c, rules)).map((c) => c.id)
  const reaches = fieldReaches(
    specs.map(({field, branchId}) => ({branchId, settled: settled?.get(field)})),
    candidates,
    (branchId) => branchMembers(concepts, branchId),
  )
  return {
    chunks: chunkContent(contentFields(specs).map((field) => document[field])),
    candidates,
    reachable: reachable(reaches).size,
    sure: sureSearches(reaches),
  }
}

/**
 * #### Field Candidates
 * How many concepts one field could take: the scheme's candidates, or those in
 * the branch it's filtered to. With none there's nothing to match (#304),
 * though the document's other fields may have some.
 */
export function fieldCandidates(
  spec: Pick<RunFieldSpec, 'branchId'>,
  concepts: readonly RunConcept[],
  rules: Pick<AutoTagRules, 'topConcepts'>,
): number {
  const branch = spec.branchId ? branchMembers(concepts, spec.branchId) : null
  return concepts.filter((c) => isCandidateConcept(c, rules) && (!branch || branch.has(c.id)))
    .length
}

/**
 * #### Content Titles
 * The fields a document's text is read from, by their titles in its schema, so
 * an author knows where to write (#304). One its type doesn't have is left out:
 * `title` and `body` are only the defaults.
 */
export function contentTitles(
  type: Pick<SchemaTypeLike, 'fields'> | undefined,
  specs: readonly RunFieldSpec[],
): string[] {
  return contentFields(specs).flatMap((name) => {
    const field = type?.fields?.find((f) => f.name === name)
    return field ? [field.type.title ?? name] : []
  })
}

/**
 * #### Offered
 * The concepts a field's found matches are chosen among: every one, as
 * `undefined`, or its branch's, less those an author has settled (#306), whose
 * places go to the next in line.
 */
export function offered(
  spec: Pick<RunFieldSpec, 'branchId'>,
  concepts: readonly RunConcept[],
  settled?: ReadonlySet<string>,
): ReadonlySet<string> | undefined {
  const branch = spec.branchId ? branchMembers(concepts, spec.branchId) : undefined
  if (!settled || settled.size === 0) return branch
  return new Set([...(branch ?? concepts.map((c) => c.id))].filter((c) => !settled.has(c)))
}

/** #### Found Matches: what Find matches shows in one field, best first. */
export const foundMatches = (
  chunks: readonly (readonly ChunkScore[])[],
  spec: Pick<RunFieldSpec, 'branchId'>,
  concepts: readonly RunConcept[],
  settled?: ReadonlySet<string>,
): RankedConcept[] => documentMatches(chunks, offered(spec, concepts, settled))

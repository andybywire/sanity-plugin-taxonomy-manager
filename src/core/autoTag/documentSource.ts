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
import type {RunConcept} from './run'
import type {RunFieldSpec} from './runQueries'
import {isCandidateConcept, type AutoTagRules} from './selection'
import type {ChunkScore, RankedConcept} from './shortlist'

export type DocumentSource = {
  /** Its text: a search each. */
  chunks: string[]
  /** The scheme's candidate concepts, in its order. */
  candidates: string[]
  /** How many candidates its fields could take between them. */
  reachable: number
  /** For each branch its fields are filtered to, how many candidates it holds. */
  branches: number[]
  /** Whether any of its fields takes the whole scheme, rather than a branch. */
  whole: boolean
}

/** The content fields a document's AutoTag fields read between them, each once. */
const contentFields = (specs: readonly RunFieldSpec[]) => [
  ...new Set(specs.flatMap((s) => s.contentFields)),
]

/** @param specs - the document type's AutoTag fields on the scheme */
export function documentSource(
  document: Readonly<Record<string, unknown>>,
  specs: readonly RunFieldSpec[],
  concepts: readonly RunConcept[],
  rules: Pick<AutoTagRules, 'topConcepts'>,
): DocumentSource {
  const candidates = concepts.filter((c) => isCandidateConcept(c, rules)).map((c) => c.id)
  const inPlay = new Set(candidates)
  const branchIds = new Set(specs.flatMap((s) => (s.branchId ? [s.branchId] : [])))
  const branches = [...branchIds].map((id) =>
    [...branchMembers(concepts, id)].filter((c) => inPlay.has(c)),
  )
  const whole = specs.some((s) => !s.branchId)
  return {
    chunks: chunkContent(contentFields(specs).map((field) => document[field])),
    candidates,
    reachable: whole ? candidates.length : new Set(branches.flat()).size,
    branches: branches.map((members) => members.length),
    whole,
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

/** #### Found Matches: what Find matches shows in one field, best first. */
export function foundMatches(
  chunks: readonly (readonly ChunkScore[])[],
  spec: Pick<RunFieldSpec, 'branchId'>,
  concepts: readonly RunConcept[],
): RankedConcept[] {
  return documentMatches(chunks, spec.branchId ? branchMembers(concepts, spec.branchId) : undefined)
}

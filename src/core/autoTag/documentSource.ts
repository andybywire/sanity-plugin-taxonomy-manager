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
import type {RunConcept} from './run'
import {termIds, type RunFieldSpec} from './runQueries'
import {isCandidateConcept, type AutoTagRules} from './selection'
import type {ChunkScore, RankedConcept} from './shortlist'

export type DocumentSource = {
  /** Its text: a search each. */
  chunks: string[]
  /** The scheme's candidate concepts, in its order. */
  candidates: string[]
  /** How many of its tags are candidates, each counted once. */
  existing: number
  /** For each branch its fields are filtered to, how many candidates it holds. */
  branches: number[]
}

/** @param specs - the document type's AutoTag fields on the scheme */
export function documentSource(
  document: Readonly<Record<string, unknown>>,
  specs: readonly RunFieldSpec[],
  concepts: readonly RunConcept[],
  rules: Pick<AutoTagRules, 'topConcepts'>,
): DocumentSource {
  const content = [...new Set(specs.flatMap((s) => s.contentFields))]
  const candidates = concepts.filter((c) => isCandidateConcept(c, rules)).map((c) => c.id)
  const inPlay = new Set(candidates)
  const existing = new Set(specs.flatMap((s) => termIds(document[s.field])))
  const branchIds = new Set(specs.flatMap((s) => (s.branchId ? [s.branchId] : [])))
  return {
    chunks: chunkContent(content.map((field) => document[field])),
    candidates,
    existing: [...existing].filter((id) => inPlay.has(id)).length,
    branches: [...branchIds].map(
      (id) => [...branchMembers(concepts, id)].filter((c) => inPlay.has(c)).length,
    ),
  }
}

/** #### Found Matches: what Find matches shows in one field, best first. */
export function foundMatches(
  chunks: readonly (readonly ChunkScore[])[],
  spec: Pick<RunFieldSpec, 'branchId'>,
  concepts: readonly RunConcept[],
): RankedConcept[] {
  return documentMatches(chunks, spec.branchId ? branchMembers(concepts, spec.branchId) : undefined)
}

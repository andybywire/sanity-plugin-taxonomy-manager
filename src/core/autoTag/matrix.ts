/**
 * #### Score Matrix
 * Every document in a concept × document matrix, tagged at once.
 *
 * A matrix is what one forward pass produces: one semantic search per concept,
 * with the concept's text as the query, scores every document in scope at
 * once, and returns the concept's own document among them, its `self`. The
 * scheme pass builds one; the golden test reads the research's v5 matrix.
 *
 * Pure.
 */

import {anchored} from './scale'
import {selectTags, type Candidate, type SelectionRules, type Tag} from './selection'

/** One concept's row: its raw scores for every document, from one query. */
export type ScoreMatrixConcept = {
  id: string
  /** Every broader concept the concept has. */
  broader: readonly string[]
  /** The raw `_score` of the concept's own document in its query. */
  self: number
  /** Each document's raw `_score` in the concept's query, by document id. */
  scores: Readonly<Record<string, number>>
}

export type ScoreMatrix = {
  docs: readonly {id: string}[]
  concepts: readonly ScoreMatrixConcept[]
}

/**
 * #### Tag Matrix
 * Each document's tags, by document id, in the matrix's document order.
 *
 * Each concept's raw scores go on the anchored scale against its own
 * self-match and the shared `floor`, then {@link selectTags} picks each
 * document's tags from every concept in the matrix. Which concepts are in the
 * matrix is the caller's choice: the research left top concepts out.
 *
 * @throws Error when a concept has no score for a document, naming both. A
 *   semantic search scores every document it is asked about, so a gap means
 *   the matrix was assembled wrong, and a missing score must not read as a
 *   low one.
 */
export function tagMatrix(
  matrix: ScoreMatrix,
  floor: number,
  rules: Readonly<SelectionRules>,
): Map<string, Tag[]> {
  const broaderOf = new Map(matrix.concepts.map((concept) => [concept.id, concept.broader]))
  return new Map(
    matrix.docs.map((doc) => {
      const candidates: Candidate[] = matrix.concepts.map((concept) => {
        const raw = concept.scores[doc.id]
        if (typeof raw !== 'number') {
          throw new Error(
            `[autoTag] the matrix has no score for document ${doc.id} against concept ${concept.id}`,
          )
        }
        return {concept: concept.id, score: anchored(raw, concept.self, floor)}
      })
      return [doc.id, selectTags(candidates, {broaderOf}, rules)]
    }),
  )
}

/**
 * #### Searches
 * The two semantic searches Auto Tag runs, as GROQ and parameters, and what
 * their answers mean. Each is one read of the organization's
 * `embeddings-reads`, billed past the quota, so a caller counts them first
 * (`./shortlist`, `planScoring`).
 *
 * - **Forward:** a concept's text is the query (`./query`). It scores the
 *   content in scope and the concept's own document, whose score is the
 *   self-match the anchored scale divides by (`./scale`). Narrowing the scope
 *   to a few documents changes no score (the research, 2026-11-12), which is
 *   what makes scoring one document affordable.
 * - **Chunk:** a chunk of a document's text is the query (`./chunks`),
 *   scoring the scheme's concepts. Good for recall, unreliable for scores, so
 *   it only shortlists (`./shortlist`).
 *
 * Both filter to exactly the documents in question, by type or by id. That is
 * what keeps every other document out of a search, embedded or not (D19).
 * The text goes in as `$searchQuery`: `$query` is a reserved key in
 * `@sanity/client`'s parameters, and fails typecheck cryptically.
 *
 * Pure.
 */

import type {ChunkScore} from './shortlist'

/** Which documents a forward search scores besides the concept's own. */
export type ForwardScope = {types: readonly string[]} | {ids: readonly string[]}

/** A search to send: GROQ and its parameters. */
export type SearchRequest = {query: string; params: Record<string, unknown>}

const SCORE = 'score(text::semanticSimilarity($searchQuery))'

function requireText(text: string): string {
  if (!text.trim()) throw new Error('[autoTag] a semantic search needs text to query with')
  return text
}

/**
 * #### Forward Search
 * One concept's forward search: its text against the scope and its own
 * document.
 *
 * @throws Error for a concept with no text, which can't be a query
 */
export function forwardSearch(params: {
  concept: string
  text: string
  scope: ForwardScope
}): SearchRequest {
  const {concept, scope} = params
  const text = requireText(params.text)
  if ('ids' in scope) {
    return {
      query: `*[_id == $self || _id in $ids] | ${SCORE} {_id, _score}`,
      params: {self: concept, searchQuery: text, ids: [...scope.ids]},
    }
  }
  return {
    query: `*[_id == $self || _type in $types] | ${SCORE} {_id, _score}`,
    params: {self: concept, searchQuery: text, types: [...scope.types]},
  }
}

/** What a forward search measured. */
export type ForwardScores = {
  /** The concept's own document's raw score; `null` when it wasn't scored, as before it's embedded. */
  self: number | null
  /** Every other document's raw score, by id. */
  scores: Map<string, number>
}

/** #### Forward Scores From: a forward search's rows, the concept's own split from the rest. */
export function forwardScoresFrom(
  rows: readonly {_id: string; _score: number}[],
  concept: string,
): ForwardScores {
  let self: number | null = null
  const scores = new Map<string, number>()
  for (const row of rows) {
    if (row._id === concept) self = row._score
    else scores.set(row._id, row._score)
  }
  return {self, scores}
}

/**
 * #### Chunk Search
 * One chunk's search against the scheme's concepts.
 *
 * @throws Error for an empty chunk
 */
export function chunkSearch(params: {text: string; concepts: readonly string[]}): SearchRequest {
  return {
    query: `*[_id in $concepts] | ${SCORE} {"concept": _id, "score": _score}`,
    params: {searchQuery: requireText(params.text), concepts: [...params.concepts]},
  }
}

/** #### Chunk Scores From: a chunk search's rows, as the shortlist reads them. */
export function chunkScoresFrom(rows: readonly ChunkScore[]): ChunkScore[] {
  return rows.map(({concept, score}) => ({concept, score}))
}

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

import {getPublishedId, type DocumentId} from '@sanity/id-utils'

import {embeddedTextFrom, type EmbeddedText} from './embeddedText'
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
 * @param params.embeddedText - also return the text each document was embedded
 *   with (`./embeddedText`), at no more searches
 * @throws Error for a concept with no text, which can't be a query
 */
export function forwardSearch(params: {
  concept: string
  text: string
  scope: ForwardScope
  embeddedText?: boolean
}): SearchRequest {
  const {concept, scope} = params
  const row = params.embeddedText ? '{_id, _score, _embeddings}' : '{_id, _score}'
  const text = requireText(params.text)
  if ('ids' in scope) {
    return {
      query: `*[_id == $self || _id in $ids] | ${SCORE} ${row}`,
      params: {self: concept, searchQuery: text, ids: [...scope.ids]},
    }
  }
  return {
    query: `*[_id == $self || _type in $types] | ${SCORE} ${row}`,
    params: {self: concept, searchQuery: text, types: [...scope.types]},
  }
}

/**
 * #### Is Scored
 * Whether a `_score` is a score (#280, D62). One semantic search scores only
 * the 200 documents nearest its query; every other document in its scope comes
 * back at 0, as `score()` gives anything it doesn't match, and so does one not
 * yet embedded. No real semantic score has been seen at or below 0: 4.8 to 9.8
 * across every search measured. So 0 or below, or no number, is "not scored",
 * wherever a score is read.
 */
export function isScored(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/**
 * The most documents one semantic search scores (measured, D62): the 200
 * nearest its query, the concept's own document among them. Every other
 * document in scope comes back at 0.
 */
export const SCORED_PER_SEARCH = 200

/**
 * A forward search's documents per group (#281): with the concept's own
 * document, {@link SCORED_PER_SEARCH}, so every one is scored.
 */
export const FORWARD_GROUP_SIZE = SCORED_PER_SEARCH - 1

/**
 * #### Forward Groups
 * A forward search's scope in groups of {@link FORWARD_GROUP_SIZE}, in order
 * (#281). Narrowing changes no score (D20, D62), so a concept searched group by
 * group scores every document. An empty scope keeps one empty group: a search
 * of the concept alone.
 */
export function forwardGroups(ids: readonly string[]): string[][] {
  if (ids.length === 0) return [[]]
  const groups: string[][] = []
  for (let i = 0; i < ids.length; i += FORWARD_GROUP_SIZE) {
    groups.push(ids.slice(i, i + FORWARD_GROUP_SIZE))
  }
  return groups
}

/** How many groups a scope of `documents` takes: at least one (#281). */
export const forwardGroupCount = (documents: number): number =>
  Math.max(1, Math.ceil(documents / FORWARD_GROUP_SIZE))

/**
 * #### Versions Query
 * Which version of each document a perspective shows (D117): a forward search
 * goes out under `raw`, by these ids, so the concept it's measured against is
 * the published one whose text is the query. Under the drafts perspective, a
 * concept with an unpublished edit would be scored on its draft, which Sanity
 * embeds on its own text (D96): a lower score for itself, and so a higher one
 * for every document. An ordinary read, not a search.
 */
export const VERSIONS_QUERY = '*[_id in $ids]{_id, _originalId}'

/** #### Versions From: the ids to search under `raw`. A document that's gone isn't among them. */
export const versionsFrom = (
  rows: readonly {_id: string; _originalId?: string | null}[],
): string[] => rows.map((row) => row._originalId ?? row._id)

/** What a forward search measured. */
export type ForwardScores = {
  /** The concept's own document's raw score; `null` when it wasn't scored, as before it's embedded. */
  self: number | null
  /** Every other document's raw score, by id. */
  scores: Map<string, number>
  /** The text each was embedded with, by id, when the search asked for it. */
  embedded?: Map<string, EmbeddedText[]>
}

/**
 * #### Merge Forward
 * One concept's groups joined into one answer (#281): every group's scores,
 * and the first self-match. A concept's own document scores within run-to-run
 * noise from group to group (0.0024 over four searches, D62).
 */
export function mergeForward(first: ForwardScores, next: ForwardScores): ForwardScores {
  return {self: first.self ?? next.self, scores: new Map([...first.scores, ...next.scores])}
}

/**
 * #### Forward Scores From
 * A forward search's rows, the concept's own split from the rest. A row that
 * isn't scored ({@link isScored}) is left out, the concept's own included. A
 * draft's or a release version's is its document's, by published id.
 */
export function forwardScoresFrom(
  rows: readonly {_id: string; _score: number; _embeddings?: unknown}[],
  concept: string,
): ForwardScores {
  let self: number | null = null
  const scores = new Map<string, number>()
  const embedded = new Map<string, EmbeddedText[]>()
  for (const row of rows) {
    if (!isScored(row._score)) continue
    if (row._id === concept) self = row._score
    else {
      const id = getPublishedId(row._id as DocumentId)
      scores.set(id, row._score)
      if (row._embeddings) embedded.set(id, embeddedTextFrom(row._embeddings))
    }
  }
  return {self, scores, ...(embedded.size > 0 ? {embedded} : {})}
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

/**
 * #### Chunk Scores From
 * A chunk search's rows, as the shortlist reads them, less any concept not
 * scored ({@link isScored}): in a scheme of more than 200 concepts, those past
 * the chunk's nearest 200.
 */
export function chunkScoresFrom(rows: readonly ChunkScore[]): ChunkScore[] {
  return rows.filter((row) => isScored(row.score)).map(({concept, score}) => ({concept, score}))
}

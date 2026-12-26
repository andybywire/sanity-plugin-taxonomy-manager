/**
 * #### Shortlist
 * How one document is scored without a search for every concept: its chunks
 * (`./chunks`) query the scheme's concepts, the best of those are shortlisted,
 * and only the shortlist is scored forward, narrowed to the document.
 *
 * From the research (`research/plan.md` → "The reverse direction"): a query
 * from the document is good for recall and unreliable for scores. Reverse
 * scores alone gave v5's exact tags on 9 of 37 documents; the top 15 concepts,
 * scored forward, reproduced v5 on 68 of 73, whether ranked by their best chunk
 * or the mean of their best two. So the chunks pick, and forward scoring decides.
 *
 * Pure.
 */

import type {FieldReach} from './reach'

/** One concept's raw score from one chunk's query. */
export type ChunkScore = {concept: string; score: number}

/** A concept with the score a document's chunks give it. */
export type RankedConcept = {concept: string; score: number}

/**
 * #### Rank Concepts
 * Every concept the chunks scored, by its best chunk score, best first. Ties
 * keep the order the concepts were first seen in.
 *
 * The best chunk, rather than the mean of the best two (#319, D111), which pulls
 * down a concept that one section is about. The research chose the mean, for
 * reproducing v5 on 72 of 73 documents at 20 against 69. But v5's tags were made
 * from the concept's side, which misses those same concepts, and at the 15 used
 * here the two tied. Against the concepts 90 documents were written to have, the
 * best chunk finds more of them in what Find matches shows: 74%, not 69%.
 *
 * @param chunks - each chunk query's raw scores
 */
export function rankConcepts(chunks: readonly (readonly ChunkScore[])[]): RankedConcept[] {
  const best = new Map<string, number>()
  for (const results of chunks) {
    for (const {concept, score} of results) {
      best.set(concept, Math.max(score, best.get(concept) ?? -Infinity))
    }
  }
  // A stable sort, so ties keep the order first seen.
  return [...best].map(([concept, score]) => ({concept, score})).sort((a, b) => b.score - a.score)
}

/**
 * #### Shortlist Concepts
 * The `size` best of them ({@link rankConcepts}), in order.
 *
 * @param chunks - each chunk query's raw scores
 * @param among - only these concepts, ranked as before: a branch's own
 *   shortlist, for a field filtered to it (#275)
 */
export function shortlistConcepts(
  chunks: readonly (readonly ChunkScore[])[],
  size: number,
  among?: ReadonlySet<string>,
): string[] {
  return rankConcepts(chunks)
    .filter(({concept}) => !among || among.has(concept))
    .slice(0, size)
    .map(({concept}) => concept)
}

/**
 * #### Forward Concepts
 * What a document's forward queries score: the shortlist, then the field's
 * existing tags that are in play and not already shortlisted (Andy,
 * 2026-12-06), so existing tags are compared on the same scale as new
 * matches. An existing tag that isn't in play, such as a concept from another
 * scheme, goes unscored, and selection keeps it (`./selection`).
 */
export function forwardConcepts(
  shortlist: readonly string[],
  existing: readonly string[],
  inPlay: ReadonlySet<string>,
): string[] {
  const chosen = new Set(shortlist)
  for (const concept of existing) if (inPlay.has(concept)) chosen.add(concept)
  return [...chosen]
}

/** How a document will be scored, and how many searches it costs at most. */
export type ScoringPlan = {mode: 'shortlist' | 'forward-all'; searches: number}

/**
 * #### Plan Scoring
 * The over-query rule (`auto-tag-direction.md` → Matching): shortlist only
 * when it costs fewer searches than scoring every concept in play forward. A
 * long body against a short vocabulary can cost more to shortlist than to
 * score everything, and wouldn't do better.
 *
 * The shortlist's cost is counted at its worst: a search per chunk, plus the
 * shortlist and every existing tag, capped at the concepts in play. So the
 * rule can only fall back to scoring everything, never to anything worse, and
 * `searches` is an upper bound for the estimate shown before a run. A
 * document with no text to chunk scores everything forward.
 *
 * @param counts.chunks - the document's chunks
 * @param counts.concepts - the concepts in play: the scheme's candidates,
 *   less those the field has blocked
 * @param counts.existing - the field's existing tags in play
 * @param counts.shortlistSize - from the rules
 */
export function planScoring(counts: {
  chunks: number
  concepts: number
  existing: number
  shortlistSize: number
}): ScoringPlan {
  const {chunks, concepts, existing, shortlistSize} = counts
  const shortlisting = chunks + Math.min(concepts, shortlistSize + existing)
  if (chunks === 0 || shortlisting >= concepts) return {mode: 'forward-all', searches: concepts}
  return {mode: 'shortlist', searches: shortlisting}
}

/**
 * The most concepts refining one document from its input searches (Andy,
 * 2026-12-24). A scheme's refresh shortlists more (`shortlistSize`), since it
 * runs once for many; an author pays this for each document they edit.
 *
 * Measured on 19 of the dev corpus's articles, from `match-probe.json` against
 * the first pass's scores: of 41 Strong matches and 107 Strong or Good, 8 holds
 * 40 and 77, and 15 holds 41 and 96. Eight always held the best match.
 */
export const DOCUMENT_SHORTLIST = 8

/** How many of those are kept for each branch a field is filtered to, its own best. */
export const BRANCH_SHORTLIST = 3

/**
 * How many of a field's best are always ranked, so a match first or second in
 * the text is never left without a score (#305, Andy). A branch keeps more; for
 * a field that takes the whole scheme, these are on top of the branches' own
 * where those leave no room.
 */
export const SURE_MATCHES = 2

/**
 * Refining a document stops after this many misses in a row, best first. On the
 * same articles it saves one or two of the eight, and lost no Strong or Good match.
 */
export const COLD_STOP = 3

/** How many of what one field could take are searched whatever misses come before them. */
const sureOf = ({branch}: Pick<FieldReach, 'branch'>) => (branch ? BRANCH_SHORTLIST : SURE_MATCHES)

/** #### Sure Searches: how many each of a document's fields is always searched for. */
export const sureSearches = (reaches: readonly FieldReach[]): number[] =>
  reaches.map((reach) => Math.min(sureOf(reach), reach.concepts.size))

/**
 * #### Document Budget
 * The most searches refining one document takes, and whether it may take fewer.
 *
 * @param counts.reachable - the candidates any of its fields could take
 * @param counts.sure - how many each of its fields is always searched for ({@link sureSearches})
 * @param counts.shortlistSize - from the rules, when it's smaller still
 */
export function documentBudget(counts: {
  reachable: number
  sure: readonly number[]
  shortlistSize: number
}): {searches: number; upTo: boolean} {
  const {sure, shortlistSize} = counts
  const room = Math.min(DOCUMENT_SHORTLIST, shortlistSize)
  const searches = Math.min(
    counts.reachable,
    Math.max(
      room,
      sure.reduce((sum, count) => sum + count, 0),
    ),
  )
  // Past the room there is, one field's best may be another's too, which takes fewer.
  return {searches, upTo: searches > COLD_STOP || (sure.length > 1 && searches > room)}
}

/**
 * #### Document Shortlist
 * What refining one document searches, best first: each field's own best, then
 * the best of the rest until there are {@link DOCUMENT_SHORTLIST}. `kept` marks
 * a field's best, which are searched whatever misses come before them: a
 * branch's concepts can all rank below a whole scheme's, and a field's below
 * those an author has settled in it (`./reach`).
 *
 * @param ranked - the candidates its fields could take, best first
 * @param reaches - what each of its fields could take (`fieldReaches`)
 */
export function documentShortlist(
  ranked: readonly string[],
  reaches: readonly FieldReach[],
  shortlistSize: number,
): {concept: string; kept: boolean}[] {
  const kept = new Set(
    reaches.flatMap((reach) =>
      ranked.filter((concept) => reach.concepts.has(concept)).slice(0, sureOf(reach)),
    ),
  )
  const chosen = new Set(kept)
  for (const concept of ranked) {
    if (chosen.size >= Math.min(DOCUMENT_SHORTLIST, shortlistSize)) break
    chosen.add(concept)
  }
  return ranked.flatMap((concept) =>
    chosen.has(concept) ? [{concept, kept: kept.has(concept)}] : [],
  )
}

/**
 * #### Document Matches
 * What Find matches shows (D96 in `session-1-decisions.md`): the concepts a
 * document's own text matches, from its chunks' searches alone. No calibration
 * and no wait for Sanity to embed an edit, since the text is the query. What
 * they don't say is how strong a match is: that takes Rank matches, which
 * scores each concept against the embedded document.
 *
 * Pure.
 */

import {rankConcepts, type ChunkScore, type RankedConcept} from './shortlist'

/** The most matches shown (Andy, D96). */
export const MATCH_MAX = 6

/**
 * How far above the document's median score a concept has to be to match, in
 * standard deviations of its scores. Measured on 19 of the dev corpus's articles
 * (D96): it shows 2.8 on average, 56% of them intended, and finds 70% of what
 * was. At 1.25 it shows 3.9 and finds 81%, but only 47% are intended.
 */
export const MATCH_SPREAD = 1.5

/** The fewest concepts whose scores say what stands out; under it, only the best is shown. */
export const MATCH_MIN_CONCEPTS = 10

/**
 * #### Document Matches
 * The best concept, and up to {@link MATCH_MAX} in all while the others stand
 * out from the document's scores by {@link MATCH_SPREAD}. Best first.
 *
 * The threshold is relative to the document's own scores because raw scores
 * don't compare between searches (`./scale`), and there's no self-match in
 * this direction to anchor them to. It's always worked out over every concept
 * scored, a branch's field included: a branch's concepts are few and alike, so
 * among themselves one would always seem to stand out.
 *
 * @param chunks - each chunk search's raw scores, over the scheme's candidates
 * @param among - only these concepts, for a field filtered to a branch
 */
export function documentMatches(
  chunks: readonly (readonly ChunkScore[])[],
  among?: ReadonlySet<string>,
): RankedConcept[] {
  const {best, standouts} = ranking(chunks, among)
  return best ? [best, ...standouts.filter((c) => c !== best)].slice(0, MATCH_MAX) : []
}

/**
 * #### Standout Matches
 * The matches that stood out, best first: not the best of a text where nothing
 * did, nor any in a scheme too small to say.
 */
export const standoutMatches = (
  chunks: readonly (readonly ChunkScore[])[],
  among?: ReadonlySet<string>,
): RankedConcept[] => ranking(chunks, among).standouts

function ranking(
  chunks: readonly (readonly ChunkScore[])[],
  among?: ReadonlySet<string>,
): {best: RankedConcept | undefined; standouts: RankedConcept[]} {
  const ranked = rankConcepts(chunks)
  const offered = among ? ranked.filter((c) => among.has(c.concept)) : ranked
  if (ranked.length < MATCH_MIN_CONCEPTS) return {best: offered[0], standouts: []}
  const threshold = matchThreshold(ranked.map((c) => c.score))
  return {best: offered[0], standouts: offered.filter((c) => c.score > threshold)}
}

/** The score to pass: the median, plus the spread. `scores` run from high to low. */
function matchThreshold(scores: readonly number[]): number {
  const middle = scores.length / 2
  const median = (scores[Math.ceil(middle) - 1] + scores[Math.floor(middle)]) / 2
  const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length
  const variance = scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / scores.length
  return median + MATCH_SPREAD * Math.sqrt(variance)
}

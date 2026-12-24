/**
 * #### Review
 * What a field's tree marks "needs review" once its matches are ranked (#305,
 * D96 in `session-1-decisions.md`): concepts the document's text matched that
 * would otherwise vanish without a word.
 *
 * Pure.
 */

import {documentMatches, standoutMatches} from './documentMatches'
import {offered} from './documentSource'
import type {RunConcept} from './run'
import type {RunFieldSpec} from './runQueries'
import {SURE_MATCHES, type ChunkScore} from './shortlist'

/**
 * - **`mixed`:** first or second in the document's text, and ranked below Good.
 * - **`unscored`:** found, but new or edited since the scheme's last refresh, so
 *   ranking it would hide it from the next (`./refine`).
 */
export type ReviewReason = 'mixed' | 'unscored'
export type Review = {concept: string; reason: ReviewReason}

/**
 * #### Needs Review
 * One field's, best first. Compared by score, not by what's chosen: a concept
 * left out for a full field, or for a narrower one, hasn't had mixed results.
 *
 * @param from.chunks - the searches of the text its matches were ranked from
 * @param from.scores - every concept ranked, by its anchored score
 * @param from.good - the least score that's Good
 * @param from.leftOut - every concept that couldn't be ranked
 */
export function needsReview(from: {
  chunks: readonly (readonly ChunkScore[])[]
  spec: Pick<RunFieldSpec, 'branchId'>
  concepts: readonly RunConcept[]
  scores: ReadonlyMap<string, number>
  good: number
  leftOut: readonly string[]
  /** What an author has pinned or blocked in it, which isn't in doubt. */
  settled?: ReadonlySet<string>
}): Review[] {
  const {chunks, spec, scores, good} = from
  const among = offered(spec, from.concepts, from.settled)
  const leftOut = new Set(from.leftOut)
  const top = new Set(
    standoutMatches(chunks, among)
      .slice(0, SURE_MATCHES)
      .map((c) => c.concept),
  )
  return documentMatches(chunks, among).flatMap(({concept}): Review[] => {
    if (leftOut.has(concept)) return [{concept, reason: 'unscored'}]
    const score = scores.get(concept)
    return top.has(concept) && score !== undefined && score < good
      ? [{concept, reason: 'mixed'}]
      : []
  })
}

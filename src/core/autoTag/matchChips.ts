/**
 * #### Match Chips
 * What each concept's chip says in a field's tree (D98 in
 * `session-1-decisions.md`): what the last search found for the field.
 *
 * Pure.
 */

import type {RefinedMatch} from './refine'
import type {Review, ReviewReason} from './review'

/**
 * One field's matches: found from the document's text, or refined to Strong
 * and Good, whichever is newer. Best first.
 */
export type FieldMatches =
  | {stage: 'found'; concepts: string[]}
  /** `review`: what ranking them left in doubt, from this session's search alone (#305). */
  | {stage: 'refined'; matches: RefinedMatch[]; review?: Review[]}

/**
 * `match` is one refining hasn't scored, so there's no strength to say, and
 * `unranked` one it can't, on a scheme with no calibration. The two that need
 * review say why. Pin and Block (#306) will join them.
 */
export type MatchChip = 'strong' | 'good' | 'match' | 'unranked' | ReviewReason

export const CHIP_TEXT: Readonly<Record<MatchChip, string>> = {
  strong: 'strong match',
  good: 'good match',
  match: 'match',
  unranked: 'match',
  mixed: 'needs review',
  unscored: 'needs review',
}

/** What each means, for its row's tooltip. */
export const CHIP_TIPS: Readonly<Record<MatchChip, string>> = {
  strong: 'AutoTag ranks this concept as one of the best matches for this document.',
  good: 'AutoTag ranks this concept as a better than average match for this document.',
  match:
    'AutoTag matched this concept to the document’s text. Rank matches to determine the strength of fit.',
  unranked: 'AutoTag matched this concept to the document’s text.',
  mixed:
    'This concept returned mixed results across matching algorithms and requires review to determine proper fit.',
  unscored:
    'This matching concept couldn’t be scored accurately because it is new or has changed since the scheme’s matches were last refreshed. Review its descriptions to determine if it is a proper fit.',
}

/**
 * #### Match Chips: by the concept's published id. Empty before a search.
 *
 * @param calibrated - the scheme is, so what's found can be ranked
 */
export function matchChips(
  matches: FieldMatches | null,
  calibrated: boolean,
): ReadonlyMap<string, MatchChip> {
  if (!matches) return new Map()
  if (matches.stage === 'found') {
    return new Map(matches.concepts.map((concept) => [concept, calibrated ? 'match' : 'unranked']))
  }
  return new Map<string, MatchChip>([
    ...(matches.review ?? []).map(({concept, reason}) => [concept, reason] as const),
    // Last, so a strength stands over a doubt.
    ...matches.matches.map(({concept, tier}) => [concept, tier] as const),
  ])
}

/** #### Match Count: how many matches a field has, or `null` before a search. Not those in doubt. */
export const matchCount = (matches: FieldMatches | null): number | null =>
  matches && (matches.stage === 'found' ? matches.concepts : matches.matches).length

/**
 * #### Without Blocked
 * A field's matches less those it has blocked (#306). Taken out as they're
 * shown, not as they're scored, so unblocking one brings it straight back.
 */
export function withoutBlocked(
  matches: FieldMatches | null,
  blocked: ReadonlySet<string>,
): FieldMatches | null {
  if (!matches || blocked.size === 0) return matches
  if (matches.stage === 'found') {
    return {...matches, concepts: matches.concepts.filter((concept) => !blocked.has(concept))}
  }
  const allowed = ({concept}: {concept: string}) => !blocked.has(concept)
  return {
    ...matches,
    matches: matches.matches.filter(allowed),
    ...(matches.review ? {review: matches.review.filter(allowed)} : {}),
  }
}

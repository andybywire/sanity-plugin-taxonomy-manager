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
 * `match` is one refining hasn't scored, so there's no strength to say. The two
 * that need review say why. Pin and Block (#306) will join them.
 */
export type MatchChip = 'strong' | 'good' | 'match' | ReviewReason

export const CHIP_TEXT: Readonly<Record<MatchChip, string>> = {
  strong: 'strong match',
  good: 'good match',
  match: 'match',
  mixed: 'needs review',
  unscored: 'needs review',
}

/** What each means, for its row's tooltip. */
export const CHIP_TIPS: Readonly<Record<MatchChip, string>> = {
  strong:
    'This concept is a close match for this document, by the standard set for this concept scheme.',
  good: 'This concept matches this document, though not as closely as a strong match.',
  match:
    'This concept matches this document’s text. It hasn’t been ranked, so how closely isn’t known yet.',
  mixed:
    'This concept returned mixed results across matching algorithms and requires review to determine proper fit.',
  unscored:
    'This concept is new or has changed since this scheme’s matches were last refreshed, so it couldn’t be scored. It requires review to determine proper fit.',
}

/** #### Match Chips: by the concept's published id. Empty before a search. */
export function matchChips(matches: FieldMatches | null): ReadonlyMap<string, MatchChip> {
  if (!matches) return new Map()
  if (matches.stage === 'found') {
    return new Map(matches.concepts.map((concept) => [concept, 'match']))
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

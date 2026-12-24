/**
 * #### Match Chips
 * What each concept's chip says in a field's tree (D98 in
 * `session-1-decisions.md`): what the last search found for the field.
 *
 * Pure.
 */

import type {RefinedMatch} from './refine'

/**
 * One field's matches: found from the document's text, or refined to Strong
 * and Good, whichever is newer. Best first.
 */
export type FieldMatches =
  {stage: 'found'; concepts: string[]} | {stage: 'refined'; matches: RefinedMatch[]}

/** `match` is one refining hasn't scored, so there's no strength to say. */
export type MatchChip = 'strong' | 'good' | 'match'

export const CHIP_TEXT: Readonly<Record<MatchChip, string>> = {
  strong: 'strong match',
  good: 'good match',
  match: 'match',
}

/** #### Match Chips: by the concept's published id. Empty before a search. */
export function matchChips(matches: FieldMatches | null): ReadonlyMap<string, MatchChip> {
  if (!matches) return new Map()
  return new Map<string, MatchChip>(
    matches.stage === 'found'
      ? matches.concepts.map((concept) => [concept, 'match'])
      : matches.matches.map(({concept, tier}) => [concept, tier]),
  )
}

/** #### Match Count: how many matches a field has, or `null` before a search. */
export const matchCount = (matches: FieldMatches | null): number | null =>
  matches && (matches.stage === 'found' ? matches.concepts : matches.matches).length

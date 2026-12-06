/**
 * #### Strength
 * How strong a match reads, everywhere Auto Tag shows one: the chips in the
 * tree, the options and the review (D6 in `session-1-decisions.md`, Andy,
 * 2026-12-05).
 *
 * Two tiers, and nothing below them. The raw numbers don't support a "%
 * match", so the scale is the bands themselves: no new numbers to calibrate,
 * and a recalibration moves the tiers with the bands.
 *
 * Pure.
 */

import type {SelectionRules} from './selection'

/** A match's tier: `strong` reads as "Strong match", `good` as "Good match". */
export type StrengthTier = 'strong' | 'good'

/**
 * #### Strength Tier
 * `strong` at or above the highest band's minimum, `good` at or above the
 * lowest band's, and `null` below every band. However many bands there are,
 * there are two tiers. A tag the run didn't score has no tier either.
 */
export function strengthTier(
  score: number | null,
  rules: Pick<SelectionRules, 'bands'>,
): StrengthTier | null {
  if (score === null || rules.bands.length === 0) return null
  const mins = rules.bands.map((band) => band.min)
  if (score >= Math.max(...mins)) return 'strong'
  if (score >= Math.min(...mins)) return 'good'
  return null
}

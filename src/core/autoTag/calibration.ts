/**
 * #### Calibration
 * The floor and the band minimums, measured from a full pass: one forward
 * search per concept, every concept scored against every document in scope.
 *
 * A scheme's first full pass calibrates, and the result is held until the
 * user chooses to recalibrate (D12 in `session-1-decisions.md`). Percentile
 * thresholds drift as a vocabulary improves: better definitions raise scores,
 * so a held 0.45 clears more pairs over time. In v5 the research's 0.45 and
 * 0.54, set for the top 15% and 5% of pairs, cleared 13.7% and 3.5%.
 * Recalibrating on every pass would move a field's tags whenever anyone
 * rewrote a definition; holding them, and showing the drift
 * ({@link pairShares}), leaves the choice with the user.
 *
 * - **The floor** is the pass's lowest raw score, rounded down to one decimal
 *   (D12). The research's 4.9 sat just under its lowest, 4.98.
 * - **Each band's minimum** is set so that the band's target `share` of all
 *   pairs clears it, then rounded to two decimals so it reads as 0.45 did
 *   (D14). Shares are part of the rules (`./selection`).
 * - **A pass over fewer than {@link CALIBRATION_MIN_DOCUMENTS} documents** is
 *   flagged thin: its percentiles rest on too few pairs, so the panel warns
 *   before the result is used (D14).
 *
 * Pure.
 */

import type {ScoreMatrix} from './matrix'
import {anchored} from './scale'
import {selectionRulesProblems, type SelectionRules} from './selection'

/** Fewer documents than this and a calibration is flagged thin (D14). */
export const CALIBRATION_MIN_DOCUMENTS = 20

/** What a full pass measured. */
export type Calibration = {
  /** The floor of the anchored scale. */
  floor: number
  /** Each band's calibrated minimum, in band order, rounded to two decimals. */
  mins: number[]
  /** The share of pairs at or above each minimum, as rounded. */
  shares: number[]
  /** How many concept–document pairs the pass scored. */
  pairs: number
  documents: number
  concepts: number
  /** True when the pass covered fewer than {@link CALIBRATION_MIN_DOCUMENTS} documents. */
  thin: boolean
}

/** Every pair's raw score, with its concept's self-match; throws on a gap, naming it. */
function rawPairs(matrix: ScoreMatrix): {raw: number; self: number}[] {
  return matrix.concepts.flatMap((concept) =>
    matrix.docs.map((doc) => {
      const raw = concept.scores[doc.id]
      if (typeof raw !== 'number') {
        throw new Error(
          `[autoTag] the matrix has no score for document ${doc.id} against concept ${concept.id}`,
        )
      }
      return {raw, self: concept.self}
    }),
  )
}

/** Each minimum's share of `scores`: how many are at or above it, over how many there are. */
function sharesAtOrAbove(scores: readonly number[], mins: readonly number[]): number[] {
  return mins.map((min) => scores.filter((score) => score >= min).length / scores.length)
}

/**
 * #### Calibrate
 * The floor and band minimums a full pass gives, under `rules`' target shares.
 *
 * A band's minimum is the anchored score of the pair ranked at its share,
 * counting from the top: the lowest score that the band's share of pairs
 * still reaches. With twenty pairs, a 15% band's minimum is the third best.
 *
 * @throws Error when the rules have problems, the matrix has no pairs, or a
 *   pair has no score
 */
export function calibrate(matrix: ScoreMatrix, rules: Readonly<SelectionRules>): Calibration {
  const problems = selectionRulesProblems(rules)
  if (problems.length > 0) {
    throw new Error(
      `[autoTag] the selection rules have problems: ${problems.map((p) => JSON.stringify(p)).join(', ')}`,
    )
  }
  const pairs = rawPairs(matrix)
  if (pairs.length === 0) throw new Error('[autoTag] the matrix has no pairs to calibrate from')

  const lowest = Math.min(...pairs.map((pair) => pair.raw))
  const floor = Math.floor(lowest * 10) / 10
  const scores = pairs.map((pair) => anchored(pair.raw, pair.self, floor))
  const ranked = [...scores].sort((a, b) => b - a)

  const mins = rules.bands.map((band) => {
    // The guard keeps a share that lands on a whole count, such as 15% of
    // twenty, from rounding up past it.
    const rank = Math.max(1, Math.ceil(band.share * ranked.length - 1e-9))
    const min = ranked[Math.min(rank, ranked.length) - 1]
    return Math.round(min * 100) / 100
  })

  return {
    floor,
    mins,
    shares: sharesAtOrAbove(scores, mins),
    pairs: pairs.length,
    documents: matrix.docs.length,
    concepts: matrix.concepts.length,
    thin: matrix.docs.length < CALIBRATION_MIN_DOCUMENTS,
  }
}

/**
 * #### Pair Shares
 * The share of a pass's pairs at or above each minimum, on the scale `floor`
 * anchors. With a held calibration's floor and minimums, it is the drift: how
 * far today's pass has moved from the shares they were set for.
 *
 * @throws Error when a pair has no score
 */
export function pairShares(matrix: ScoreMatrix, floor: number, mins: readonly number[]): number[] {
  const scores = rawPairs(matrix).map((pair) => anchored(pair.raw, pair.self, floor))
  return sharesAtOrAbove(scores, mins)
}

/**
 * #### With Calibration
 * `rules` with each band's minimum replaced by the calibration's. Counts and
 * shares are kept.
 *
 * @throws Error when the calibration was made for a different number of bands
 */
export function withCalibration(
  rules: Readonly<SelectionRules>,
  calibration: Pick<Calibration, 'mins'>,
): SelectionRules {
  if (calibration.mins.length !== rules.bands.length) {
    throw new Error(
      `[autoTag] a calibration for ${calibration.mins.length} bands can't set ${rules.bands.length} bands`,
    )
  }
  return {
    ...rules,
    bands: rules.bands.map((band, i) => ({...band, min: calibration.mins[i]})),
  }
}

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

/**
 * The share of all concept–document pairs each held minimum catches now,
 * counted from the scores a run holds (D37). Fresh rows are whole; a
 * document's stored scores are only its best few (`RETAINED_PER_DOCUMENT`),
 * so where every stored score clears a minimum, more might, and that
 * document's count is a minimum: `cutShort` counts them, by band.
 */
export type CurrentShares = {
  /** By band: pairs at or above the held minimum, over every pair. */
  shares: number[]
  /** Every document in scope times every candidate scored. */
  pairs: number
  documents: number
  /** By band: documents whose count may be cut short. */
  cutShort: number[]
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
 * The shares of all concept–document pairs whose scores floor the strong and
 * good thresholds (D41): strong never below the score the top 8% of pairs
 * reach, good never below the top 20%'s, keeping both out of chance
 * territory. First guesses, measured on one corpus.
 */
export const FLOOR_SHARES: Readonly<{strong: number; good: number}> = Object.freeze({
  strong: 0.08,
  good: 0.2,
})

/** The lowest the strong and good thresholds may go (D41, #266). */
export type Floors = {strong: number; good: number}

/**
 * #### Measure Floors
 * The floors a full pass gives (#266): the score that {@link FLOOR_SHARES}'
 * share of all its concept–document pairs reach, by the same rank rule as
 * {@link calibrate}, unrounded like the thresholds they floor. Only a full
 * pass scores every pair, so only one measures them; they're held between.
 *
 * @param scores - every pair's anchored score
 * @returns `null` with no pairs
 */
export function measureFloors(scores: Iterable<number>): Floors | null {
  const ranked = [...scores].sort((a, b) => b - a)
  if (ranked.length === 0) return null
  const at = (share: number) =>
    ranked[Math.min(Math.max(1, Math.ceil(share * ranked.length - 1e-9)), ranked.length) - 1]
  return {strong: at(FLOOR_SHARES.strong), good: at(FLOOR_SHARES.good)}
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

/**
 * How far strong matches may run from their target share before the panel
 * suggests recalibrating: a third, either way (D37). Measured offline on the
 * dev corpus's full matrix, growth with more of the same kind of content kept
 * strong matches at 3.5–7.0% against a 5% target even after nearly four
 * times the content, so ordinary growth stays inside it.
 */
export const DRIFT_TOLERANCE = 1 / 3

/**
 * When to recalibrate, as a rule of thumb (D37):
 *
 * - `thin`: the calibration rests on fewer than {@link CALIBRATION_MIN_DOCUMENTS}
 *   documents, and at least that many are in scope now.
 * - `drift`: strong matches, the highest band, run more than
 *   {@link DRIFT_TOLERANCE} off their target share, `above` or `below` it.
 */
export type RecalibrationAdvice =
  | {reason: 'thin'; documents: number}
  | {reason: 'drift'; direction: 'above' | 'below'; share: number; target: number}

/**
 * #### Recalibration Advice
 * Whether recalibrating would change the matches, from the shares the held
 * thresholds catch now; `null` when it wouldn't, or there's too little to
 * tell.
 *
 * Strong matches drive it: their count from kept scores stays exact until a
 * document clears the band on more concepts than records keep. A count that
 * may be cut short is a minimum, so it can still say `above`, never `below`.
 * Over fewer than {@link CALIBRATION_MIN_DOCUMENTS} documents, drift is noise.
 *
 * @param rules - the scheme's rules, whose bands hold the target shares
 */
export function recalibrationAdvice(
  calibration: Calibration,
  current: CurrentShares,
  rules: Readonly<SelectionRules>,
): RecalibrationAdvice | null {
  const enough = current.documents >= CALIBRATION_MIN_DOCUMENTS
  if (calibration.thin) return enough ? {reason: 'thin', documents: current.documents} : null
  if (!enough) return null
  const strong = Math.min(rules.bands.length, current.shares.length) - 1
  if (strong < 0) return null
  const target = rules.bands[strong].share
  const share = current.shares[strong]
  if (share > target * (1 + DRIFT_TOLERANCE)) {
    return {reason: 'drift', direction: 'above', share, target}
  }
  if (share < target * (1 - DRIFT_TOLERANCE) && current.cutShort[strong] === 0) {
    return {reason: 'drift', direction: 'below', share, target}
  }
  return null
}

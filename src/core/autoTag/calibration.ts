/**
 * #### Calibration
 * The floor of the anchored scale, measured from a full pass: one forward
 * search per concept, every concept scored against every document in scope.
 * With it, the floors for the thresholds (D41, #266), and the minimums a
 * calibration keeps at the same shares, the floors' fallback (#268).
 *
 * A scheme's first full pass calibrates, and the floor is held until the user
 * chooses to recalibrate (D12): moving the zero point nudges every score, so a
 * few borderline tags could change though no content did.
 *
 * - **The floor** is the pass's lowest raw score, rounded down to one decimal
 *   (D12). The research's 4.9 sat just under its lowest, 4.98.
 * - **The minimums** are the scores the floors' shares of all pairs reach, 20%
 *   and 8% ({@link FLOOR_SHARES}), rounded to two decimals (D14). Before #268
 *   they were measured at the rules' target shares, 15% and 5%; stored
 *   calibrations keep them.
 * - **A pass over fewer than {@link CALIBRATION_MIN_DOCUMENTS} documents** is
 *   flagged thin: its percentiles rest on too few pairs, so the panel warns
 *   before the result is used (D14).
 *
 * Pure.
 */

import type {ScoreMatrix} from './matrix'
import {anchored} from './scale'
import {isScored} from './search'
import type {SelectionRules} from './selection'

/** Fewer documents than this and a calibration is flagged thin (D14). */
export const CALIBRATION_MIN_DOCUMENTS = 20

/** What a full pass measured. */
export type Calibration = {
  /** The floor of the anchored scale. */
  floor: number
  /**
   * The calibrated minimums, the good one then the strong one, rounded to two
   * decimals: the floors' fallback (`calibratedThresholds`), and, by position,
   * v5's bands' minimums (`withCalibration`).
   */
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

/**
 * Every pair that was scored, its raw score with its concept's self-match, and
 * the documents with any (#280). A pair with no score, as a document not yet
 * embedded or past a search's nearest 200 has (D62), is left out rather than
 * refused: one such document would otherwise fail a whole pass.
 */
function rawPairs(matrix: ScoreMatrix): {pairs: {raw: number; self: number}[]; documents: number} {
  const scoredDocs = new Set<string>()
  const pairs = matrix.concepts.flatMap((concept) =>
    matrix.docs.flatMap((doc) => {
      const raw = concept.scores[doc.id]
      if (!isScored(raw)) return []
      scoredDocs.add(doc.id)
      return [{raw, self: concept.self}]
    }),
  )
  return {pairs, documents: scoredDocs.size}
}

/** Each minimum's share of `scores`: how many are at or above it, over how many there are. */
function sharesAtOrAbove(scores: readonly number[], mins: readonly number[]): number[] {
  return mins.map((min) => scores.filter((score) => score >= min).length / scores.length)
}

/**
 * #### Calibrate
 * The floor a full pass gives, and the minimums at the floors' shares of its
 * pairs, good then strong (#268).
 *
 * A minimum is the anchored score of the pair ranked at its share, counting
 * from the top: the lowest score that share of pairs still reaches. With
 * twenty-five pairs, the good minimum, at 20%, is the fifth best.
 *
 * @throws Error when the matrix has no scored pair
 */
export function calibrate(matrix: ScoreMatrix): Calibration {
  const {pairs, documents} = rawPairs(matrix)
  if (pairs.length === 0) throw new Error('[autoTag] the matrix has no pairs to calibrate from')

  // A loop, not Math.min(...): a large pass has more pairs than a call can take as arguments (#274).
  let lowest = Infinity
  for (const pair of pairs) if (pair.raw < lowest) lowest = pair.raw
  const floor = Math.floor(lowest * 10) / 10
  const scores = pairs.map((pair) => anchored(pair.raw, pair.self, floor))
  const ranked = [...scores].sort((a, b) => b - a)

  const mins = [FLOOR_SHARES.good, FLOOR_SHARES.strong].map((share) => {
    // The guard keeps a share that lands on a whole count, such as 20% of
    // twenty-five, from rounding up past it.
    const rank = Math.max(1, Math.ceil(share * ranked.length - 1e-9))
    const min = ranked[Math.min(rank, ranked.length) - 1]
    return Math.round(min * 100) / 100
  })

  return {
    floor,
    mins,
    shares: sharesAtOrAbove(scores, mins),
    pairs: pairs.length,
    documents,
    concepts: matrix.concepts.length,
    thin: documents < CALIBRATION_MIN_DOCUMENTS,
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
 * far today's pass has moved from the shares they were set for. A pair with
 * no score is left out (#280).
 */
export function pairShares(matrix: ScoreMatrix, floor: number, mins: readonly number[]): number[] {
  const scores = rawPairs(matrix).pairs.map((pair) => anchored(pair.raw, pair.self, floor))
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
 * How far a concept's self-match may move, raw, before it counts as moved
 * (#276, D3): well above the run-to-run noise D20 measured, 0.0023. Three
 * searches of Radiocarbon Dating's text gave 9.758, 9.760 and 9.7577.
 */
export const MODEL_SHIFT = 0.01

/** The fewest concepts compared that can show a model change (#276). */
export const MODEL_CHECK_MIN = 3

/**
 * What the self-matches a run compared say (#276): how many concepts it
 * compared, how many moved past {@link MODEL_SHIFT}, and the median distance
 * they moved, raw.
 */
export type ModelShift = {compared: number; moved: number; median: number}

/**
 * #### Model Shift
 * Whether Sanity has changed its embedding model, from the self-matches a run
 * compared (#276, D3): each concept's score against its own text, fresh, and
 * as its record holds it from an earlier search of the same text. A changed
 * model moves every concept's; an edit to a concept outside its query text,
 * which a projection that embeds more fields, or none, lets through, moves
 * only that one's. So a change is seen only when more than half the concepts
 * compared moved past {@link MODEL_SHIFT}, with at least
 * {@link MODEL_CHECK_MIN} compared; `null` otherwise.
 */
export function modelShift(pairs: readonly {fresh: number; held: number}[]): ModelShift | null {
  if (pairs.length < MODEL_CHECK_MIN) return null
  const distances = pairs.map((p) => Math.abs(p.fresh - p.held)).sort((a, b) => a - b)
  const moved = distances.filter((d) => d > MODEL_SHIFT).length
  if (moved * 2 <= pairs.length) return null
  const middle = Math.floor(distances.length / 2)
  const median =
    distances.length % 2 === 1 ? distances[middle] : (distances[middle - 1] + distances[middle]) / 2
  return {compared: pairs.length, moved, median}
}

/**
 * When to recalibrate (D37, D41):
 *
 * - **`model`:** Sanity's embedding model changed (#276), seen by a run and
 *   held until the next calibration. Scores from before and after it don't
 *   share a scale, so it comes first.
 * - **`thin`:** a calibration resting on fewer than
 *   {@link CALIBRATION_MIN_DOCUMENTS} documents, once at least that many are
 *   in scope.
 *
 * D37's drift, strong matches running off a target share, is gone with the
 * targets (#268): "this level would now give different thresholds" takes its
 * place (`levelDrift` in `./settings`, D51).
 */
export type RecalibrationAdvice =
  ({reason: 'model'} & ModelShift & {at: string}) | {reason: 'thin'; documents: number}

/**
 * #### Recalibration Advice
 * Whether recalibrating is advised; `null` when it isn't.
 *
 * @param shift - the model change the run saw, or its scheme record holds
 */
export function recalibrationAdvice(
  calibration: Pick<Calibration, 'thin'>,
  current: Pick<CurrentShares, 'documents'>,
  shift: (ModelShift & {at: string}) | null = null,
): RecalibrationAdvice | null {
  if (shift) return {reason: 'model', ...shift}
  return calibration.thin && current.documents >= CALIBRATION_MIN_DOCUMENTS
    ? {reason: 'thin', documents: current.documents}
    : null
}

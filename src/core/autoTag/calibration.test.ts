import {describe, expect, it} from 'vitest'

import v5Matrix from '../../../docs/development/embeddings-tagging/evidence/v5-matrix.json'

import {CALIBRATION_MIN_DOCUMENTS, calibrate, pairShares, withCalibration} from './calibration'
import type {ScoreMatrix} from './matrix'
import {DEFAULT_SELECTION_RULES, selectionRulesProblems, type SelectionRules} from './selection'

const v5: ScoreMatrix = {
  docs: v5Matrix.docs.map((doc) => ({id: doc._id})),
  concepts: v5Matrix.concepts.map((concept) => ({
    id: concept._id,
    broader: [concept.parent],
    self: concept.self,
    scores: concept.scores,
  })),
}

/**
 * One concept whose own score is 1, against `count` documents scoring
 * 1/count, 2/count … 1. The lowest is 0.05 for twenty, so the floor is 0 and
 * each anchored score is its raw score.
 */
function ladder(count: number): ScoreMatrix {
  const docs = Array.from({length: count}, (_, i) => ({id: `d${i + 1}`}))
  const scores = Object.fromEntries(docs.map((doc, i) => [doc.id, (i + 1) / count]))
  return {docs, concepts: [{id: 'c', broader: [], self: 1, scores}]}
}

describe('calibrate', () => {
  it("sets the floor at the pass's lowest raw score, rounded down to one decimal", () => {
    const matrix: ScoreMatrix = {
      docs: [{id: 'd1'}, {id: 'd2'}],
      concepts: [
        {id: 'a', broader: [], self: 9.5, scores: {d1: 4.98, d2: 7}},
        {id: 'b', broader: [], self: 9.8, scores: {d1: 6, d2: 5.5}},
      ],
    }
    expect(calibrate(matrix, DEFAULT_SELECTION_RULES).floor).toBe(4.9)
  })

  it("sets each band's minimum so its share of pairs clears it", () => {
    const calibration = calibrate(ladder(20), DEFAULT_SELECTION_RULES)
    expect(calibration.floor).toBe(0)
    // The top 15% of twenty pairs is three, from 0.90; the top 5% is one, 1.00.
    expect(calibration.mins).toEqual([0.9, 1])
    expect(calibration.shares).toEqual([0.15, 0.05])
  })

  it("reads each band's share from the rules", () => {
    const halves: SelectionRules = {
      ...DEFAULT_SELECTION_RULES,
      bands: [{count: 3, min: 0.45, share: 0.5}],
    }
    expect(calibrate(ladder(20), halves).mins).toEqual([0.55])
  })

  it('takes a share that lands on a whole count of pairs at that count, not the next', () => {
    // 0.07 × 100 is 7.000000000000001 in floating point: the 7th best, not the 8th.
    const seven: SelectionRules = {
      ...DEFAULT_SELECTION_RULES,
      bands: [{count: 3, min: 0.45, share: 0.07}],
    }
    expect(calibrate(ladder(100), seven).mins).toEqual([0.94])
  })

  it('reports the pass it calibrated from', () => {
    expect(calibrate(ladder(20), DEFAULT_SELECTION_RULES)).toMatchObject({
      pairs: 20,
      documents: 20,
      concepts: 1,
    })
  })

  it(`flags a pass over fewer than ${CALIBRATION_MIN_DOCUMENTS} documents as thin`, () => {
    expect(CALIBRATION_MIN_DOCUMENTS).toBe(20)
    expect(calibrate(ladder(19), DEFAULT_SELECTION_RULES).thin).toBe(true)
    expect(calibrate(ladder(20), DEFAULT_SELECTION_RULES).thin).toBe(false)
  })

  it("calibrates v5's own matrix to floor 5.0 and minimums 0.43 and 0.51", () => {
    const calibration = calibrate(v5, DEFAULT_SELECTION_RULES)
    expect(calibration).toMatchObject({
      floor: 5,
      mins: [0.43, 0.51],
      pairs: 4964,
      documents: 73,
      concepts: 68,
      thin: false,
    })
    expect(calibration.shares).toEqual([751 / 4964, 241 / 4964])
  })

  it('refuses a matrix with no pairs', () => {
    expect(() => calibrate({docs: [], concepts: []}, DEFAULT_SELECTION_RULES)).toThrow(/no pairs/)
  })

  it('refuses a matrix with a missing score, naming it', () => {
    const matrix: ScoreMatrix = {
      docs: [{id: 'd1'}, {id: 'd2'}],
      concepts: [{id: 'a', broader: [], self: 9, scores: {d1: 8}}],
    }
    expect(() => calibrate(matrix, DEFAULT_SELECTION_RULES)).toThrow(/d2.*\ba\b/)
  })
})

describe('pairShares', () => {
  it('gives the share of pairs at or above each minimum', () => {
    expect(pairShares(ladder(20), 0, [0.9, 1])).toEqual([0.15, 0.05])
  })

  // The drift D12 describes: the research's thresholds, held at its floor,
  // against the vocabulary v5 had grown into.
  it('shows how far v5 had drifted from the shares its thresholds were set for', () => {
    expect(pairShares(v5, 4.9, [0.45, 0.54])).toEqual([679 / 4964, 176 / 4964])
  })
})

describe('withCalibration', () => {
  it("sets the bands' minimums and keeps their counts and shares", () => {
    const calibrated = withCalibration(
      DEFAULT_SELECTION_RULES,
      calibrate(v5, DEFAULT_SELECTION_RULES),
    )
    expect(calibrated.bands).toEqual([
      {count: 3, min: 0.43, share: 0.15},
      {count: 3, min: 0.51, share: 0.05},
    ])
    expect(calibrated.minimum).toBe(DEFAULT_SELECTION_RULES.minimum)
    expect(selectionRulesProblems(calibrated)).toEqual([])
  })

  it('refuses a calibration made for a different number of bands', () => {
    const oneBand = calibrate(ladder(20), {
      ...DEFAULT_SELECTION_RULES,
      bands: [{count: 3, min: 0.45, share: 0.15}],
    })
    expect(() => withCalibration(DEFAULT_SELECTION_RULES, oneBand)).toThrow(/bands/)
  })
})

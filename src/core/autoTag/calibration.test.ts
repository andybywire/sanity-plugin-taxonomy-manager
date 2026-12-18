import {describe, expect, it} from 'vitest'

import autotagPass from '../../../docs/development/embeddings-tagging/evidence/autotag-pass-1.json'
import v5Matrix from '../../../docs/development/embeddings-tagging/evidence/v5-matrix.json'

import {
  CALIBRATION_MIN_DOCUMENTS,
  calibrate,
  FLOOR_SHARES,
  measureFloors,
  modelShift,
  MODEL_SHIFT,
  pairShares,
  recalibrationAdvice,
  withCalibration,
  type Calibration,
  type CurrentShares,
} from './calibration'
import type {ScoreMatrix} from './matrix'
import {anchored} from './scale'
import {DEFAULT_SELECTION_RULES, selectionRulesProblems} from './selection'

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
    expect(calibrate(matrix).floor).toBe(4.9)
  })

  // #268: at the floors' shares, so a calibration's fallback floors are its measured ones.
  it("sets the minimums where the floors' shares of pairs reach, good then strong", () => {
    const calibration = calibrate(ladder(25))
    expect(calibration.floor).toBe(0)
    // The top 20% of twenty-five pairs is five, from 0.84; the top 8% is two, from 0.96.
    expect(calibration.mins).toEqual([0.84, 0.96])
    expect(calibration.shares).toEqual([0.2, 0.08])
  })

  it('takes a share that lands on a whole count of pairs at that count, not the next', () => {
    // A hundred pairs: 20% is the 20th best, 8% the 8th.
    expect(calibrate(ladder(100)).mins).toEqual([0.81, 0.93])
  })

  it('reports the pass it calibrated from', () => {
    expect(calibrate(ladder(20))).toMatchObject({pairs: 20, documents: 20, concepts: 1})
  })

  it(`flags a pass over fewer than ${CALIBRATION_MIN_DOCUMENTS} documents as thin`, () => {
    expect(CALIBRATION_MIN_DOCUMENTS).toBe(20)
    expect(calibrate(ladder(19)).thin).toBe(true)
    expect(calibrate(ladder(20)).thin).toBe(false)
  })

  it("calibrates v5's own matrix to floor 5.0 and minimums 0.41 and 0.48", () => {
    const calibration = calibrate(v5)
    expect(calibration).toMatchObject({
      floor: 5,
      mins: [0.41, 0.48],
      pairs: 4964,
      documents: 73,
      concepts: 68,
      thin: false,
    })
    expect(calibration.shares).toEqual([999 / 4964, 381 / 4964])
  })

  it('refuses a matrix with no pairs', () => {
    expect(() => calibrate({docs: [], concepts: []})).toThrow(/no pairs/)
  })

  // #274: a full pass over 10,000 documents overflowed the stack, spreading every pair into Math.min.
  it('calibrates a pass of 200,000 pairs', () => {
    const docs = Array.from({length: 10_000}, (_, i) => ({id: `d${i}`}))
    const concepts = Array.from({length: 20}, (_, c) => ({
      id: `c${c}`,
      broader: [],
      self: 9,
      scores: Object.fromEntries(docs.map((d, i) => [d.id, 5 + ((i * 7 + c) % 300) / 100])),
    }))
    expect(calibrate({docs, concepts}).floor).toBe(5)
  })

  // #280, D62: a document not yet embedded, or past a search's nearest 200, has no score.
  it('calibrates from the pairs scored, leaving out a pair with no score', () => {
    const matrix: ScoreMatrix = {
      docs: [{id: 'd1'}, {id: 'd2'}, {id: 'd3'}],
      concepts: [
        {id: 'a', broader: [], self: 9, scores: {d1: 8}},
        {id: 'b', broader: [], self: 9, scores: {d1: 6, d2: 5.5}},
      ],
    }
    expect(calibrate(matrix)).toMatchObject({floor: 5.5, pairs: 3, documents: 2})
  })

  it('refuses a matrix with no score at all', () => {
    const matrix: ScoreMatrix = {
      docs: [{id: 'd1'}],
      concepts: [{id: 'a', broader: [], self: 9, scores: {}}],
    }
    expect(() => calibrate(matrix)).toThrow(/no pairs/)
  })
})

// #266, D41: the lowest the strong and good thresholds may go, from a full pass's every pair.
describe('measureFloors', () => {
  it("holds D41's shares of all pairs: 8% for strong, 20% for good", () => {
    expect(FLOOR_SHARES).toEqual({strong: 0.08, good: 0.2})
    expect(Object.isFrozen(FLOOR_SHARES)).toBe(true)
  })

  it('takes the score each share of all pairs reaches, unrounded', () => {
    // Twenty-five pairs: 8% is the second best, 20% the fifth.
    const scores = Array.from({length: 25}, (_, i) => 0.9 - i * 0.031)
    expect(measureFloors(scores.reverse())).toEqual({strong: 0.9 - 0.031, good: 0.9 - 4 * 0.031})
  })

  it("measures D41's floors on the dev corpus's first pass: about 0.404 and 0.344", () => {
    const zero = autotagPass.summary.calibration.floor
    const docs = autotagPass.docs.map((d) => d._id)
    const pairs = autotagPass.concepts.flatMap((c) => {
      const scores = c.scores as Record<string, number>
      return docs.map((d) => anchored(scores[d], c.self, zero))
    })
    const floors = measureFloors(pairs)
    expect(floors?.strong).toBeCloseTo(0.4037, 4)
    expect(floors?.good).toBeCloseTo(0.3444, 4)
  })

  it('measures nothing from no pairs', () => {
    expect(measureFloors([])).toBeNull()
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
  it("sets the bands' minimums by position and keeps their counts", () => {
    const calibrated = withCalibration(DEFAULT_SELECTION_RULES, {mins: [0.43, 0.51]})
    expect(calibrated.bands).toEqual([
      {count: 3, min: 0.43},
      {count: 3, min: 0.51},
    ])
    expect(calibrated.minimum).toBe(DEFAULT_SELECTION_RULES.minimum)
    expect(selectionRulesProblems(calibrated)).toEqual([])
  })

  it('refuses a calibration made for a different number of bands', () => {
    expect(() => withCalibration(DEFAULT_SELECTION_RULES, {mins: [0.9]})).toThrow(/bands/)
  })
})

// D37, D41: when to recalibrate. Drift is gone with the bands' target shares (#268).
describe('recalibrationAdvice', () => {
  const HELD: Calibration = {
    floor: 4.8,
    mins: [0.36, 0.43],
    shares: [0.161, 0.051],
    pairs: 2628,
    documents: 73,
    concepts: 36,
    thin: false,
  }
  const current = (over: Partial<CurrentShares> = {}): CurrentShares => ({
    shares: [0.15, 0.05],
    pairs: 2628,
    documents: 73,
    cutShort: [0, 0],
    ...over,
  })

  it('advises recalibrating a thin calibration once enough documents are in scope', () => {
    const thin = {...HELD, documents: 12, thin: true}
    expect(recalibrationAdvice(thin, current({documents: 30}))).toEqual({
      reason: 'thin',
      documents: 30,
    })
    expect(recalibrationAdvice(thin, current({documents: 15}))).toBeNull()
  })

  it('no longer advises on drift, however far strong matches run from 5%', () => {
    expect(recalibrationAdvice(HELD, current({shares: [0.15, 0.01]}))).toBeNull()
    expect(recalibrationAdvice(HELD, current({shares: [0.15, 0.2]}))).toBeNull()
  })

  // #276, D3: the self-matches' canary.
  it('advises recalibrating when the embedding model changed, ahead of a thin calibration', () => {
    const shift = {compared: 15, moved: 14, median: 0.4, at: 't'}
    const thin = {...HELD, documents: 12, thin: true}
    expect(recalibrationAdvice(HELD, current(), shift)).toEqual({reason: 'model', ...shift})
    expect(recalibrationAdvice(thin, current({documents: 30}), shift)).toEqual({
      reason: 'model',
      ...shift,
    })
    expect(recalibrationAdvice(HELD, current(), null)).toBeNull()
  })
})

// #276, D3, D20: a concept's self-match moving beyond run-to-run noise means the model changed.
describe('modelShift', () => {
  const moved = (by: number) => ({fresh: 9.5 + by, held: 9.5})

  it('sits well above the run-to-run noise D20 measured, 0.0023', () => {
    expect(MODEL_SHIFT).toBe(0.01)
    expect(modelShift([moved(0.0023), moved(-0.0023), moved(0.0023)])).toBeNull()
  })

  it('sees a change when more than half the concepts compared moved past it, either way', () => {
    const shift = modelShift([moved(0.3), moved(-0.5), moved(0.4), moved(0.001)])
    expect(shift).toEqual({compared: 4, moved: 3, median: expect.any(Number)})
    // The median distance moved: between 0.3 and 0.4.
    expect(shift?.median).toBeCloseTo(0.35, 10)
  })

  it('sees none when half or fewer moved, as when concepts were edited outside their query text', () => {
    expect(modelShift([moved(0.3), moved(0.4), moved(0.001), moved(0)])).toBeNull()
  })

  it('sees none with fewer than three compared', () => {
    expect(modelShift([moved(0.3), moved(0.4)])).toBeNull()
    expect(modelShift([])).toBeNull()
  })
})

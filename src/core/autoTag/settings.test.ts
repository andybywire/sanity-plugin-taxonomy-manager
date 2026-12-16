import {describe, expect, it} from 'vitest'

import {
  DEFAULT_SELECTION_RULES,
  planField,
  selectionRulesProblems,
  type Candidate,
  type FieldState,
  type SelectionRules,
} from './selection'
import {
  calibratedThresholds,
  DEFAULT_SELECTION_SETTINGS,
  settingsRules,
  type SelectionSettings,
} from './settings'

const settings = (over: Partial<SelectionSettings> = {}): SelectionSettings => ({
  ...DEFAULT_SELECTION_SETTINGS,
  ...over,
})

const thresholds = {strong: 0.48, good: 0.41}

describe('DEFAULT_SELECTION_SETTINGS', () => {
  it("holds D46's defaults: re-evaluate, all matches, min 1, max 4", () => {
    expect(DEFAULT_SELECTION_SETTINGS).toEqual({
      existingTags: 'reevaluate',
      matches: 'every-field',
      min: 1,
      max: 4,
    })
    expect(Object.isFrozen(DEFAULT_SELECTION_SETTINGS)).toBe(true)
  })
})

describe('calibratedThresholds', () => {
  it("takes strong from the held calibration's highest minimum, and good from its lowest", () => {
    expect(calibratedThresholds({mins: [0.36, 0.43]})).toEqual({strong: 0.43, good: 0.36})
    expect(calibratedThresholds({mins: [0.43, 0.36]})).toEqual({strong: 0.43, good: 0.36})
  })

  it('gives one threshold to both with a single band', () => {
    expect(calibratedThresholds({mins: [0.4]})).toEqual({strong: 0.4, good: 0.4})
  })

  it('refuses a calibration with no minimums', () => {
    expect(() => calibratedThresholds({mins: []})).toThrow(/no minimums/)
  })
})

describe('settingsRules', () => {
  it('gives the strong band first, then good, each with the max as its slots, and caps at the max', () => {
    const {rules} = settingsRules(DEFAULT_SELECTION_RULES, thresholds, settings({max: 6}))
    expect(rules.bands).toEqual([
      {count: 6, min: 0.48, share: 0.05},
      {count: 6, min: 0.41, share: 0.15},
    ])
    expect(rules.max).toBe(6)
  })

  it("takes the min as the rules' minimum, and the choices as the options", () => {
    const {rules, options} = settingsRules(
      DEFAULT_SELECTION_RULES,
      thresholds,
      settings({min: 2, existingTags: 'keep', matches: 'strong'}),
    )
    expect(rules.minimum).toBe(2)
    expect(options).toEqual({existingTags: 'keep', matches: 'strong'})
  })

  it("keeps the base rules' other choices", () => {
    const base: SelectionRules = {
      ...DEFAULT_SELECTION_RULES,
      specificity: 'off',
      topConcepts: 'always',
      shortlistSize: 20,
    }
    const {rules} = settingsRules(base, thresholds, settings())
    expect(rules).toMatchObject({specificity: 'off', topConcepts: 'always', shortlistSize: 20})
  })

  it("gives the default settings rules with no problems, and D46's max of 8 too", () => {
    expect(
      selectionRulesProblems(settingsRules(DEFAULT_SELECTION_RULES, thresholds, settings()).rules),
    ).toEqual([])
    const eight = settingsRules(DEFAULT_SELECTION_RULES, thresholds, settings({max: 8})).rules
    expect(selectionRulesProblems(eight)).toEqual([])
  })

  it('passes on a min above the max for the rules to refuse', () => {
    const {rules} = settingsRules(DEFAULT_SELECTION_RULES, thresholds, settings({min: 5, max: 4}))
    expect(selectionRulesProblems(rules)).toEqual([{code: 'minimum-exceeds-max'}])
  })

  it('refuses thresholds with good above strong', () => {
    expect(() =>
      settingsRules(DEFAULT_SELECTION_RULES, {strong: 0.4, good: 0.45}, settings()),
    ).toThrow(RangeError)
  })

  describe("selecting with them: D46's fill", () => {
    const empty: FieldState = {existing: [], limit: null}
    const pick = (candidates: Candidate[], over: Partial<SelectionSettings> = {}) => {
      const {rules, options} = settingsRules(DEFAULT_SELECTION_RULES, thresholds, settings(over))
      return planField(candidates, {broaderOf: new Map()}, empty, rules, options).tags.map(
        (t) => `${t.concept}:${t.slot.kind === 'band' ? `band ${t.slot.band}` : t.slot.kind}`,
      )
    }
    const scores: Candidate[] = [
      {concept: 'S1', score: 0.6},
      {concept: 'S2', score: 0.5},
      {concept: 'G1', score: 0.45},
      {concept: 'G2', score: 0.42},
      {concept: 'N1', score: 0.3},
      {concept: 'N2', score: 0.2},
    ]

    it('fills strong matches first, then good ones, up to the max', () => {
      expect(pick(scores, {max: 3})).toEqual(['S1:band 1', 'S2:band 1', 'G1:band 2'])
      expect(pick(scores)).toEqual(['S1:band 1', 'S2:band 1', 'G1:band 2', 'G2:band 2'])
    })

    it('tops a field with no strong or good match up to the min with next best ones', () => {
      expect(pick(scores.slice(4), {min: 2})).toEqual(['N1:minimum', 'N2:minimum'])
    })

    it('applies the min only under all matches', () => {
      const weak = scores.slice(4)
      expect(pick(weak, {matches: 'strong-and-good'})).toEqual([])
      expect(pick(weak, {matches: 'strong'})).toEqual([])
    })

    it('takes strong matches alone under best matches', () => {
      expect(pick(scores, {matches: 'strong'})).toEqual(['S1:band 1', 'S2:band 1'])
    })
  })
})

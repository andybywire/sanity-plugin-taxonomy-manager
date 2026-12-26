import {describe, expect, it} from 'vitest'

import type {RunOutcome} from './run'
import {
  DEFAULT_SELECTION_RULES,
  MATCHES,
  planField,
  selectionRulesProblems,
  type Candidate,
  type FieldState,
  type SelectionRules,
} from './selection'
import {
  calibratedThresholds,
  flooredLevels,
  DEFAULT_SELECTION_SETTINGS,
  isDefaultSettings,
  MAX_TAG_COUNT,
  panelSettings,
  GOOD_OF_STRONG,
  levelThresholds,
  PRECISION_SHARES,
  PRECISIONS,
  settingsRules,
  thresholdsFor,
  type SelectionSettings,
} from './settings'

const settings = (over: Partial<SelectionSettings> = {}): SelectionSettings => ({
  ...DEFAULT_SELECTION_SETTINGS,
  ...over,
})

const thresholds = {strong: 0.48, good: 0.41}

describe('DEFAULT_SELECTION_SETTINGS', () => {
  it('holds the defaults: Strict, re-evaluate, strong matches, min 1, max 4 (D110)', () => {
    expect(DEFAULT_SELECTION_SETTINGS).toEqual({
      precision: 'strict',
      existingTags: 'reevaluate',
      matches: 'strong',
      min: 1,
      max: 4,
    })
    expect(Object.isFrozen(DEFAULT_SELECTION_SETTINGS)).toBe(true)
  })
})

// #264, D41, D46: a precision level sets the share of documents that land a strong match.
describe('isDefaultSettings', () => {
  it('is true only when every setting is the default', () => {
    expect(isDefaultSettings({...DEFAULT_SELECTION_SETTINGS})).toBe(true)
    const changed = [
      {precision: 'rigorous' as const},
      {existingTags: 'keep' as const},
      {matches: 'every-field' as const},
      {matches: 'strong-and-good' as const},
      {min: 0},
      {max: 5},
    ]
    for (const change of changed) {
      expect(isDefaultSettings({...DEFAULT_SELECTION_SETTINGS, ...change})).toBe(false)
    }
  })
})

describe('panelSettings', () => {
  it('keeps the max within the cap, and the min within the max', () => {
    expect(panelSettings(settings({min: 9, max: 12}))).toEqual(
      settings({min: MAX_TAG_COUNT, max: MAX_TAG_COUNT}),
    )
    expect(panelSettings(settings({min: -1, max: 0}))).toEqual(settings({min: 0, max: 1}))
  })

  // #318, D112: the panel doesn't offer it, and the two select the same tags.
  it('reads all matches, as saved before, as strong and good', () => {
    expect(panelSettings(settings({matches: 'every-field', min: 2}))).toEqual(
      settings({matches: 'strong-and-good', min: 2}),
    )
    expect(panelSettings(settings({matches: 'strong'})).matches).toBe('strong')
  })
})

describe('precision levels', () => {
  it("lists them in the panel's order, each with its share of documents", () => {
    expect(PRECISIONS).toEqual(['rigorous', 'strict', 'acceptable', 'permissive'])
    expect(PRECISION_SHARES).toEqual({
      rigorous: 1 / 2,
      strict: 2 / 3,
      acceptable: 4 / 5,
      permissive: 9 / 10,
    })
    expect(Object.isFrozen(PRECISIONS)).toBe(true)
    expect(Object.isFrozen(PRECISION_SHARES)).toBe(true)
  })

  it('makes good 85% of strong', () => {
    expect(GOOD_OF_STRONG).toBe(0.85)
  })
})

describe('levelThresholds', () => {
  // Six documents' best matches, given out of order.
  const best = [0.5, 0.9, 0.4, 0.7, 0.8, 0.6]
  const low = {strong: 0.1, good: 0.1}

  it("sets strong where the level's share of documents' best matches reach, and good at 85% of it", () => {
    const at = (precision: (typeof PRECISIONS)[number]) => levelThresholds(best, precision, low)
    // Half of six is three documents, two-thirds four, four-fifths 4.8 so five, nine-tenths six.
    expect(at('rigorous')).toEqual({strong: 0.7, good: 0.7 * 0.85})
    expect(at('strict')).toEqual({strong: 0.6, good: 0.6 * 0.85})
    expect(at('acceptable')).toEqual({strong: 0.5, good: 0.5 * 0.85})
    expect(at('permissive')).toEqual({strong: 0.4, good: 0.4 * 0.85})
  })

  it('leaves the share of documents reaching strong at least the level asks', () => {
    for (const precision of PRECISIONS) {
      const {strong} = levelThresholds(best, precision, low)
      const reaching = best.filter((b) => b >= strong).length / best.length
      expect(reaching).toBeGreaterThanOrEqual(PRECISION_SHARES[precision])
    }
  })

  it('never sets strong below its floor', () => {
    expect(levelThresholds(best, 'strict', {strong: 0.65, good: 0.3})).toEqual({
      strong: 0.65,
      good: 0.65 * 0.85,
    })
  })

  it('never sets good below its floor', () => {
    expect(levelThresholds(best, 'strict', {strong: 0.55, good: 0.55})).toEqual({
      strong: 0.6,
      good: 0.55,
    })
  })

  it('gives the floors themselves with no documents', () => {
    expect(levelThresholds([], 'strict', {strong: 0.43, good: 0.36})).toEqual({
      strong: 0.43,
      good: 0.36,
    })
  })

  it('refuses floors with good above strong', () => {
    expect(() => levelThresholds(best, 'strict', {strong: 0.3, good: 0.4})).toThrow(RangeError)
  })
})

// #320: where the floor sets strong, not the level, a looser level can't add a tag.
describe('flooredLevels', () => {
  const outcome = (strong: number, best = [0.5, 0.9, 0.4, 0.7, 0.8, 0.6]) => ({
    best: new Map(best.map((score, i) => [`d${i}`, score])),
    floors: {strong, good: 0.1},
    calibration: {mins: [0.2, 0.3]} as RunOutcome['calibration'],
  })

  it('names the levels the floor holds at one threshold, strictest first', () => {
    // Unfloored, the levels' strong thresholds are 0.7, 0.6, 0.5 and 0.4.
    expect(flooredLevels(outcome(0.55))).toEqual(['acceptable', 'permissive'])
    expect(flooredLevels(outcome(0.65))).toEqual(['strict', 'acceptable', 'permissive'])
    expect(flooredLevels(outcome(0.95))).toEqual([...PRECISIONS])
  })

  it('names none where each level sets its own, or the floor holds only the loosest', () => {
    expect(flooredLevels(outcome(0.3))).toEqual([])
    expect(flooredLevels(outcome(0.45))).toEqual([])
  })

  it('gives the levels it names the same thresholds', () => {
    const run = outcome(0.65)
    const at = flooredLevels(run).map((level) => thresholdsFor(run, level))
    expect(at).toEqual([at[0], at[0], at[0]])
  })

  // Too few documents to tell two levels' shares apart isn't the floor's doing.
  it('names none for levels that agree above the floor', () => {
    const three = outcome(0.1, [0.9, 0.8, 0.7])
    expect(thresholdsFor(three, 'acceptable')).toEqual(thresholdsFor(three, 'permissive'))
    expect(flooredLevels(three)).toEqual([])
  })

  it('goes by the held calibration where no floors were measured, and names none with no documents', () => {
    const unmeasured = {
      ...outcome(0),
      floors: null,
      calibration: {mins: [0.2, 0.55]} as RunOutcome['calibration'],
    }
    expect(flooredLevels(unmeasured)).toEqual(['acceptable', 'permissive'])
    expect(flooredLevels(outcome(0.5, []))).toEqual([])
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
      {count: 6, min: 0.48},
      {count: 6, min: 0.41},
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
      const both = {matches: 'strong-and-good'} as const
      expect(pick(scores, {...both, max: 3})).toEqual(['S1:band 1', 'S2:band 1', 'G1:band 2'])
      expect(pick(scores, both)).toEqual(['S1:band 1', 'S2:band 1', 'G1:band 2', 'G2:band 2'])
    })

    it('tops a field with no strong or good match up to the min with next best ones', () => {
      expect(pick(scores.slice(4), {min: 2})).toEqual(['N1:minimum', 'N2:minimum'])
    })

    // #318, D110.
    it('gives a field its strong matches by default, and its one best match when it has none', () => {
      expect(pick(scores)).toEqual(['S1:band 1', 'S2:band 1'])
      expect(pick(scores.slice(2))).toEqual(['G1:minimum'])
      expect(pick(scores.slice(4))).toEqual(['N1:minimum'])
    })

    it('applies the min under every matches option, and leaves fields empty at 0', () => {
      const weak = scores.slice(4)
      for (const matches of MATCHES) {
        expect(pick(weak, {matches})).toEqual(['N1:minimum'])
        expect(pick(weak, {matches, min: 0})).toEqual([])
      }
    })
  })
})

import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import type {RunOutcome, RunSelection} from './run'
import type {FieldPlan, FieldTag} from './selection'
import {summarizeRun} from './summary'

const CALIBRATION: Calibration = {
  floor: 5,
  mins: [0.4, 0.5],
  shares: [0.15, 0.05],
  pairs: 40,
  documents: 20,
  concepts: 2,
  thin: false,
}

const added = (concept: string, score: number, band: number): FieldTag => ({
  concept,
  score,
  slot: {kind: 'band', band},
  status: 'added',
})

const selection = (plans: Record<string, Record<string, FieldPlan>>): RunSelection =>
  new Map(Object.entries(plans).map(([doc, fields]) => [doc, new Map(Object.entries(fields))]))

const kept: FieldTag = {concept: 'x', score: null, slot: {kind: 'existing'}, status: 'kept'}
const sticky: FieldTag = {concept: 's', score: 0.3, slot: {kind: 'sticky'}, status: 'kept'}
const bumped = {concept: 'y', score: 0.2, reason: 'field-full' as const, by: 'a'}
const besideSticky = {concept: 'p', score: 0.5, reason: 'specificity' as const, by: 's'}

/** d3 keeps the tag it has; d4 loses the broader tag beside its sticky one, and gains nothing. */
const d3: Record<string, FieldPlan> = {
  topics: {
    tags: [{concept: 'b', score: 0.42, slot: {kind: 'band', band: 1}, status: 'kept'}],
    removed: [],
    overLimit: false,
  },
}
const d4: Record<string, FieldPlan> = {
  topics: {tags: [sticky], removed: [besideSticky], overLimit: false},
}

/** Every field: d1 gains two and loses one, and d2 gets its minimum tag. */
const EVERY_FIELD = selection({
  d1: {
    topics: {
      tags: [kept, added('a', 0.52, 2), added('b', 0.42, 1)],
      removed: [bumped],
      overLimit: false,
    },
  },
  d2: {
    topics: {
      tags: [{concept: 'c', score: 0.3, slot: {kind: 'minimum'}, status: 'added'}],
      removed: [],
      overLimit: false,
    },
  },
  d3,
  d4,
})

/** Strong only: d1 gains one and loses one, and d2 is left empty. */
const STRONG = selection({
  d1: {topics: {tags: [kept, added('a', 0.52, 2)], removed: [bumped], overLimit: false}},
  d2: {topics: {tags: [], removed: [], overLimit: false}},
  d3,
  d4,
})

const outcome: RunOutcome = {
  calibration: CALIBRATION,
  drift: null,
  // Strong matches at 2% of all pairs, over 20 documents.
  currentShares: {shares: [0.1, 0.02], pairs: 40, documents: 20, cutShort: [0, 0]},
  fields: new Map(),
  context: {broaderOf: new Map()},
  types: new Map(),
  dates: new Map(),
  best: new Map(),
  floors: null,
  held: null,
  modelShift: null,
  mutations: [],
  skipped: ['e'],
  unweighed: [],
  unscored: [],
}

const summary = (selection: RunSelection = EVERY_FIELD) =>
  summarizeRun(outcome, selection, {
    candidates: ['a', 'b', 'c', 'd', 'e'],
  })

describe('summarizeRun', () => {
  it('names the concepts no field picks, leaving out the ones the run skipped', () => {
    expect(summary().conceptsWithoutMatches).toEqual(['d'])
    expect(summary(STRONG).conceptsWithoutMatches).toEqual(['c', 'd'])
  })

  // D37, #268: the shares are information now; only a thin calibration draws advice.
  it('carries the shares the held thresholds catch now, and the advice they give', () => {
    expect(summary().recalibration).toEqual({
      shares: outcome.currentShares,
      advice: null,
    })
  })

  // #276: a model change the run saw, or its scheme record holds.
  it('advises recalibrating on a model change', () => {
    const modelShift = {compared: 15, moved: 14, median: 0.4, at: 't'}
    const shifted = summarizeRun({...outcome, modelShift}, EVERY_FIELD, {candidates: []})
    expect(shifted.recalibration.advice).toEqual({reason: 'model', ...modelShift})
  })

  it('names the documents with a field left on its minimum tag', () => {
    expect(summary().documentsOnMinimum).toEqual(['d2'])
  })
})

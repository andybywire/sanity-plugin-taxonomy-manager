import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import type {RunOutcome} from './run'
import {DEFAULT_SELECTION_RULES, type FieldPlan, type FieldTag} from './selection'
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

function outcome(
  plans: Record<string, Record<string, FieldPlan>>,
  skipped: string[] = [],
): RunOutcome {
  return {
    calibration: CALIBRATION,
    drift: null,
    plans: new Map(
      Object.entries(plans).map(([doc, fields]) => [doc, new Map(Object.entries(fields))]),
    ),
    mutations: [],
    skipped,
  }
}

const kept: FieldTag = {concept: 'x', score: null, slot: {kind: 'existing'}, status: 'kept'}
const bumped = {concept: 'y', score: 0.2, reason: 'field-full' as const, by: 'a'}

/** All matches: d1 gains two and loses one, d2 gets its minimum tag, d3 keeps what it has. */
const all = outcome(
  {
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
    d3: {
      topics: {
        tags: [{concept: 'b', score: 0.42, slot: {kind: 'band', band: 1}, status: 'kept'}],
        removed: [],
        overLimit: false,
      },
    },
  },
  ['e'],
)

/** Strong matches only: d1 gains one, and nothing else changes. */
const strong = outcome(
  {
    d1: {topics: {tags: [kept, added('a', 0.52, 2)], removed: [bumped], overLimit: false}},
    d2: {topics: {tags: [], removed: [], overLimit: false}},
    d3: {
      topics: {
        tags: [{concept: 'b', score: 0.42, slot: {kind: 'existing'}, status: 'kept'}],
        removed: [],
        overLimit: false,
      },
    },
  },
  ['e'],
)

const summary = () =>
  summarizeRun(
    {strong, all},
    {candidates: ['a', 'b', 'c', 'd', 'e'], rules: DEFAULT_SELECTION_RULES},
  )

describe('summarizeRun', () => {
  it('counts what applying each option would do: tags added, documents changed, tags replaced', () => {
    expect(summary().all).toEqual({tagsAdded: 3, documentsChanged: 2, tagsReplaced: 1})
    expect(summary().strong).toEqual({tagsAdded: 1, documentsChanged: 1, tagsReplaced: 1})
  })

  it("sorts the tags all matches would add by strength, on the run's own calibration", () => {
    // 0.52 is strong and 0.42 good against this run's 0.5 and 0.4; against the default rules'
    // 0.54 and 0.45, neither would be. Tags kept in place aren't counted.
    expect(summary().tiers).toEqual({strong: 1, good: 1, minimum: 1})
  })

  it('names the concepts no field picks, leaving out the ones the run skipped', () => {
    expect(summary().conceptsWithoutMatches).toEqual(['d'])
  })

  it('names the documents with a field left on its minimum tag', () => {
    expect(summary().documentsOnMinimum).toEqual(['d2'])
  })
})

import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import {calibrationWrite, markClear, markWrite, scoresWrite} from './recordWrites'
import {emptyConceptRecord, markKey, withScores} from './records'

const record = withScores(emptyConceptRecord('c1'), {
  queryFingerprint: 'q1',
  self: 9.4,
  scoredAt: '2026-12-07T10:00:00Z',
  scope: ['d1'],
  scores: [{doc: 'd1', raw: 6.5, docFingerprint: 'f1'}],
})

describe('scoresWrite', () => {
  it("creates the record if it's missing, then sets what a run measured, never the marks", () => {
    expect(scoresWrite(record)).toEqual([
      {
        createIfNotExists: {
          _id: 'autoTag.c1',
          _type: 'skosConceptAutoTag',
          concept: 'c1',
          queryFingerprint: null,
          self: null,
          scoredAt: null,
          scores: [],
          marks: [],
        },
      },
      {
        patch: {
          id: 'autoTag.c1',
          set: {
            queryFingerprint: 'q1',
            self: 9.4,
            scoredAt: '2026-12-07T10:00:00Z',
            scores: record.scores,
          },
        },
      },
    ])
  })

  it('makes the set conditional on the revision read, when given one', () => {
    const [, patch] = scoresWrite(record, {ifRevisionID: 'rev-1'})
    expect(patch).toMatchObject({patch: {id: 'autoTag.c1', ifRevisionID: 'rev-1'}})
  })
})

describe('markWrite', () => {
  it('replaces any mark for the document and field by its key, then appends the new one', () => {
    const key = markKey('d1', 'topics')
    const mutations = markWrite('c1', {doc: 'd1', field: 'topics', kind: 'sticky', at: 't1'})
    expect(mutations).toEqual([
      {createIfNotExists: expect.objectContaining({_id: 'autoTag.c1', marks: []})},
      {patch: {id: 'autoTag.c1', unset: [`marks[_key=="${key}"]`]}},
      {
        patch: {
          id: 'autoTag.c1',
          setIfMissing: {marks: []},
          insert: {
            after: 'marks[-1]',
            items: [{_key: key, doc: 'd1', field: 'topics', kind: 'sticky', at: 't1'}],
          },
        },
      },
    ])
  })
})

describe('markClear', () => {
  it('removes the mark by its key, creating nothing it needs to', () => {
    const key = markKey('d1', 'topics')
    expect(markClear('c1', {doc: 'd1', field: 'topics'})).toEqual([
      {createIfNotExists: expect.objectContaining({_id: 'autoTag.c1'})},
      {patch: {id: 'autoTag.c1', unset: [`marks[_key=="${key}"]`]}},
    ])
  })
})

describe('calibrationWrite', () => {
  it("creates the scheme's record if it's missing, then sets its calibration", () => {
    const calibration: Calibration = {
      floor: 5,
      mins: [0.43, 0.51],
      shares: [0.15, 0.05],
      pairs: 100,
      documents: 25,
      concepts: 4,
      thin: false,
    }
    expect(calibrationWrite('s1', calibration, 't')).toEqual([
      {
        createIfNotExists: {
          _id: 'autoTag.s1',
          _type: 'skosConceptSchemeAutoTag',
          scheme: 's1',
          calibration: null,
          rules: null,
        },
      },
      {patch: {id: 'autoTag.s1', set: {calibration: {...calibration, at: 't'}}}},
    ])
  })
})

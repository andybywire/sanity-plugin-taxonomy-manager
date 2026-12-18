import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import {
  calibrationWrite,
  draftedWrite,
  floorsWrite,
  lastRunWrite,
  markClear,
  markWrite,
  scoresWrite,
  stagedClear,
  stagedWrite,
} from './recordWrites'
import {emptyConceptRecord, emptySchemeRecord, fieldKey, markKey, withScores} from './records'

const record = withScores(emptyConceptRecord('c1'), {
  scheme: 's1',
  queryFingerprint: 'q1',
  self: 9.4,
  scoredAt: '2026-12-07T10:00:00Z',
  scores: [{doc: 'd1', raw: 6.5, docFingerprint: 'f1', kept: true}],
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
          scoredFor: [],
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
            scoredFor: ['s1'],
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
  const calibration: Calibration = {
    floor: 5,
    mins: [0.43, 0.51],
    shares: [0.15, 0.05],
    pairs: 100,
    documents: 25,
    concepts: 4,
    thin: false,
  }

  it("creates the scheme's record if it's missing, then sets its calibration", () => {
    expect(calibrationWrite('s1', calibration, 't')).toEqual([
      {
        createIfNotExists: {
          _id: 'autoTag.s1',
          _type: 'skosConceptSchemeAutoTag',
          scheme: 's1',
          calibration: null,
          rules: null,
          lastRun: null,
          staged: null,
          floors: null,
          matching: null,
          drafted: null,
        },
      },
      {patch: {id: 'autoTag.s1', set: {calibration: {...calibration, at: 't'}}}},
    ])
  })

  // #266: a pass that recalibrates measures its floors too, and both go in one patch.
  it('sets the floors the same pass measured beside it, when given', () => {
    const [, patch] = calibrationWrite('s1', calibration, 't', {strong: 0.4, good: 0.34})
    expect(patch).toEqual({
      patch: {
        id: 'autoTag.s1',
        set: {calibration: {...calibration, at: 't'}, floors: {strong: 0.4, good: 0.34, at: 't'}},
      },
    })
  })
})

// #266, D41: a full pass that holds the calibration still refreshes the floors.
describe('floorsWrite', () => {
  it("creates the scheme's record if it's missing, then sets its floors alone", () => {
    expect(floorsWrite('s1', {strong: 0.4, good: 0.34}, 't')).toEqual([
      {createIfNotExists: emptySchemeRecord('s1')},
      {patch: {id: 'autoTag.s1', set: {floors: {strong: 0.4, good: 0.34, at: 't'}}}},
    ])
  })
})

describe('lastRunWrite', () => {
  const article = {documentType: 'article', field: 'themes'}
  const post = {documentType: 'post', field: 'topics'}

  it("creates the scheme's record if it's missing, then sets its last run whole", () => {
    const [create, patch] = lastRunWrite('s1', {at: 't', spent: 36, fields: [article, post]})
    expect(create).toEqual({createIfNotExists: emptySchemeRecord('s1')})
    expect(patch).toEqual({
      patch: {
        id: 'autoTag.s1',
        set: {
          lastRun: {
            at: 't',
            spent: 36,
            fields: [
              {_key: fieldKey('article', 'themes'), ...article},
              {_key: fieldKey('post', 'topics'), ...post},
            ],
          },
        },
      },
    })
  })

  it("keeps only each field's identity, once", () => {
    const spec = {...article, kind: 'array', limit: 3, contentFields: ['body']}
    const [, patch] = lastRunWrite('s1', {at: 't', spent: 1, fields: [spec, spec]})
    expect(patch).toMatchObject({
      patch: {set: {lastRun: {fields: [{_key: fieldKey('article', 'themes'), ...article}]}}},
    })
  })

  // A free rebuild spends nothing, and mustn't replace the configuration Reset returns to.
  it('writes nothing for a run that spent no search', () => {
    expect(lastRunWrite('s1', {at: 't', spent: 0, fields: [article]})).toEqual([])
  })
})

describe('stagedWrite and stagedClear', () => {
  it("records the release the panel staged into, creating the scheme's record if it's missing", () => {
    const staged = {release: 'rTag12345', at: 't'}
    expect(stagedWrite('s1', staged)).toEqual([
      {createIfNotExists: emptySchemeRecord('s1')},
      {patch: {id: 'autoTag.s1', set: {staged}}},
    ])
  })

  // #267: the settings staged under, and their thresholds, held in the same patch.
  it('holds the matching settings and thresholds it staged under beside it, when given', () => {
    const staged = {release: 'rTag12345', at: 't'}
    const matching = {
      settings: {
        precision: 'strict' as const,
        existingTags: 'reevaluate' as const,
        matches: 'every-field' as const,
        min: 1,
        max: 4,
      },
      thresholds: {strong: 0.478, good: 0.406},
    }
    const [, patch] = stagedWrite('s1', staged, matching)
    expect(patch).toEqual({
      patch: {id: 'autoTag.s1', set: {staged, matching: {...matching, at: 't'}}},
    })
  })

  it('clears it', () => {
    expect(stagedClear('s1')).toEqual([
      {createIfNotExists: emptySchemeRecord('s1')},
      {patch: {id: 'autoTag.s1', set: {staged: null}}},
    ])
  })
})

// #272: a drafts staging's record, set whole, and cleared once nothing in it is left.
describe('draftedWrite', () => {
  it("sets the scheme's drafted documents whole, with when", () => {
    const documents = [{_key: 'k', document: 'd1', hadDraft: false, rev: 't1', before: []}]
    expect(draftedWrite('s1', documents, 't')).toEqual([
      {createIfNotExists: emptySchemeRecord('s1')},
      {patch: {id: 'autoTag.s1', set: {drafted: {at: 't', documents}}}},
    ])
  })

  it('clears it when no document is left', () => {
    expect(draftedWrite('s1', [], 't')[1]).toEqual({
      patch: {id: 'autoTag.s1', set: {drafted: null}},
    })
  })
})

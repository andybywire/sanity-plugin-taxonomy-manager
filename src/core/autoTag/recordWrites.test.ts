import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import {
  calibrationWrite,
  draftedWrite,
  RECORD_BATCH_BYTES,
  recordBatches,
  floorsWrite,
  lastRunWrite,
  markClear,
  markWrite,
  modelShiftWrite,
  scoresAppend,
  scoresWrite,
  stagedClear,
  stagedWrite,
} from './recordWrites'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  fieldKey,
  markKey,
  scoreKey,
  withScores,
} from './records'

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
          format: 1,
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

// #283: a run saves its finished rounds as it goes, appending their entries rather than setting a
// record's scores whole each time.
describe('scoresAppend', () => {
  const searched = withScores(emptyConceptRecord('c1'), {
    scheme: 's1',
    queryFingerprint: 'q1',
    self: 9.4,
    scoredAt: '2026-12-07T10:00:00Z',
    scores: [
      {doc: 'd1', raw: 6.5, docFingerprint: 'f1', kept: true},
      {doc: 'd2', raw: 6.1, docFingerprint: 'f2', kept: false},
      {doc: 'd3', raw: 7.2, docFingerprint: 'f3', kept: true},
    ],
  })
  const entry = (doc: string) => searched.scores.find((e) => e.doc === doc)

  it("creates the record if it's missing, sets what the run measured, and appends the documents' entries", () => {
    expect(scoresAppend(searched, {documents: ['d1', 'd3'], replacing: []})).toEqual([
      {createIfNotExists: emptyConceptRecord('c1')},
      {
        patch: {
          id: 'autoTag.c1',
          set: {
            queryFingerprint: 'q1',
            self: 9.4,
            scoredAt: '2026-12-07T10:00:00Z',
            scoredFor: ['s1'],
          },
          setIfMissing: {scores: []},
        },
      },
      // In a patch of its own: Sanity's docs give no order for the operations within one patch.
      {
        patch: {
          id: 'autoTag.c1',
          insert: {after: 'scores[-1]', items: [entry('d1'), entry('d3')]},
        },
      },
    ])
  })

  it('unsets the entries a document had first, by key, so none is held twice', () => {
    const [, set] = scoresAppend(searched, {documents: ['d1'], replacing: ['d1']})
    expect(set).toMatchObject({patch: {unset: [`scores[_key=="${scoreKey('d1')}"]`]}})
    expect(entry('d1')?._key).toBe(scoreKey('d1'))
  })

  it('appends nothing for a document no scheme keeps, and only unsets what it had', () => {
    expect(entry('d2')).toBeUndefined()
    const mutations = scoresAppend(searched, {documents: ['d2'], replacing: ['d2']})
    expect(mutations).toHaveLength(2)
    expect(mutations[1]).toMatchObject({patch: {unset: [`scores[_key=="${scoreKey('d2')}"]`]}})
  })

  it('never patches the marks', () => {
    const patches = scoresAppend(searched, {documents: ['d1'], replacing: ['d1']}).filter(
      (m) => 'patch' in m,
    )
    expect(JSON.stringify(patches)).not.toMatch(/marks/)
  })
})

describe('markWrite', () => {
  it('replaces any mark for the document and field by its key, then appends the new one', () => {
    const key = markKey('d1', 'topics')
    const mutations = markWrite('c1', {doc: 'd1', field: 'topics', kind: 'pinned', at: 't1'})
    expect(mutations).toEqual([
      {createIfNotExists: expect.objectContaining({_id: 'autoTag.c1', marks: []})},
      {patch: {id: 'autoTag.c1', unset: [`marks[_key=="${key}"]`]}},
      {
        patch: {
          id: 'autoTag.c1',
          setIfMissing: {marks: []},
          insert: {
            after: 'marks[-1]',
            items: [{_key: key, doc: 'd1', field: 'topics', kind: 'pinned', at: 't1'}],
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
          format: 1,
          scheme: 's1',
          calibration: null,
          rules: null,
          lastRun: null,
          staged: null,
          floors: null,
          matching: null,
          drafted: null,
          modelShift: null,
        },
      },
      // #276: a calibration answers a model change, so it clears one.
      {patch: {id: 'autoTag.s1', set: {calibration: {...calibration, at: 't'}, modelShift: null}}},
    ])
  })

  // #266: a pass that recalibrates measures its floors too, and both go in one patch.
  it('sets the floors the same pass measured beside it, when given', () => {
    const [, patch] = calibrationWrite('s1', calibration, 't', {strong: 0.4, good: 0.34})
    expect(patch).toEqual({
      patch: {
        id: 'autoTag.s1',
        set: {
          calibration: {...calibration, at: 't'},
          floors: {strong: 0.4, good: 0.34, at: 't'},
          modelShift: null,
        },
      },
    })
  })
})

// #276: the model change a run saw, held until the next calibration clears it.
describe('modelShiftWrite', () => {
  it("creates the scheme's record if it's missing, then sets the shift, with when it was seen", () => {
    const shift = {compared: 15, moved: 14, median: 0.4}
    expect(modelShiftWrite('s1', shift, 't')).toEqual([
      {createIfNotExists: emptySchemeRecord('s1')},
      {patch: {id: 'autoTag.s1', set: {modelShift: {...shift, at: 't'}}}},
    ])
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

  // #299, D88: for "{n} of {n} eligible documents", which can't be worked out once drafted.
  it('keeps how many documents were eligible when the batch was staged', () => {
    const documents = [{_key: 'k', document: 'd1', hadDraft: false, rev: 't1', before: []}]
    expect(draftedWrite('s1', documents, 't', 78)[1]).toEqual({
      patch: {id: 'autoTag.s1', set: {drafted: {at: 't', documents, eligible: 78}}},
    })
  })
})

// #274: a mutation request may be at most 4 MB, so a run's writes go in batches under it.
describe('recordBatches', () => {
  const record = (concept: string, scores: number) =>
    scoresWrite(
      withScores(emptyConceptRecord(concept), {
        scheme: 's1',
        queryFingerprint: 'q',
        self: 9,
        scoredAt: 't',
        scores: Array.from({length: scores}, (_, i) => ({
          doc: `d${i}`,
          raw: 6,
          docFingerprint: 'f',
          kept: true,
        })),
      }),
    )
  const ids = (batches: ReturnType<typeof recordBatches>) =>
    batches.map((batch) =>
      batch.map((m) => ('createIfNotExists' in m ? `+${m.createIfNotExists._id}` : m.patch.id)),
    )
  const size = (mutations: readonly unknown[]) =>
    new TextEncoder().encode(JSON.stringify(mutations)).length

  it('holds the budget under the 4 MB a mutation request may be', () => {
    expect(RECORD_BATCH_BYTES).toBeLessThan(4_000_000)
  })

  it("keeps each record's mutations together and in order, and the scheme record's last, alone", () => {
    const calibration = calibrationWrite(
      's1',
      {
        floor: 5,
        mins: [0.4, 0.5],
        shares: [0.2, 0.08],
        pairs: 4,
        documents: 2,
        concepts: 2,
        thin: true,
      },
      't',
    )
    const mutations = [
      ...record('c1', 2),
      ...calibration,
      ...record('c2', 2),
      ...lastRunWrite('s1', {at: 't', spent: 2, fields: []}),
    ]
    expect(ids(recordBatches(mutations))).toEqual([
      ['+autoTag.c1', 'autoTag.c1', '+autoTag.c2', 'autoTag.c2'],
      ['+autoTag.s1', 'autoTag.s1', '+autoTag.s1', 'autoTag.s1'],
    ])
  })

  it('packs the concept records into as few batches as fit the budget, in order', () => {
    const mutations = [...record('c1', 30), ...record('c2', 30), ...record('c3', 30)]
    const one = size(record('c1', 30))
    const batches = recordBatches(mutations, one * 2 + 100)
    expect(ids(batches)).toEqual([
      ['+autoTag.c1', 'autoTag.c1', '+autoTag.c2', 'autoTag.c2'],
      ['+autoTag.c3', 'autoTag.c3'],
    ])
    for (const batch of batches) expect(size(batch)).toBeLessThanOrEqual(one * 2 + 100)
  })

  it('sends a record bigger than the budget alone, rather than split it', () => {
    const batches = recordBatches(
      [...record('c1', 2), ...record('big', 200)],
      size(record('c1', 2)) + 10,
    )
    expect(ids(batches)).toEqual([
      ['+autoTag.c1', 'autoTag.c1'],
      ['+autoTag.big', 'autoTag.big'],
    ])
  })

  it('sends nothing for no writes', () => {
    expect(recordBatches([])).toEqual([])
  })
})

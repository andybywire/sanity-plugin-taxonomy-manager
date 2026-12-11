import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import {hashText} from './fingerprint'
import type {ScoreMatrix} from './matrix'
import {
  CONCEPT_RECORD_TYPE,
  RETAINED_PER_DOCUMENT,
  SCHEME_RECORD_TYPE,
  currentScores,
  emptyConceptRecord,
  emptySchemeRecord,
  fieldMarks,
  recordId,
  retainScores,
  schemeRecordWithCalibration,
  withMark,
  withoutMark,
  withScores,
  type ConceptRecord,
} from './records'

const run = (over: Partial<Parameters<typeof withScores>[1]> = {}) => ({
  queryFingerprint: 'q1',
  self: 9.5,
  scoredAt: '2026-12-06T10:00:00Z',
  scope: ['d1', 'd2'],
  scores: [
    {doc: 'd2', raw: 6.5, docFingerprint: 'f2'},
    {doc: 'd1', raw: 7, docFingerprint: 'f1'},
  ],
  ...over,
})

describe('recordId', () => {
  it("prefixes the owner's published id with autoTag., which keeps it private in a public dataset", () => {
    expect(recordId('skosConceptb0ab1a4c00ba')).toBe('autoTag.skosConceptb0ab1a4c00ba')
    expect(recordId('4ce68dd7-b2f2-47ef-9eba-a5da950244a1')).toBe(
      'autoTag.4ce68dd7-b2f2-47ef-9eba-a5da950244a1',
    )
  })

  it('refuses a draft or version id, or one Sanity would not accept', () => {
    expect(() => recordId('drafts.abc')).toThrow(RangeError)
    expect(() => recordId('versions.rX.abc')).toThrow(RangeError)
    expect(() => recordId('has space')).toThrow(RangeError)
    expect(() => recordId('x'.repeat(125))).toThrow(RangeError)
  })
})

describe('empty records', () => {
  it('names the record types the plugin registers, and holds ids as strings', () => {
    expect(emptyConceptRecord('c1')).toEqual({
      _id: 'autoTag.c1',
      _type: CONCEPT_RECORD_TYPE,
      concept: 'c1',
      queryFingerprint: null,
      self: null,
      scoredAt: null,
      scores: [],
      marks: [],
    })
    expect(CONCEPT_RECORD_TYPE).toBe('skosConceptAutoTag')
    expect(emptySchemeRecord('s1')).toEqual({
      _id: 'autoTag.s1',
      _type: SCHEME_RECORD_TYPE,
      scheme: 's1',
      calibration: null,
      rules: null,
      lastRun: null,
      staged: null,
    })
    expect(SCHEME_RECORD_TYPE).toBe('skosConceptSchemeAutoTag')
  })
})

describe('retainScores', () => {
  // Two documents and three concepts; keep each document's top two.
  const matrix: ScoreMatrix = {
    docs: [{id: 'd1'}, {id: 'd2'}],
    concepts: [
      {id: 'a', broader: [], self: 9, scores: {d1: 8, d2: 5}},
      {id: 'b', broader: [], self: 7, scores: {d1: 6, d2: 6.5}},
      {id: 'c', broader: [], self: 9, scores: {d1: 5.5, d2: 7}},
    ],
  }

  it(`keeps each document's top ${RETAINED_PER_DOCUMENT} concepts by anchored score, by default`, () => {
    expect(RETAINED_PER_DOCUMENT).toBe(12)
  })

  it("keeps each document's best concepts, ranked on the anchored scale, filed by concept", () => {
    // d1: a 0.75, b 0.5, c 0.125; d2: b 0.75, c 0.5, a 0
    const retained = retainScores(matrix, 5, 2)
    expect(retained).toEqual(
      new Map([
        ['a', [{doc: 'd1', raw: 8}]],
        [
          'b',
          [
            {doc: 'd1', raw: 6},
            {doc: 'd2', raw: 6.5},
          ],
        ],
        ['c', [{doc: 'd2', raw: 7}]],
      ]),
    )
  })

  it('lists every concept, even one no document kept, so its old scores are cleared', () => {
    // d1 keeps a, d2 keeps b, and no document keeps c.
    const retained = retainScores(matrix, 5, 1)
    expect([...retained.keys()]).toEqual(['a', 'b', 'c'])
    expect(retained.get('b')).toEqual([{doc: 'd2', raw: 6.5}])
    expect(retained.get('c')).toEqual([])
  })
})

describe('withScores', () => {
  it("records a run's scores, keyed by document, in document order", () => {
    const record = withScores(emptyConceptRecord('c1'), run())
    expect(record).toMatchObject({
      queryFingerprint: 'q1',
      self: 9.5,
      scoredAt: '2026-12-06T10:00:00Z',
    })
    expect(record.scores).toEqual([
      {_key: hashText('d1'), doc: 'd1', raw: 7, docFingerprint: 'f1'},
      {_key: hashText('d2'), doc: 'd2', raw: 6.5, docFingerprint: 'f2'},
    ])
  })

  it("replaces the documents in the run's scope and keeps the rest", () => {
    const before = withScores(emptyConceptRecord('c1'), run())
    const after = withScores(
      before,
      run({scope: ['d2', 'd3'], scores: [{doc: 'd3', raw: 8, docFingerprint: 'f3'}]}),
    )
    // d2 was in scope and not kept, so it goes; d1 was outside it.
    expect(after.scores.map((s) => s.doc)).toEqual(['d1', 'd3'])
  })

  it('drops every earlier score when the query changed, since they answered another query', () => {
    const before = withScores(emptyConceptRecord('c1'), run())
    const after = withScores(
      before,
      run({
        queryFingerprint: 'q2',
        scope: ['d3'],
        scores: [{doc: 'd3', raw: 8, docFingerprint: 'f3'}],
      }),
    )
    expect(after.scores.map((s) => s.doc)).toEqual(['d3'])
  })

  it('keeps the marks', () => {
    const marked = withMark(emptyConceptRecord('c1'), {
      doc: 'd1',
      field: 'topics',
      kind: 'sticky',
      at: 't',
    })
    expect(withScores(marked, run()).marks).toEqual(marked.marks)
  })
})

describe('currentScores', () => {
  it("keeps only the scores whose document hasn't changed since", () => {
    const record = withScores(emptyConceptRecord('c1'), run())
    const fingerprints = new Map([
      ['d1', 'f1'],
      ['d2', 'changed'],
    ])
    expect(currentScores(record, fingerprints).map((s) => s.doc)).toEqual(['d1'])
  })
})

describe('marks', () => {
  const sticky = {doc: 'd1', field: 'topics', kind: 'sticky' as const, at: 't1'}

  it('sets one mark per document and field, replacing the one before', () => {
    const once = withMark(emptyConceptRecord('c1'), sticky)
    expect(once.marks).toEqual([{_key: hashText('d1\ntopics'), ...sticky}])
    const changed = withMark(once, {...sticky, kind: 'excluded', at: 't2'})
    expect(changed.marks).toEqual([
      {_key: hashText('d1\ntopics'), doc: 'd1', field: 'topics', kind: 'excluded', at: 't2'},
    ])
  })

  it('keeps marks on other fields of the same document apart', () => {
    const both = withMark(withMark(emptyConceptRecord('c1'), sticky), {...sticky, field: 'primary'})
    expect(both.marks.map((m) => m.field)).toEqual(['topics', 'primary'])
  })

  it('clears a mark', () => {
    const marked = withMark(emptyConceptRecord('c1'), sticky)
    expect(withoutMark(marked, {doc: 'd1', field: 'topics'}).marks).toEqual([])
    expect(withoutMark(marked, {doc: 'd1', field: 'primary'}).marks).toEqual(marked.marks)
  })

  it("collects one field's marks across the concepts' records", () => {
    const records: ConceptRecord[] = [
      withMark(emptyConceptRecord('a'), sticky),
      withMark(emptyConceptRecord('b'), {...sticky, kind: 'excluded'}),
      withMark(emptyConceptRecord('c'), {...sticky, field: 'primary'}),
      withMark(emptyConceptRecord('d'), {...sticky, doc: 'd2'}),
    ]
    expect(fieldMarks(records, 'd1', 'topics')).toEqual({
      sticky: new Set(['a']),
      excluded: new Set(['b']),
    })
  })
})

describe('schemeRecordWithCalibration', () => {
  it('holds the calibration and when it was made', () => {
    const calibration: Calibration = {
      floor: 5,
      mins: [0.43, 0.51],
      shares: [0.151, 0.049],
      pairs: 4964,
      documents: 73,
      concepts: 68,
      thin: false,
    }
    expect(schemeRecordWithCalibration(emptySchemeRecord('s1'), calibration, 't')).toMatchObject({
      calibration: {...calibration, at: 't'},
      rules: null,
    })
  })
})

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
  heldFloors,
  heldMatching,
  heldModelShift,
  recordedDrafts,
  fieldMarks,
  isCurrentFor,
  recordId,
  retainScores,
  schemeRecordWithCalibration,
  withMark,
  withoutMark,
  withScores,
  type ConceptRecord,
  type SchemeRecord,
} from './records'

const run = (over: Partial<Parameters<typeof withScores>[1]> = {}) => ({
  scheme: 's1',
  queryFingerprint: 'q1',
  self: 9.5,
  scoredAt: '2026-12-06T10:00:00Z',
  scores: [
    {doc: 'd2', raw: 6.5, docFingerprint: 'f2', kept: true},
    {doc: 'd1', raw: 7, docFingerprint: 'f1', kept: true},
  ],
  ...over,
})

/** One document's score, as a run that searched it reports it. */
const searched = (
  doc: string,
  raw: number,
  kept: boolean,
  docFingerprint = `f${doc.slice(1)}`,
) => ({
  doc,
  raw,
  docFingerprint,
  kept,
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
      scoredFor: [],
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
      floors: null,
      matching: null,
      drafted: null,
      modelShift: null,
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
  it("records a run's kept scores, keyed by document, in document order, with the scheme that kept them", () => {
    const record = withScores(emptyConceptRecord('c1'), run())
    expect(record).toMatchObject({
      queryFingerprint: 'q1',
      self: 9.5,
      scoredAt: '2026-12-06T10:00:00Z',
      scoredFor: ['s1'],
    })
    expect(record.scores).toEqual([
      {_key: hashText('d1'), doc: 'd1', raw: 7, docFingerprint: 'f1', keptBy: ['s1']},
      {_key: hashText('d2'), doc: 'd2', raw: 6.5, docFingerprint: 'f2', keptBy: ['s1']},
    ])
  })

  it('rewrites the documents the run searched, deletes those no scheme keeps, and leaves the rest', () => {
    const before = withScores(emptyConceptRecord('c1'), run())
    const after = withScores(
      before,
      run({scores: [searched('d2', 6.5, false), searched('d3', 8, true)]}),
    )
    // d2 was searched and not kept, by its only scheme, so it goes; d1 wasn't searched.
    expect(after.scores.map((s) => s.doc)).toEqual(['d1', 'd3'])
  })

  it('drops every earlier score when the query changed, and lists only the scheme that ran', () => {
    const before = withScores(
      withScores(emptyConceptRecord('c1'), run()),
      run({scheme: 's2', scores: [searched('d1', 7, true)]}),
    )
    expect(before.scoredFor).toEqual(['s1', 's2'])
    const after = withScores(
      before,
      run({scheme: 's2', queryFingerprint: 'q2', scores: [searched('d3', 8, true)]}),
    )
    expect(after.scores.map((s) => [s.doc, s.keptBy])).toEqual([['d3', ['s2']]])
    expect(after.scoredFor).toEqual(['s2'])
  })

  describe('a concept several schemes share', () => {
    const keptByS1 = withScores(emptyConceptRecord('c1'), run({scores: [searched('d1', 7, true)]}))

    it("keeps another scheme's entry for a document this scheme searched and doesn't keep, with the fresh score", () => {
      const after = withScores(keptByS1, run({scheme: 's2', scores: [searched('d1', 7.01, false)]}))
      expect(after.scores).toEqual([
        {_key: hashText('d1'), doc: 'd1', raw: 7.01, docFingerprint: 'f1', keptBy: ['s1']},
      ])
      expect(after.scoredFor).toEqual(['s1', 's2'])
    })

    it('adds this scheme beside another that already keeps the document', () => {
      const after = withScores(keptByS1, run({scheme: 's2', scores: [searched('d1', 7, true)]}))
      expect(after.scores[0].keptBy).toEqual(['s1', 's2'])
    })

    it('removes only this scheme when it stops keeping a document', () => {
      const both = withScores(keptByS1, run({scheme: 's2', scores: [searched('d1', 7, true)]}))
      const after = withScores(both, run({scores: [searched('d1', 7, false)]}))
      expect(after.scores[0].keptBy).toEqual(['s2'])
    })

    it('clears other schemes from a document whose text changed, since they decided on the old text', () => {
      const kept = withScores(
        keptByS1,
        run({scheme: 's2', scores: [searched('d1', 6.8, true, 'f1-edited')]}),
      )
      expect(kept.scores).toEqual([
        {_key: hashText('d1'), doc: 'd1', raw: 6.8, docFingerprint: 'f1-edited', keptBy: ['s2']},
      ])
      const notKept = withScores(
        keptByS1,
        run({scheme: 's2', scores: [searched('d1', 6.8, false, 'f1-edited')]}),
      )
      expect(notKept.scores).toEqual([])
    })
  })

  it('keeps the marks', () => {
    const marked = withMark(emptyConceptRecord('c1'), {
      doc: 'd1',
      field: 'topics',
      kind: 'pinned',
      at: 't',
    })
    expect(withScores(marked, run()).marks).toEqual(marked.marks)
  })
})

describe('isCurrentFor', () => {
  const record = withScores(emptyConceptRecord('c1'), run())

  it("is true for a scheme that has searched the concept's current query", () => {
    expect(isCurrentFor(record, 'q1', 's1')).toBe(true)
  })

  it('is false for another scheme, even with the query current, since it never chose what to keep', () => {
    expect(isCurrentFor(record, 'q1', 's2')).toBe(false)
  })

  it('is false for another query, or a record never scored', () => {
    expect(isCurrentFor(record, 'q2', 's1')).toBe(false)
    expect(isCurrentFor(emptyConceptRecord('c1'), 'q1', 's1')).toBe(false)
  })
})

describe('currentScores', () => {
  it("keeps the scheme's own entries whose document hasn't changed since", () => {
    const record = withScores(
      withScores(emptyConceptRecord('c1'), run()),
      run({scheme: 's2', scores: [searched('d3', 8, true)]}),
    )
    const fingerprints = new Map([
      ['d1', 'f1'],
      ['d2', 'changed'],
      ['d3', 'f3'],
    ])
    expect(currentScores(record, 's1', fingerprints).map((s) => s.doc)).toEqual(['d1'])
    expect(currentScores(record, 's2', fingerprints).map((s) => s.doc)).toEqual(['d3'])
  })

  // #280, D62: a run past a search's nearest 200, before zeros were dropped, could store one.
  it('leaves out a stored score of 0, which was never a score', () => {
    const record = withScores(
      emptyConceptRecord('c1'),
      run({scores: [searched('d1', 7, true), searched('d2', 0, true)]}),
    )
    const fingerprints = new Map([
      ['d1', 'f1'],
      ['d2', 'f2'],
    ])
    expect(currentScores(record, 's1', fingerprints).map((s) => s.doc)).toEqual(['d1'])
  })
})

describe('marks', () => {
  const pinned = {doc: 'd1', field: 'topics', kind: 'pinned' as const, at: 't1'}

  it('sets one mark per document and field, replacing the one before', () => {
    const once = withMark(emptyConceptRecord('c1'), pinned)
    expect(once.marks).toEqual([{_key: hashText('d1\ntopics'), ...pinned}])
    const changed = withMark(once, {...pinned, kind: 'blocked', at: 't2'})
    expect(changed.marks).toEqual([
      {_key: hashText('d1\ntopics'), doc: 'd1', field: 'topics', kind: 'blocked', at: 't2'},
    ])
  })

  it('keeps marks on other fields of the same document apart', () => {
    const both = withMark(withMark(emptyConceptRecord('c1'), pinned), {...pinned, field: 'primary'})
    expect(both.marks.map((m) => m.field)).toEqual(['topics', 'primary'])
  })

  it('clears a mark', () => {
    const marked = withMark(emptyConceptRecord('c1'), pinned)
    expect(withoutMark(marked, {doc: 'd1', field: 'topics'}).marks).toEqual([])
    expect(withoutMark(marked, {doc: 'd1', field: 'primary'}).marks).toEqual(marked.marks)
  })

  it("collects one field's marks across the concepts' records", () => {
    const records: ConceptRecord[] = [
      withMark(emptyConceptRecord('a'), pinned),
      withMark(emptyConceptRecord('b'), {...pinned, kind: 'blocked'}),
      withMark(emptyConceptRecord('c'), {...pinned, field: 'primary'}),
      withMark(emptyConceptRecord('d'), {...pinned, doc: 'd2'}),
    ]
    expect(fieldMarks(records, 'd1', 'topics')).toEqual({
      pinned: new Set(['a']),
      blocked: new Set(['b']),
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

// #266: the floors a full pass measured, as a run takes them.
describe('heldFloors', () => {
  it("gives a scheme record's floors, without when they were measured", () => {
    const record = {...emptySchemeRecord('s1'), floors: {strong: 0.4, good: 0.34, at: 't'}}
    expect(heldFloors(record)).toEqual({strong: 0.4, good: 0.34})
  })

  it('gives none for a record without them, or no record', () => {
    expect(heldFloors(emptySchemeRecord('s1'))).toBeNull()
    expect(heldFloors({...emptySchemeRecord('s1'), floors: undefined})).toBeNull()
    expect(heldFloors(null)).toBeNull()
  })
})

// #267: the settings last staged under, and their thresholds, as a run takes them.
// #276: the model change a run saw, held until the next calibration.
describe('heldModelShift', () => {
  it("gives a scheme record's model shift, with when it was seen", () => {
    const modelShift = {compared: 15, moved: 14, median: 0.4, at: 't'}
    expect(heldModelShift({...emptySchemeRecord('s1'), modelShift})).toEqual(modelShift)
  })

  it('gives none for a record without one, or no record', () => {
    expect(heldModelShift(emptySchemeRecord('s1'))).toBeNull()
    expect(heldModelShift({...emptySchemeRecord('s1'), modelShift: undefined})).toBeNull()
    expect(heldModelShift(null)).toBeNull()
  })
})

describe('heldMatching', () => {
  const settings = {
    precision: 'acceptable' as const,
    existingTags: 'keep' as const,
    matches: 'strong' as const,
    min: 0,
    max: 6,
  }
  const thresholds = {strong: 0.46, good: 0.39}

  it("gives a scheme record's held settings and thresholds, without when they were staged", () => {
    const record = {...emptySchemeRecord('s1'), matching: {settings, thresholds, at: 't'}}
    expect(heldMatching(record)).toEqual({settings, thresholds})
  })

  it('gives none for a record without them, or no record', () => {
    expect(heldMatching(emptySchemeRecord('s1'))).toBeNull()
    expect(heldMatching({...emptySchemeRecord('s1'), matching: undefined})).toBeNull()
    expect(heldMatching(null)).toBeNull()
  })

  // #318, D110: the default changed, and what a scheme was staged under doesn't.
  describe('settings saved before the default was Strong matches', () => {
    const was = {
      precision: 'strict' as const,
      existingTags: 'reevaluate' as const,
      matches: 'every-field' as const,
      min: 1,
      max: 4,
    }
    /** As a record might hold them: some missing, or `null` as GROQ gives a missing one. */
    const saved = (held: unknown) =>
      heldMatching({
        ...emptySchemeRecord('s1'),
        matching: {settings: held, thresholds, at: 't'} as unknown as SchemeRecord['matching'],
      })?.settings

    it('stay as they are', () => {
      expect(saved(was)).toEqual(was)
      expect(saved({...was, matches: 'strong', min: 0})).toEqual({
        ...was,
        matches: 'strong',
        min: 0,
      })
    })

    it('fill a missing one with the default they were saved under, not today’s', () => {
      expect(saved({precision: 'rigorous', max: 6})).toEqual({
        ...was,
        precision: 'rigorous',
        max: 6,
      })
      expect(saved({...was, matches: null, min: null})).toEqual(was)
      expect(saved({min: 0})).toEqual({...was, min: 0})
      expect(saved(undefined)).toEqual(was)
    })
  })
})

// #272: what a drafts staging changed, as undo and publish read it.
describe('recordedDrafts', () => {
  it("gives a scheme record's drafted documents, or none", () => {
    const documents = [{_key: 'k', document: 'd1', hadDraft: false, rev: 't1', before: []}]
    const record = {...emptySchemeRecord('s1'), drafted: {at: 't', documents}}
    expect(recordedDrafts(record)).toEqual(documents)
    expect(recordedDrafts(emptySchemeRecord('s1'))).toEqual([])
    expect(recordedDrafts({...emptySchemeRecord('s1'), drafted: undefined})).toEqual([])
    expect(recordedDrafts(null)).toEqual([])
  })
})

import {describe, expect, it} from 'vitest'

import {withCalibration, type Calibration} from './calibration'
import {conceptFingerprint} from './fingerprint'
import type {RecordMutation} from './recordWrites'
import {emptyConceptRecord, scoreKey, withMark, withScores, type ConceptRecord} from './records'
import {
  assembleRun,
  chunkSearches,
  costsNothing,
  firstSearches,
  narrowOutcome,
  planRun,
  withText,
  roundsWrite,
  searchRounds,
  selectRun,
  shortlistSearches,
  storedOutcome,
  type RoundsSave,
  type RunConcept,
  type SearchRound,
  type RunDocument,
  type RunInput,
  type RunOutcome,
  UnmatchedRunError,
} from './run'
import type {ForwardScores} from './search'
import {DEFAULT_SELECTION_RULES, EXISTING_TAGS, MATCHES, type FieldPlan} from './selection'
import {
  calibratedThresholds,
  DEFAULT_SELECTION_SETTINGS,
  selectWithSettings,
  settingsRules,
  thresholdsFor,
} from './settings'

/** A leaf concept, with a definition so its query text is more than its label. */
const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id.toUpperCase(),
  definition: `${id} defined.`,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})

const doc = (id: string, over: Partial<RunDocument> = {}): RunDocument => ({
  id,
  type: 'article',
  fingerprint: `fp-${id}`,
  chunks: [`${id} text.`],
  fields: [{field: 'topics', existing: [], limit: null}],
  ...over,
})

const HELD: Calibration = {
  floor: 5,
  mins: [0.45, 0.54],
  shares: [0.15, 0.05],
  pairs: 6,
  documents: 2,
  concepts: 3,
  thin: true,
}

/** A concept's record holding current scores for the given documents, kept by `scheme`. */
function recorded(
  c: RunConcept,
  self: number,
  scores: Record<string, number>,
  scheme = 'scheme',
): ConceptRecord {
  return withScores(emptyConceptRecord(c.id), {
    scheme,
    queryFingerprint: conceptFingerprint(c),
    self,
    scoredAt: 't0',
    scores: Object.entries(scores).map(([d, raw]) => ({
      doc: d,
      raw,
      docFingerprint: `fp-${d}`,
      kept: true,
    })),
  })
}

const A = concept('a')
const B = concept('b')
const C = concept('c')
const GROUP = concept('group', {top: true, hasNarrower: true})

const input = (over: Partial<RunInput> = {}): RunInput => ({
  scheme: 'scheme',
  concepts: [A, B, C, GROUP],
  documents: [doc('d1'), doc('d2')],
  records: [],
  calibration: null,
  rules: DEFAULT_SELECTION_RULES,
  recalibrate: false,
  cap: 100,
  floors: null,
  held: null,
  modelShift: null,
  ...over,
})

/** Records that make d1 and d2 current for every candidate. */
const currentRecords = () => [
  recorded(A, 9, {d1: 8, d2: 6}),
  recorded(B, 9, {d1: 6, d2: 8}),
  recorded(C, 9, {d1: 5.5, d2: 5.5}),
]

// D118: one blank article cost a scheme's whole refresh, every time, and never got a score.
describe('withText', () => {
  it('leaves out documents with nothing to embed, and counts them', () => {
    const documents = [doc('d1'), doc('new', {blank: true, chunks: []}), doc('d2')]
    expect(withText(documents)).toEqual({documents: [doc('d1'), doc('d2')], blank: 1})
    expect(planRun(input({...withText(documents)}))).toMatchObject({
      blank: 1,
      staleDocuments: ['d1', 'd2'],
    })
    expect(planRun(input())).not.toHaveProperty('blank')
  })
})

describe('planRun', () => {
  // D121: its search has nothing to query with, and failed the run after others were paid for.
  it('searches for no concept without any text', () => {
    const blank = concept('blank', {prefLabel: ' ', definition: null})
    expect(planRun(input({concepts: [A, blank, B]})).candidates).toEqual(['a', 'b'])
  })

  it('makes a first run a full pass that calibrates, one search per candidate', () => {
    expect(planRun(input())).toEqual({
      mode: 'full',
      calibrate: true,
      candidates: ['a', 'b', 'c'],
      staleConcepts: ['a', 'b', 'c'],
      staleDocuments: ['d1', 'd2'],
      documentPath: null,
      estimate: 3,
      overCap: false,
      changes: {
        concepts: {added: ['a', 'b', 'c'], edited: []},
        documents: {
          added: [
            {id: 'd1', type: 'article'},
            {id: 'd2', type: 'article'},
          ],
          edited: [],
        },
      },
    })
  })

  it('makes a recalibration a full pass too, whatever is current', () => {
    const plan = planRun(input({calibration: HELD, records: currentRecords(), recalibrate: true}))
    expect(plan).toMatchObject({mode: 'full', calibrate: true, estimate: 3})
    // Asked for, not included in a refresh.
    expect(plan.calibrationIncluded).toBeUndefined()
  })

  it('spends nothing when nothing changed', () => {
    const plan = planRun(input({calibration: HELD, records: currentRecords()}))
    expect(plan).toMatchObject({
      mode: 'none',
      calibrate: false,
      staleConcepts: [],
      staleDocuments: [],
      estimate: 0,
    })
  })

  it('searches a concept whose query changed over every document', () => {
    const records = currentRecords()
    const changedB = {...B, definition: 'B, defined anew.'}
    const plan = planRun(input({calibration: HELD, records, concepts: [A, changedB, C, GROUP]}))
    expect(plan).toMatchObject({
      mode: 'incremental',
      staleConcepts: ['b'],
      staleDocuments: [],
      estimate: 1,
    })
  })

  // D41: one search per candidate, narrowed to the edited documents, costs a full pass anyway. D95:
  // those are the searches a recalibration needs, so it recalibrates too.
  it('makes an update that would cost as much as a full pass into one, recalibrating (#303)', () => {
    const documents = [doc('d1', {fingerprint: 'fp-d1-edited'}), doc('d2')]
    const plan = planRun(input({calibration: HELD, records: currentRecords(), documents}))
    // Shortlisting would cost a chunk search plus up to every candidate: no cheaper than 3.
    expect(plan).toMatchObject({
      mode: 'full',
      calibrate: true,
      calibrationIncluded: true,
      staleConcepts: ['a', 'b', 'c'],
      staleDocuments: ['d1'],
      documentPath: null,
      estimate: 3,
    })
    expect(plan.changes.documents.edited).toEqual([{id: 'd1', type: 'article'}])
  })

  it('shortlists a few edited documents against a large vocabulary', () => {
    const many = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const records = many.map((c) => recorded(c, 9, {d1: 6, d2: 6}))
    const documents = [
      doc('d1', {fingerprint: 'fp-d1-edited', chunks: ['one.', 'two.']}),
      doc('d2'),
    ]
    const plan = planRun(input({calibration: HELD, records, documents, concepts: many}))
    // Two chunk searches, then up to the shortlist of 15: 17 against 40.
    expect(plan).toMatchObject({documentPath: 'shortlist', estimate: 17})
  })

  // #306: a search for one, narrowed to the document, would tell its fields nothing.
  describe('with tags pinned and concepts blocked in an edited document', () => {
    const many = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const topics = {field: 'topics', existing: ['k30', 'k31'], limit: null}
    const chunks = new Map([['d1', [many.map((c, i) => ({concept: c.id, score: 8 - i / 10}))]]])
    const marked = (marks: Record<string, 'pinned' | 'blocked'>, fields = [topics]) =>
      input({
        calibration: HELD,
        concepts: many,
        documents: [doc('d1', {fingerprint: 'fp-d1-edited', fields}), doc('d2')],
        records: many.map((c) => {
          const record = recorded(c, 9, {d1: 6, d2: 6})
          const kind = marks[c.id]
          return kind ? withMark(record, {doc: 'd1', field: 'topics', kind, at: 't'}) : record
        }),
      })
    const searched = (run: RunInput) =>
      shortlistSearches(run, planRun(run), chunks).map((r) => r.concept)

    it('searches for neither, and gives their places to the next in line', () => {
      const open = marked({})
      expect(planRun(open).estimate).toBe(18)
      expect(searched(open)).toEqual([...many.slice(0, 15).map((c) => c.id), 'k30', 'k31'])
      const run = marked({k30: 'pinned', k0: 'blocked'})
      expect(planRun(run).estimate).toBe(17)
      expect(searched(run)).toEqual([...many.slice(1, 16).map((c) => c.id), 'k31'])
    })

    it('still searches for one another field could take', () => {
      const themes = {field: 'themes', existing: [], limit: null}
      const run = marked({k30: 'pinned', k0: 'blocked'}, [topics, themes])
      expect(searched(run)).toEqual(expect.arrayContaining(['k0', 'k30']))
    })

    it('doesn’t list a pinned tag as one it never weighed', () => {
      const run = marked({k30: 'pinned'})
      const plan = planRun(run)
      const forward = new Map(
        shortlistSearches(run, plan, chunks).map((r) => [
          r.concept,
          {self: 9, scores: r.concept === 'k31' ? new Map() : new Map([['d1', 7]])},
        ]),
      )
      expect(assembleRun({...run, now: 't1'}, plan, {forward}).unweighed).toEqual([
        {document: 'd1', field: 'topics', concept: 'k31'},
      ])
    })
  })

  it('treats a document no record has scored as new', () => {
    const documents = [doc('d1'), doc('d2'), doc('d3')]
    const plan = planRun(input({calibration: HELD, records: currentRecords(), documents}))
    expect(plan.staleDocuments).toEqual(['d3'])
  })

  // D30, D34: the panel says, per type, which documents are new and which were edited.
  describe('what changed since the records were written', () => {
    it('tells added documents from edited ones, with their types', () => {
      const documents = [
        doc('d1', {fingerprint: 'fp-d1-edited'}),
        doc('d2'),
        doc('d3', {type: 'post'}),
      ]
      const plan = planRun(input({calibration: HELD, records: currentRecords(), documents}))
      expect(plan.changes.documents).toEqual({
        added: [{id: 'd3', type: 'post'}],
        edited: [{id: 'd1', type: 'article'}],
      })
    })

    // Re-scoring an edited document keeps other concepts' older entries (D22).
    it("doesn't count a document as edited when a record also holds its current fingerprint", () => {
      const records = currentRecords()
      records[0] = recorded(A, 9, {d1: 8, d2: 6})
      records[1] = withScores(records[1], {
        scheme: 'scheme',
        queryFingerprint: conceptFingerprint(B),
        self: 9,
        scoredAt: 't0',
        scores: [{doc: 'd1', raw: 6, docFingerprint: 'fp-d1-older', kept: true}],
      })
      const plan = planRun(input({calibration: HELD, records}))
      expect(plan.changes.documents.edited).toEqual([])
    })

    it('tells added concepts from edited ones', () => {
      const D = concept('d')
      const changedB = {...B, definition: 'B, defined anew.'}
      // c has no record; d's record holds only an author's mark, so it was never scored.
      const records = [
        recorded(A, 9, {d1: 8, d2: 6}),
        recorded(B, 9, {d1: 6, d2: 8}),
        withMark(emptyConceptRecord('d'), {doc: 'd1', field: 'topics', kind: 'pinned', at: 't'}),
      ]
      const plan = planRun(
        input({calibration: HELD, records, concepts: [A, changedB, C, D, GROUP]}),
      )
      expect(plan.changes.concepts).toEqual({added: ['c', 'd'], edited: ['b']})
    })

    it('says nothing changed when nothing did', () => {
      const plan = planRun(input({calibration: HELD, records: currentRecords()}))
      expect(plan.changes).toEqual({
        concepts: {added: [], edited: []},
        documents: {added: [], edited: []},
      })
    })

    it('says what changed on a recalibration too', () => {
      const documents = [doc('d1', {fingerprint: 'fp-d1-edited'}), doc('d2')]
      const plan = planRun(
        input({calibration: HELD, records: currentRecords(), documents, recalibrate: true}),
      )
      expect(plan.mode).toBe('full')
      expect(plan.changes.documents).toEqual({added: [], edited: [{id: 'd1', type: 'article'}]})
    })

    // Its only scores are from a concept since edited: it's searched again, but didn't change.
    it('counts a document re-scored only because its concepts were edited as neither', () => {
      const changedA = {...A, definition: 'A, defined anew.'}
      const records = [recorded(A, 9, {d1: 8}), recorded(B, 9, {d2: 8}), recorded(C, 9, {d2: 5.5})]
      const plan = planRun(input({calibration: HELD, records, concepts: [changedA, B, C, GROUP]}))
      expect(plan.staleDocuments).toEqual(['d1'])
      expect(plan.changes.documents).toEqual({added: [], edited: []})
    })
  })

  it('refuses nothing itself, but says when the estimate is over the cap', () => {
    expect(planRun(input({cap: 2})).overCap).toBe(true)
    expect(planRun(input({cap: 3})).overCap).toBe(false)
  })
})

// D37: how many pairs the held thresholds catch now, counted free from the scores held.
describe('the shares the held thresholds catch now', () => {
  it('counts the pairs clearing each threshold, over every document and candidate', () => {
    // On the held floor of 5: a/d1 and b/d2 score 0.75, clearing both 0.45 and 0.54.
    const run = input({calibration: HELD, records: currentRecords()})
    const outcome = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
    expect(outcome.currentShares).toEqual({
      shares: [2 / 6, 2 / 6],
      pairs: 6,
      documents: 2,
      cutShort: [0, 0],
    })
  })

  // Records keep each document's best 12 concepts: past that, a count can only be a minimum.
  it('counts a document whose every kept score clears a threshold as possibly cut short', () => {
    const many = Array.from({length: 14}, (_, i) => concept(`k${i}`))
    const records = many.map((c, i) => recorded(c, 9, i < 12 ? {d1: 8, d2: 5.2} : {}))
    const run = input({calibration: HELD, records, concepts: many})
    const outcome = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
    expect(outcome.currentShares).toEqual({
      shares: [12 / 28, 12 / 28],
      pairs: 28,
      documents: 2,
      cutShort: [1, 1],
    })
  })
})

describe('costsNothing', () => {
  it('is true of a plan with nothing to search or calibrate', () => {
    expect(costsNothing(planRun(input({calibration: HELD, records: currentRecords()})))).toBe(true)
  })

  it('is false of a plan that searches', () => {
    expect(costsNothing(planRun(input({calibration: HELD})))).toBe(false)
    expect(costsNothing(planRun(input()))).toBe(false)
  })

  // A scheme with no candidates plans a full pass of no searches, which can't calibrate.
  it('is false of a plan that calibrates, even one with no searches', () => {
    const plan = planRun(input({concepts: [GROUP]}))
    expect(plan).toMatchObject({calibrate: true, estimate: 0})
    expect(costsNothing(plan)).toBe(false)
  })
})

describe('the searches a run sends', () => {
  it('sends a full pass as one forward search per candidate over every document', () => {
    const run = input()
    const searches = firstSearches(run, planRun(run))
    expect(searches.map((s) => [s.concept, s.scope])).toEqual([
      ['a', {ids: ['d1', 'd2']}],
      ['b', {ids: ['d1', 'd2']}],
      ['c', {ids: ['d1', 'd2']}],
    ])
    expect(searches[0].text).toBe('A\n\na defined.')
  })

  it('searches every candidate over every document when an update becomes a full pass', () => {
    const changedB = {...B, definition: 'B, defined anew.'}
    const run = input({
      calibration: HELD,
      records: currentRecords(),
      concepts: [A, changedB, C],
      documents: [doc('d1', {fingerprint: 'edited'}), doc('d2')],
    })
    const searches = firstSearches(run, planRun(run))
    expect(searches.map((s) => [s.concept, s.scope])).toEqual([
      ['a', {ids: ['d1', 'd2']}],
      ['b', {ids: ['d1', 'd2']}],
      ['c', {ids: ['d1', 'd2']}],
    ])
  })

  it("on the shortlist path, sends each edited document's chunks, then one forward search per shortlisted concept", () => {
    const many = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const records = many.map((c) => recorded(c, 9, {d1: 6, d2: 6}))
    const run = input({
      calibration: HELD,
      records,
      concepts: many,
      rules: {...DEFAULT_SELECTION_RULES, shortlistSize: 2},
      documents: [
        doc('d1', {
          fingerprint: 'e1',
          chunks: ['one.'],
          fields: [{field: 'topics', existing: ['k9'], limit: null}],
        }),
        doc('d2', {fingerprint: 'e2', chunks: ['two.']}),
      ],
    })
    const plan = planRun(run)
    expect(firstSearches(run, plan)).toEqual([])
    expect(chunkSearches(run, plan)).toEqual([
      {document: 'd1', text: 'one.'},
      {document: 'd2', text: 'two.'},
    ])
    const chunkResults = new Map([
      [
        'd1',
        [
          [
            {concept: 'k1', score: 8},
            {concept: 'k2', score: 7},
            {concept: 'k3', score: 6},
          ],
        ],
      ],
      [
        'd2',
        [
          [
            {concept: 'k2', score: 8},
            {concept: 'k4', score: 7},
          ],
        ],
      ],
    ])
    // d1 shortlists k1 and k2 and keeps its existing k9; d2 shortlists k2 and k4. k2 serves both.
    expect(shortlistSearches(run, plan, chunkResults).map((s) => [s.concept, s.scope])).toEqual([
      ['k1', {ids: ['d1']}],
      ['k2', {ids: ['d1', 'd2']}],
      ['k9', {ids: ['d1']}],
      ['k4', {ids: ['d2']}],
    ])
  })
})

/** Forward results, as the hook merges them: by concept. */
const results = (byConcept: Record<string, [number, Record<string, number>]>) => ({
  forward: new Map<string, ForwardScores>(
    Object.entries(byConcept).map(([c, [self, scores]]) => [
      c,
      {self, scores: new Map(Object.entries(scores))},
    ]),
  ),
})

const assemble = (run: RunInput, forward: Record<string, [number, Record<string, number>]>) =>
  assembleRun({...run, now: 't1'}, planRun(run), results(forward))

/** What a run's write sets on the scheme record, if it writes it. */
const schemePatch = (outcome: RunOutcome) =>
  outcome.mutations.flatMap((m) =>
    'patch' in m && m.patch.id === 'autoTag.scheme' ? [m.patch.set] : [],
  )[0]

/** The run's selection under its own calibration and the default choices: re-evaluate, every field. */
const selected = (outcome: RunOutcome) =>
  selectRun(outcome, withCalibration(DEFAULT_SELECTION_RULES, outcome.calibration))

/** A field's plan under the default choices. */
const planned = (outcome: RunOutcome, document: string, field = 'topics'): FieldPlan | undefined =>
  selected(outcome).get(document)?.get(field)

describe('assembleRun', () => {
  it('calibrates a full pass from its own matrix, and plans every field from it', () => {
    const outcome = assemble(input(), {
      a: [9, {d1: 8, d2: 6}],
      b: [9, {d1: 6, d2: 8}],
      c: [9, {d1: 5.2, d2: 5.4}],
    })
    expect(outcome.calibration.floor).toBe(5.2)
    expect(outcome.drift).toBeNull()
    expect(outcome.skipped).toEqual([])
    const d1 = planned(outcome, 'd1')
    expect(d1?.tags[0]).toMatchObject({concept: 'a', status: 'added'})
  })

  // D95: it held the old calibration, so a scheme could spend full passes and still need another.
  it('recalibrates on a refresh that costs a full pass, and rewrites every record (#303)', () => {
    const run = input({
      calibration: HELD,
      records: currentRecords(),
      documents: [doc('d1', {fingerprint: 'fp-d1-edited'}), doc('d2')],
    })
    const outcome = assemble(run, {
      a: [9, {d1: 5.5, d2: 6}],
      b: [9, {d1: 5.5, d2: 8}],
      c: [9, {d1: 8, d2: 5.5}],
    })
    expect(outcome.calibration).toMatchObject({floor: 5.5, documents: 2, concepts: 3})
    expect(outcome.drift).not.toBeNull()
    const created = outcome.mutations.flatMap((m) =>
      'createIfNotExists' in m ? [m.createIfNotExists._id] : [],
    )
    expect(created).toEqual(['autoTag.a', 'autoTag.b', 'autoTag.c', 'autoTag.scheme'])
    // #266: the floors are measured on the new zero, 5.5, and written with it.
    expect(schemePatch(outcome)).toMatchObject({
      calibration: {floor: 5.5, at: 't1'},
      floors: {...outcome.floors, at: 't1'},
      modelShift: null,
    })
  })

  it("writes every searched concept's kept scores, and the new calibration with its floors", () => {
    const outcome = assemble(input(), {
      a: [9, {d1: 8, d2: 6}],
      b: [9, {d1: 6, d2: 8}],
      c: [9, {d1: 5.2, d2: 5.4}],
    })
    const created = outcome.mutations
      .filter((m) => 'createIfNotExists' in m)
      .map((m) => ('createIfNotExists' in m ? m.createIfNotExists._id : ''))
    expect(created).toEqual(['autoTag.a', 'autoTag.b', 'autoTag.c', 'autoTag.scheme'])
    // #266: on the new zero of 5.2, a's and b's best pairs score 2.8 / 3.8, the top 8% and 20%.
    expect(outcome.floors?.strong).toBeCloseTo(2.8 / 3.8, 10)
    expect(outcome.floors?.good).toBeCloseTo(2.8 / 3.8, 10)
    expect(schemePatch(outcome)).toEqual({
      calibration: {...outcome.calibration, at: 't1'},
      floors: {...outcome.floors, at: 't1'},
      modelShift: null,
    })
  })

  // #266, D41: only a full pass scores every pair, so only one measures the floors.
  it('keeps the floors it read when it searches only part, and writes none', () => {
    const changedC = {...C, definition: 'C, defined anew.'}
    const held = {strong: 0.6, good: 0.5}
    const run = input({
      calibration: HELD,
      records: currentRecords(),
      concepts: [A, B, changedC, GROUP],
      floors: held,
    })
    expect(planRun(run).mode).toBe('incremental')
    const outcome = assemble(run, {c: [9, {d1: 5.5, d2: 5.5}]})
    expect(outcome.floors).toBe(held)
    expect(schemePatch(outcome)).toBeUndefined()
  })

  it('has no floors when nothing measured them, as before a first full pass since they were kept', () => {
    const run = input({calibration: HELD, records: currentRecords()})
    const outcome = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
    expect(outcome.floors).toBeNull()
    expect(outcome.mutations).toEqual([])
  })

  it('plans from stored scores alone when nothing changed, and writes nothing', () => {
    const run = input({calibration: HELD, records: currentRecords()})
    const outcome = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
    expect(outcome.calibration).toBe(HELD)
    expect(outcome.mutations).toEqual([])
    // d2: b scores 0.75 on the held floor of 5, a 0.25.
    expect(planned(outcome, 'd2')?.tags.map((t) => t.concept)).toEqual(['b'])
  })

  it("uses an edited document's fresh scores, not its stale ones, and rewrites only those", () => {
    const run = input({
      calibration: HELD,
      records: currentRecords(),
      documents: [doc('d1', {fingerprint: 'edited'}), doc('d2')],
    })
    const outcome = assemble(run, {
      a: [9, {d1: 5.5}],
      b: [9, {d1: 5.5}],
      c: [9, {d1: 8}],
    })
    expect(planned(outcome, 'd1')?.tags[0].concept).toBe('c')
    const patched = outcome.mutations.flatMap((m) => ('patch' in m && m.patch.set ? [m.patch] : []))
    const scoresOfA = patched.find((p) => p.id === 'autoTag.a')?.set?.scores as {doc: string}[]
    // d1 replaced with its fresh score; d2 kept as it was.
    expect(scoresOfA.map((s) => s.doc)).toEqual(['d1', 'd2'])
    expect(planRun(run)).toMatchObject({mode: 'full', calibrate: true})
  })

  // D30, #260: the staging choices are made after the run, each selection on demand from its scores.
  it('selects on demand under any choices, from the same outcome', () => {
    // On the held floor of 5 with self-matches of 9: a is strong on d1 (0.75),
    // good on d2 (0.5) and weak on d3 (0.15); b and c are weak everywhere.
    // d1 holds c, and has room for one tag.
    const run = input({
      calibration: HELD,
      records: [
        recorded(A, 9, {d1: 8, d2: 7, d3: 5.6}),
        recorded(B, 9, {d1: 6, d2: 5.4, d3: 5.4}),
        recorded(C, 9, {d1: 5.5, d2: 5.2, d3: 5.2}),
      ],
      documents: [
        doc('d1', {fields: [{field: 'topics', existing: ['c'], limit: 1}]}),
        doc('d2'),
        doc('d3'),
      ],
    })
    const outcome = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
    const table = EXISTING_TAGS.flatMap((existingTags) =>
      MATCHES.map((matches) => {
        const selection = selectRun(
          outcome,
          withCalibration(DEFAULT_SELECTION_RULES, outcome.calibration),
          {existingTags, matches},
        )
        const tags = (d: string) =>
          (selection.get(d)?.get('topics')?.tags ?? []).map((t) => t.concept).join(',')
        return `${existingTags} ${matches}: d1 ${tags('d1')}; d2 ${tags('d2')}; d3 ${tags('d3')}`
      }),
    )
    expect(table).toEqual([
      'reevaluate strong: d1 a; d2 ; d3 ',
      'reevaluate strong-and-good: d1 a; d2 a; d3 ',
      'reevaluate every-field: d1 a; d2 a; d3 a',
      'keep strong: d1 c; d2 ; d3 ',
      'keep strong-and-good: d1 c; d2 a; d3 ',
      'keep every-field: d1 c; d2 a; d3 a',
    ])
  })

  it("feeds each field's marks and limit to selection", () => {
    const records = currentRecords()
    records[2] = withMark(records[2], {doc: 'd1', field: 'topics', kind: 'pinned', at: 't'})
    const run = input({
      calibration: HELD,
      records,
      documents: [doc('d1', {fields: [{field: 'topics', existing: ['c'], limit: 1}]}), doc('d2')],
    })
    const outcome = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
    // c is pinned and the field holds one tag, so a's strong match can't take its place.
    expect(planned(outcome, 'd1')?.tags.map((t) => [t.concept, t.slot.kind])).toEqual([
      ['c', 'pinned'],
    ])
  })

  it('skips a concept with no self-match, and says so', () => {
    const outcome = assemble(input(), {
      a: [9, {d1: 8, d2: 6}],
      b: [9, {d1: 6, d2: 8}],
    })
    expect(outcome.skipped).toEqual(['c'])
  })

  it('on a recalibration, measures how far the held calibration had drifted', () => {
    const run = input({calibration: HELD, records: currentRecords(), recalibrate: true})
    const outcome = assemble(run, {
      a: [9, {d1: 8, d2: 6}],
      b: [9, {d1: 6, d2: 8}],
      c: [9, {d1: 5.2, d2: 5.4}],
    })
    // At the held floor of 5: a/d1 and b/d2 score 0.75, a/d2 and b/d1 0.25, c 0.05 and 0.1.
    expect(outcome.drift).toEqual([2 / 6, 2 / 6])
  })
})

// #251: a concept can sit in several schemes, and its record is shared.
describe('concepts shared by several schemes', () => {
  /** c's record, also kept for d2 by another scheme that tags the same documents. */
  const sharedC = () =>
    withScores(recorded(C, 9, {d1: 5.5}), {
      scheme: 'other',
      queryFingerprint: conceptFingerprint(C),
      self: 9,
      scoredAt: 't0',
      scores: [{doc: 'd2', raw: 7, docFingerprint: 'fp-d2', kept: true}],
    })

  it("counts a document as scored only where this scheme's own records keep it", () => {
    // The other scheme scored d2 and kept c for it; this scheme's concepts never saw d2.
    const records = [recorded(A, 9, {d1: 8}), recorded(B, 9, {d1: 6}), sharedC()]
    const plan = planRun(input({calibration: HELD, records}))
    expect(plan.staleDocuments).toEqual(['d2'])
    expect(plan.changes.documents.added).toEqual([{id: 'd2', type: 'article'}])
  })

  it('searches a shared concept again when another scheme searched its new text first', () => {
    const changedC = {...C, definition: 'C, defined anew.'}
    const byOther = withScores(recorded(C, 9, {d1: 5.5, d2: 5.5}), {
      scheme: 'other',
      queryFingerprint: conceptFingerprint(changedC),
      self: 9,
      scoredAt: 't1',
      scores: [{doc: 'd1', raw: 7, docFingerprint: 'fp-d1', kept: true}],
    })
    const records = [recorded(A, 9, {d1: 8, d2: 6}), recorded(B, 9, {d1: 6, d2: 8}), byOther]
    const plan = planRun(input({calibration: HELD, records, concepts: [A, B, changedC, GROUP]}))
    expect(plan.staleConcepts).toEqual(['c'])
    expect(plan.estimate).toBe(1)
    // New to this scheme under its current text, whatever the other scheme saw.
    expect(plan.changes.concepts).toEqual({added: ['c'], edited: []})
  })

  it("leaves another scheme's score in place when this scheme's run doesn't keep the concept", () => {
    // Thirteen concepts, so one falls outside d1's best twelve: c, scored lowest.
    const own = Array.from({length: 12}, (_, i) => concept(`k${i + 1}`))
    const keptByOther = withScores(emptyConceptRecord('c'), {
      scheme: 'other',
      queryFingerprint: conceptFingerprint(C),
      self: 9,
      scoredAt: 't0',
      scores: [{doc: 'd1', raw: 8.9, docFingerprint: 'fp-d1', kept: true}],
    })
    const run = input({concepts: [...own, C], documents: [doc('d1')], records: [keptByOther]})
    const outcome = assemble(
      run,
      Object.fromEntries([
        ...own.map((k, i): [string, [number, Record<string, number>]] => [
          k.id,
          [9, {d1: 8.5 - i * 0.01}],
        ]),
        ['c', [9, {d1: 6}]],
      ]),
    )
    const patched = outcome.mutations.flatMap((m) => ('patch' in m && m.patch.set ? [m.patch] : []))
    const ofC = patched.find((p) => p.id === 'autoTag.c')?.set
    expect(ofC?.scores).toEqual([
      {_key: expect.any(String), doc: 'd1', raw: 6, docFingerprint: 'fp-d1', keptBy: ['other']},
    ])
    expect(ofC?.scoredFor).toEqual(['other', 'scheme'])
    // The twelve this scheme keeps are marked as its own.
    const ofK1 = patched.find((p) => p.id === 'autoTag.k1')?.set
    expect((ofK1?.scores as {keptBy: string[]}[])[0].keptBy).toEqual(['scheme'])
  })
})

// #253, D41: a run covers every field it can tag; staging works on the fields chosen.
// #276, D3: every forward search answers the concept's own self-match too, so a run compares it
// with the one its record holds, for free.
describe('the embedding-model check', () => {
  const D = concept('d')
  type Answers = Record<string, [number, Record<string, number>]>
  /** Every patch a run writes to the scheme record, merged. */
  const schemeSets = (outcome: RunOutcome) =>
    Object.assign(
      {},
      ...outcome.mutations.flatMap((m) =>
        'patch' in m && m.patch.id === 'autoTag.scheme' ? [m.patch.set] : [],
      ),
    ) as Record<string, unknown>
  // d1 edited, among more than 199 documents: every candidate is searched, its text as before, but
  // over d1 alone. That's half a full pass, so the run doesn't recalibrate (#303).
  const others = Array.from({length: 200}, (_, i) => `other${i}`)
  const scored = (d1: number, rest: number) => ({
    d1,
    ...Object.fromEntries(others.map((id) => [id, rest])),
  })
  const update = (over: Partial<RunInput> = {}) =>
    input({
      calibration: HELD,
      records: [
        recorded(A, 9, scored(8, 6)),
        recorded(B, 9, scored(6, 8)),
        recorded(C, 9, scored(5.5, 5.5)),
        recorded(D, 9, scored(5.5, 5.5)),
      ],
      concepts: [A, B, C, D, GROUP],
      documents: [doc('d1', {fingerprint: 'fp-d1-edited'}), ...others.map((id) => doc(id))],
      ...over,
    })
  /** The searches' answers, with each concept's self-match; every record holds 9. */
  const answering = (self: (concept: string) => number): Answers => ({
    a: [self('a'), {d1: 8}],
    b: [self('b'), {d1: 6}],
    c: [self('c'), {d1: 5.5}],
    d: [self('d'), {d1: 5.5}],
  })
  const HELD_SHIFT = {compared: 15, moved: 14, median: 0.4, at: 't0'}

  it('sees a model change when the concepts it searched come back with other self-matches', () => {
    const run = update()
    expect(planRun(run)).toMatchObject({mode: 'incremental', calibrate: false, estimate: 4})
    const outcome = assemble(
      run,
      answering(() => 9.3),
    )
    expect(outcome.modelShift).toMatchObject({compared: 4, moved: 4, at: 't1'})
    expect(outcome.modelShift?.median).toBeCloseTo(0.3, 10)
    expect(schemeSets(outcome).modelShift).toEqual(outcome.modelShift)
  })

  it('compares only the concepts whose query text is unchanged', () => {
    const changedD = {...D, definition: 'D, defined anew.'}
    const outcome = assemble(
      update({concepts: [A, B, C, changedD, GROUP]}),
      answering(() => 9.3),
    )
    expect(outcome.modelShift).toMatchObject({compared: 3, moved: 3})
  })

  it('sees none within run-to-run noise, or when only one concept moved', () => {
    expect(
      assemble(
        update(),
        answering(() => 9.002),
      ).modelShift,
    ).toBeNull()
    // d alone moves, as when it was edited outside its query text.
    const one = assemble(
      update(),
      answering((c) => (c === 'd' ? 9.3 : 9)),
    )
    expect(one.modelShift).toBeNull()
    expect(schemeSets(one)).not.toHaveProperty('modelShift')
  })

  it('keeps the shift it read when it sees none, as a free rebuild does, and writes none', () => {
    const run = input({calibration: HELD, records: currentRecords(), modelShift: HELD_SHIFT})
    const rebuilt = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
    expect(rebuilt.modelShift).toBe(HELD_SHIFT)
    expect(rebuilt.mutations).toEqual([])
    const searched = assemble(
      update({modelShift: HELD_SHIFT}),
      answering(() => 9),
    )
    expect(searched.modelShift).toBe(HELD_SHIFT)
    expect(schemeSets(searched)).not.toHaveProperty('modelShift')
  })

  // #303: a full pass that held the calibration left the advice standing, so it was paid for twice.
  it('is cleared by a refresh that searches everything', () => {
    const run = input({
      calibration: HELD,
      records: currentRecords(),
      documents: [doc('d1', {fingerprint: 'fp-d1-edited'}), doc('d2')],
      modelShift: HELD_SHIFT,
    })
    const outcome = assemble(run, {
      a: [9.3, {d1: 8, d2: 6}],
      b: [9.3, {d1: 6, d2: 8}],
      c: [9.3, {d1: 5.5, d2: 5.5}],
    })
    expect(outcome.modelShift).toBeNull()
    expect(schemeSets(outcome).modelShift).toBeNull()
  })

  it('is cleared by a recalibration, which never sets it, though it sees the same shift', () => {
    const run = update({recalibrate: true, modelShift: HELD_SHIFT})
    const outcome = assemble(
      run,
      answering(() => 9.3),
    )
    expect(outcome.modelShift).toBeNull()
    expect(schemeSets(outcome).modelShift).toBeNull()
  })
})

// D96: a document scored from its input is dated by its own entries, not by its concepts' last run.
describe('scores saved from a document’s input', () => {
  it('are the last ones when newer than a run that scored another text', () => {
    const byInput = (record: ConceptRecord, raw: number): ConceptRecord => ({
      ...record,
      scores: record.scores.map((e) =>
        e.doc === 'd1' ? {...e, raw, docFingerprint: 'fp-d1-later', at: 't2'} : e,
      ),
    })
    const [a, b, c] = currentRecords()
    const run = input({
      calibration: HELD,
      // a was scored again from the input; b and c still hold the text before it.
      records: [byInput(a, 7), {...b, scoredAt: 't1'}, {...c, scoredAt: 't1'}],
      documents: [doc('d1', {fingerprint: 'fp-d1-edited-since'}), doc('d2')],
    })
    const outcome = storedOutcome({...run, now: 't3'})
    const candidates = outcome?.fields.get('d1')?.get('topics')?.candidates
    expect(candidates).toEqual([{concept: 'a', score: 0.5}])
  })
})

// #280, D62: a search leaves a document past its nearest 200 at 0, which is no score.
describe('scores of 0', () => {
  const documents = [doc('d1'), doc('d2'), doc('d3')]
  const forward = (selfOfC = 9): Record<string, [number, Record<string, number>]> => ({
    a: [9, {d1: 8, d2: 6, d3: 0}],
    b: [9, {d1: 6, d2: 8, d3: 0}],
    c: [selfOfC, {d1: 5.2, d2: 5.4, d3: 0}],
  })
  const outcome = assemble(input({documents}), forward())

  it('calibrates from the real scores: the floor is the lowest of them, not 0', () => {
    expect(outcome.calibration).toMatchObject({floor: 5.2, documents: 2})
  })

  it('lists the documents it has no score for, and tags them nothing', () => {
    expect(outcome.unscored).toEqual(['d3'])
    expect(planned(outcome, 'd3')?.tags).toEqual([])
  })

  it('writes no score for them, so the next run scores them again', () => {
    const records = written(outcome)
    expect(records.flatMap((r) => r.scores.map((e) => e.doc))).not.toContain('d3')
    const next = input({documents, records, calibration: outcome.calibration})
    expect(planRun(next).staleDocuments).toEqual(['d3'])
  })

  it('takes a self-match of 0 as none, so its concept is skipped', () => {
    expect(assemble(input({documents}), forward(0)).skipped).toContain('c')
  })
})

// #288: while a refresh is pending, the panel tunes from what's stored, for free.
describe('storedOutcome', () => {
  const stored = (over: Partial<RunInput> = {}) => storedOutcome({...input(over), now: 't1'})

  it('is nothing before a first run, with no calibration to anchor on', () => {
    expect(stored()).toBeNull()
  })

  it('assembles every field from stored scores alone, writing nothing', () => {
    const outcome = stored({calibration: HELD, records: currentRecords()})
    expect(outcome?.mutations).toEqual([])
    expect([...(outcome?.fields.keys() ?? [])]).toEqual(['d1', 'd2'])
    expect(
      outcome?.fields
        .get('d1')
        ?.get('topics')
        ?.candidates.map((c) => c.concept),
    ).toEqual(['a', 'b', 'c'])
  })

  const conceptsOf = (outcome: RunOutcome | null, document: string) =>
    outcome?.fields
      .get(document)
      ?.get('topics')
      ?.candidates.map((c) => c.concept)

  // Andy (D94): most edits are small, so an edited document is tagged from its last scores, and
  // whether to refresh is the user's to decide. A new one has none.
  it('takes an edited document’s last scores, and leaves out a new one', () => {
    const documents = [doc('d1'), doc('d2', {fingerprint: 'edited'}), doc('d3')]
    const outcome = stored({calibration: HELD, records: currentRecords(), documents})
    expect([...(outcome?.fields.keys() ?? [])]).toEqual(['d1', 'd2'])
    const unedited = stored({calibration: HELD, records: currentRecords()})
    expect(outcome?.fields.get('d2')).toEqual(unedited?.fields.get('d2'))
    expect(outcome?.unscored).toEqual([])
    expect(outcome?.mutations).toEqual([])
  })

  it('takes an edited concept’s last scores, and leaves out a new one', () => {
    const outcome = stored({
      calibration: HELD,
      records: currentRecords(),
      concepts: [A, {...B, definition: 'B, defined anew.'}, C, concept('n')],
    })
    expect(conceptsOf(outcome, 'd1')).toEqual(['a', 'b', 'c'])
    expect(outcome?.skipped).toEqual([])
  })

  it('leaves out a concept only another scheme has scored', () => {
    const [a, b, c] = currentRecords()
    const other = {
      ...b,
      scoredFor: ['other'],
      scores: b.scores.map((e) => ({...e, keptBy: ['other']})),
    }
    const outcome = stored({calibration: HELD, records: [a, other, c]})
    expect(conceptsOf(outcome, 'd1')).toEqual(['a', 'c'])
  })

  // A run on the shortlist path scores a document against some concepts: the others keep the
  // entries of the text before.
  it('never mixes the scores of two texts of one document', () => {
    const [a, b, c] = currentRecords()
    const rescored = (record: ConceptRecord, docFingerprint: string, at: string) => ({
      ...record,
      scoredAt: at,
      scores: record.scores.map((e) => (e.doc === 'd1' ? {...e, docFingerprint} : e)),
    })
    const records = [rescored(a, 'second', 't1'), b, c]
    const at = (fingerprint: string) =>
      stored({calibration: HELD, records, documents: [doc('d1', {fingerprint}), doc('d2')]})
    // Its text now is the one last scored, and then it's edited again.
    expect(conceptsOf(at('second'), 'd1')).toEqual(['a'])
    expect(conceptsOf(at('third'), 'd1')).toEqual(['a'])
  })

  it('leaves what a refresh would search as it was', () => {
    const documents = [doc('d1'), doc('d2', {fingerprint: 'edited'}), doc('d3')]
    expect(planRun(input({calibration: HELD, records: currentRecords(), documents}))).toMatchObject(
      {
        staleDocuments: ['d2', 'd3'],
        changes: {documents: {added: [{id: 'd3'}], edited: [{id: 'd2'}]}},
      },
    )
  })

  // Tagged drafts draws each row from its type, a new document's too (#299, D93).
  it('still knows the type of a document it leaves out', () => {
    const outcome = stored({
      calibration: HELD,
      records: currentRecords(),
      documents: [doc('d1'), doc('d2'), doc('d3')],
    })
    expect([...(outcome?.types.keys() ?? [])]).toEqual(['d1', 'd2', 'd3'])
  })
})

// #287: a first pass with nothing to calibrate from says why, rather than a developer's message.
describe('a first pass with nothing to calibrate from', () => {
  const documents = [doc('d1'), doc('d2')]

  it('says no concept matched its own text when none is in the embeddings index yet', () => {
    const none = {a: [0, {d1: 8, d2: 6}], b: [0, {d1: 6, d2: 8}], c: [0, {d1: 5.5, d2: 5.5}]}
    expect(() => assemble(input({documents}), none as never)).toThrow(UnmatchedRunError)
    expect(() => assemble(input({documents}), none as never)).toThrow(
      'None of the scheme’s concepts matched its own text, so AutoTag can’t calibrate. Their documents may not be in the embeddings index yet: wait for embeddings, then find matches again.',
    )
  })

  it('says no document was matched when none in scope is in the index yet', () => {
    const unmatched = {a: [9, {d1: 0, d2: 0}], b: [9, {}], c: [9, {}]}
    try {
      assemble(input({documents}), unmatched as never)
      throw new Error('it assembled')
    } catch (error) {
      expect(error).toBeInstanceOf(UnmatchedRunError)
      expect((error as UnmatchedRunError).reason).toBe('documents')
      expect((error as Error).message).toBe(
        'No document in scope was matched, so AutoTag can’t calibrate. Their types may be left out of the dataset’s embeddings projection, or the documents not embedded yet: check the projection, or wait for embeddings, then find matches again.',
      )
    }
  })
})

// #281, D62: one search scores at most 200 documents, so each goes in groups of 199 and the concept.
describe('forward searches in groups of 199', () => {
  const many = (n: number, from = 0) => Array.from({length: n}, (_, i) => doc(`d${from + i}`))
  const everyDoc = (docs: readonly RunDocument[]) => Object.fromEntries(docs.map((d) => [d.id, 6]))

  it('counts a full pass as one search per candidate for every 199 documents', () => {
    expect(planRun(input({documents: many(450)}))).toMatchObject({mode: 'full', estimate: 9})
  })

  it("sends each concept's search in groups of 199 documents, in the order read, round by round", () => {
    const run = input({documents: many(450)})
    const searches = firstSearches(run, planRun(run))
    // #283: group 1 for every concept, then group 2, so a finished round's documents are whole.
    expect(searches.map((s) => [s.concept, s.scope.ids.length])).toEqual([
      ['a', 199],
      ['b', 199],
      ['c', 199],
      ['a', 199],
      ['b', 199],
      ['c', 199],
      ['a', 52],
      ['b', 52],
      ['c', 52],
    ])
    expect(searches[6].scope.ids[0]).toBe('d398')
  })

  it("weighs an update against a full pass's grouped cost, not one search per candidate", () => {
    const documents = many(450)
    const records = [A, B, C].map((c) => recorded(c, 9, everyDoc(documents)))
    const edited = [{...documents[0], fingerprint: 'fp-d0-edited'}, ...documents.slice(1)]
    // Narrowed to it, 3 searches (#282); shortlisted, 4; a full pass, 3 × 3, 9.
    expect(planRun(input({calibration: HELD, records, documents: edited}))).toMatchObject({
      mode: 'incremental',
      documentPath: 'forward',
      estimate: 3,
    })
  })

  describe('a concept more than 199 stale documents shortlist', () => {
    // 210 new documents, each shortlisting one concept, among 600; 220 candidates, so that
    // shortlisting stays cheaper than narrowing (#282).
    const ks = Array.from({length: 220}, (_, i) => concept(`k${i}`))
    const fresh = many(210)
    const known = many(390, 210)
    const run = input({
      calibration: HELD,
      concepts: ks,
      documents: [...fresh, ...known],
      records: ks.map((k) => recorded(k, 9, everyDoc(known))),
      rules: {...DEFAULT_SELECTION_RULES, shortlistSize: 1},
    })
    const plan = planRun(run)

    it('counts it as more than one search in the estimate', () => {
      // 210 chunk searches; at most 210 concepts, and one more group past 199: 421. Narrowed, 440;
      // a full pass, 880.
      expect(plan).toMatchObject({documentPath: 'shortlist', estimate: 421})
    })

    it('searches it in groups of 199 too', () => {
      const chunkResults = new Map(fresh.map((d) => [d.id, [[{concept: 'k0', score: 8}]]]))
      const searches = shortlistSearches(run, plan, chunkResults)
      expect(searches.map((s) => [s.concept, s.scope.ids.length])).toEqual([
        ['k0', 199],
        ['k0', 11],
      ])
    })
  })
})

// #282: with searches in groups of 199 (#281), scoring many changed documents concept by
// concept, narrowed to them, costs far less than a full pass, and less than shortlisting each.
describe('the narrowed forward path', () => {
  const many = (n: number, from = 0) => Array.from({length: n}, (_, i) => doc(`d${from + i}`))
  const everyDoc = (docs: readonly RunDocument[]) => Object.fromEntries(docs.map((d) => [d.id, 6]))
  const ks = Array.from({length: 40}, (_, i) => concept(`k${i}`))
  const known = many(500, 250)
  const records = ks.map((k) => recorded(k, 9, everyDoc(known)))
  /** 40 candidates over the documents known to the records and `fresh`, new. */
  const withFresh = (fresh: RunDocument[], concepts = ks) =>
    input({calibration: HELD, concepts, documents: [...fresh, ...known], records})

  it('scores many changed documents concept by concept when that costs less than shortlisting', () => {
    // A search per candidate over 100 new documents, 40; shortlisting them, 147; a full pass, 160.
    expect(planRun(withFresh(many(100)))).toMatchObject({
      mode: 'incremental',
      documentPath: 'forward',
      estimate: 40,
    })
  })

  it('still shortlists a few changed documents', () => {
    // One chunk search and up to 15 shortlisted, against 40.
    expect(planRun(withFresh(many(1)))).toMatchObject({documentPath: 'shortlist', estimate: 16})
  })

  it('takes the narrowed path on a tie: it scores every candidate, where the shortlist samples', () => {
    // 16 candidates: one chunk and up to 15 shortlisted, 16, against 16 narrowed.
    const sixteen = input({
      calibration: HELD,
      concepts: ks.slice(0, 16),
      documents: [...many(1), ...known],
      records: records.slice(0, 16),
    })
    expect(planRun(sixteen)).toMatchObject({documentPath: 'forward', estimate: 16})
  })

  it('scores a changed document with no text concept by concept, rather than making a full pass', () => {
    const blank = {...many(1)[0], chunks: []}
    expect(planRun(withFresh([blank]))).toMatchObject({
      mode: 'incremental',
      documentPath: 'forward',
      estimate: 40,
    })
  })

  it('sends every other candidate over the changed documents, in groups of 199, and no chunks', () => {
    const run = withFresh(many(250))
    const plan = planRun(run)
    // Two groups per candidate, 80, against shortlisting's 308 and a full pass's 160.
    expect(plan).toMatchObject({documentPath: 'forward', estimate: 80})
    const searches = firstSearches(run, plan)
    expect(searches).toHaveLength(80)
    // Round by round (#283): every candidate's first group, then every candidate's second.
    expect(
      [0, 1, 39, 40, 79].map((i) => [searches[i].concept, searches[i].scope.ids.length]),
    ).toEqual([
      ['k0', 199],
      ['k1', 199],
      ['k39', 199],
      ['k0', 51],
      ['k39', 51],
    ])
    expect(searches[0].scope.ids[0]).toBe('d0')
    expect(chunkSearches(run, plan)).toEqual([])
  })

  it("assembles the changed documents from every candidate's score, and the next run has none", () => {
    const fresh = many(100)
    const run = withFresh(fresh)
    const plan = planRun(run)
    const forward = Object.fromEntries(
      ks.map((k, i): [string, [number, Record<string, number>]] => [
        k.id,
        [9, Object.fromEntries(fresh.map((d) => [d.id, 5.5 + (i % 7) * 0.3]))],
      ]),
    )
    const outcome = assembleRun({...run, now: 't1'}, plan, results(forward))
    expect(outcome.unscored).toEqual([])
    // Each new document's best twelve, from all 40 candidates.
    expect(outcome.fields.get('d0')?.get('topics')?.candidates).toHaveLength(12)
    expect(planRun({...run, records: written(outcome)})).toMatchObject({mode: 'none', estimate: 0})
  })
})

// #283: searches go round by round, so a finished round's documents have every score the run
// gives them, and can be saved for good.
describe('search rounds', () => {
  const many = (n: number, from = 0) => Array.from({length: n}, (_, i) => doc(`d${from + i}`))
  const everyDoc = (docs: readonly RunDocument[]) => Object.fromEntries(docs.map((d) => [d.id, 6]))
  const ids = (docs: readonly RunDocument[]) => docs.map((d) => d.id)
  const shape = (rounds: SearchRound[]) =>
    rounds.map((round) => round.requests.map((r) => [r.concept, r.scope.ids.length]))

  it("sends a full pass as one round per group: every candidate's group, finishing its documents", () => {
    const documents = many(450)
    const run = input({documents})
    const rounds = searchRounds(run, planRun(run))
    expect(shape(rounds)).toEqual([
      [
        ['a', 199],
        ['b', 199],
        ['c', 199],
      ],
      [
        ['a', 199],
        ['b', 199],
        ['c', 199],
      ],
      [
        ['a', 52],
        ['b', 52],
        ['c', 52],
      ],
    ])
    expect(rounds.map((r) => r.documents)).toEqual([
      ids(documents.slice(0, 199)),
      ids(documents.slice(199, 398)),
      ids(documents.slice(398)),
    ])
    expect(rounds[1].requests[0].scope.ids).toEqual(rounds[1].documents)
  })

  it('makes the first searches, in order', () => {
    const run = input({documents: many(450)})
    const plan = planRun(run)
    expect(firstSearches(run, plan)).toEqual(searchRounds(run, plan).flatMap((r) => r.requests))
  })

  it('keeps one round of the concepts alone when there are no documents', () => {
    const run = input({documents: []})
    expect(searchRounds(run, planRun(run))).toEqual([
      {
        requests: ['a', 'b', 'c'].map((c) =>
          expect.objectContaining({concept: c, scope: {ids: []}}),
        ),
        documents: [],
      },
    ])
  })

  describe('on the narrowed path, with a changed concept', () => {
    // 40 candidates; k0's text changed; 250 new documents, read after 500 the records know.
    const ks = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const known = many(500, 250)
    const fresh = many(250)
    const run = input({
      calibration: HELD,
      concepts: [{...ks[0], definition: 'k0, defined anew.'}, ...ks.slice(1)],
      documents: [...known, ...fresh],
      records: ks.map((k) => recorded(k, 9, everyDoc(known))),
    })
    const plan = planRun(run)
    const rounds = searchRounds(run, plan)

    it('plans what the rounds send', () => {
      // k0 over all 750 documents, 4 groups; the other 39 over the 250 new ones, 2 groups each.
      expect(plan).toMatchObject({
        staleConcepts: ['k0'],
        documentPath: 'forward',
        estimate: 4 + 39 * 2,
      })
      expect(rounds.flatMap((r) => r.requests)).toHaveLength(plan.estimate)
    })

    it("puts the stale documents first in the changed concept's scope, so its groups line up with the others'", () => {
      expect(rounds[0].requests[0]).toMatchObject({
        concept: 'k0',
        scope: {ids: ids(fresh.slice(0, 199))},
      })
      expect(rounds[0].requests[1]).toMatchObject({
        concept: 'k1',
        scope: {ids: ids(fresh.slice(0, 199))},
      })
      expect(rounds[1].requests[0].scope.ids).toEqual([
        ...ids(fresh.slice(199)),
        ...ids(known.slice(0, 148)),
      ])
      expect(rounds[1].requests[1].scope.ids).toEqual(ids(fresh.slice(199)))
    })

    it('finishes each round with the documents every concept searched for them has scored', () => {
      expect(rounds.map((r) => r.requests.length)).toEqual([40, 40, 1, 1])
      expect(rounds[0].documents).toEqual(ids(fresh.slice(0, 199)))
      // The new documents left, and the known ones that need only k0.
      expect(rounds[1].documents).toEqual(rounds[1].requests[0].scope.ids)
      expect(rounds.flatMap((r) => r.documents).sort()).toEqual(ids([...known, ...fresh]).sort())
    })
  })

  it('on the narrowed path alone, a round is each candidate over a group of the stale documents', () => {
    const ks = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const known = many(500, 250)
    const fresh = many(250)
    const run = input({
      calibration: HELD,
      concepts: ks,
      documents: [...known, ...fresh],
      records: ks.map((k) => recorded(k, 9, everyDoc(known))),
    })
    const rounds = searchRounds(run, planRun(run))
    expect(rounds.map((r) => r.requests.length)).toEqual([40, 40])
    expect(rounds.map((r) => r.documents)).toEqual([
      ids(fresh.slice(0, 199)),
      ids(fresh.slice(199)),
    ])
  })

  it('on the shortlist path, finishes only the documents that need no shortlist', () => {
    const ks = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const known = many(300, 1)
    const edited = doc('d0', {fingerprint: 'fp-d0-edited'})
    const run = input({
      calibration: HELD,
      concepts: [{...ks[0], definition: 'k0, defined anew.'}, ...ks.slice(1)],
      documents: [edited, ...known],
      records: ks.map((k) => recorded(k, 9, everyDoc([doc('d0'), ...known]))),
    })
    const plan = planRun(run)
    expect(plan).toMatchObject({documentPath: 'shortlist', staleDocuments: ['d0']})
    const rounds = searchRounds(run, plan)
    expect(rounds[0].requests[0].scope.ids[0]).toBe('d0')
    // d0 is finished only once its shortlist is searched, after the rounds.
    expect(rounds.flatMap((r) => r.documents)).toEqual(ids(known))
  })
})

// #283: what a save writes for a run's finished rounds, while the run goes on.
describe('roundsWrite', () => {
  const many = (n: number, from = 0) => Array.from({length: n}, (_, i) => doc(`d${from + i}`))
  const ids = (docs: readonly RunDocument[]) => docs.map((d) => d.id)
  const varied = (docs: readonly RunDocument[], base: number) =>
    Object.fromEntries(docs.map((d, i) => [d.id, base + (i % 7) * 0.3]))
  const idOf = (m: RecordMutation) =>
    'createIfNotExists' in m ? m.createIfNotExists._id : m.patch.id
  const of = (mutations: RecordMutation[], id: string) => mutations.filter((m) => idOf(m) === id)
  const appended = (mutations: RecordMutation[], concept: string) =>
    of(mutations, `autoTag.${concept}`).flatMap((m) =>
      'patch' in m && m.patch.insert
        ? (m.patch.insert.items as {doc: string}[]).map((e) => e.doc)
        : [],
    )
  const unsetOf = (mutations: RecordMutation[], concept: string) =>
    of(mutations, `autoTag.${concept}`).flatMap((m) => ('patch' in m ? (m.patch.unset ?? []) : []))
  const schemeSet = (mutations: RecordMutation[]) =>
    of(mutations, 'autoTag.scheme').flatMap((m) =>
      'patch' in m && m.patch.set ? [m.patch.set] : [],
    )

  const documents = many(450)
  const firstPass = input({documents})
  const answers = {
    a: [9, varied(documents, 5.5)],
    b: [9, varied(documents, 5.6)],
    c: [9, varied(documents, 5.4)],
  } satisfies Record<string, [number, Record<string, number>]>
  /** A save's writes, in the order they're sent: its documents' requests, then the scheme's. */
  const sent = (save: RoundsSave) => [...save.documents.flat(), ...save.scheme]
  const saveOf = (
    run: RunInput,
    rounds: {saved: number; finished: number; retry?: boolean},
    forward = answers,
    budget?: number,
  ) => roundsWrite({...run, now: 't1'}, planRun(run), results(forward), rounds, budget)
  const save = (run: RunInput, rounds: {saved: number; finished: number}, forward = answers) =>
    sent(saveOf(run, rounds, forward))
  const NOTHING: RoundsSave = {documents: [], scheme: [], searches: 0}

  it('writes nothing before a round finishes, nor when no round has since the last save', () => {
    expect(saveOf(firstPass, {saved: 0, finished: 0})).toEqual(NOTHING)
    expect(saveOf(firstPass, {saved: 2, finished: 2})).toEqual(NOTHING)
  })

  // #284: sent in several requests, a save that lands partway must leave each document whole or
  // untouched, or a document could look scored while missing some concepts' scores for good.
  it("splits a large save by document: each request holds every concept's entries for its documents", () => {
    const budget = 60_000
    const {documents: requests} = saveOf(firstPass, {saved: 0, finished: 2}, answers, budget)
    expect(requests.length).toBeGreaterThan(1)
    const requestOf = new Map<string, Set<number>>()
    requests.forEach((request, i) => {
      expect(new TextEncoder().encode(JSON.stringify(request)).length).toBeLessThanOrEqual(budget)
      for (const m of request) {
        if (!('patch' in m) || !m.patch.insert) continue
        for (const {doc: d} of m.patch.insert.items as {doc: string}[]) {
          requestOf.set(d, (requestOf.get(d) ?? new Set()).add(i))
        }
      }
    })
    // Every finished document, each in exactly one request, with all three concepts' entries.
    expect([...requestOf.keys()].sort()).toEqual(ids(documents.slice(0, 398)).sort())
    expect([...requestOf.values()].every((inRequests) => inRequests.size === 1)).toBe(true)
    for (const request of requests) {
      const appendedHere = (c: string) => appended(request, c).sort()
      expect(appendedHere('b')).toEqual(appendedHere('a'))
      expect(appendedHere('c')).toEqual(appendedHere('a'))
    }
  })

  it('after a failed save, unsets every document it appends, since part of that save may have landed', () => {
    const mutations = sent(saveOf(firstPass, {saved: 0, finished: 1, retry: true}))
    expect(unsetOf(mutations, 'a')).toEqual(
      ids(documents.slice(0, 199)).map((d) => `scores[_key=="${scoreKey(d)}"]`),
    )
  })

  it('counts the searches whose scores it keeps', () => {
    expect(saveOf(firstPass, {saved: 0, finished: 1}).searches).toBe(3)
    expect(saveOf(firstPass, {saved: 1, finished: 3}).searches).toBe(6)
  })

  it("on a first pass, appends each concept's entries for the finished documents", () => {
    const mutations = save(firstPass, {saved: 0, finished: 1})
    for (const c of ['a', 'b', 'c']) {
      expect(appended(mutations, c).sort()).toEqual(ids(documents.slice(0, 199)).sort())
      expect(unsetOf(mutations, c)).toEqual([])
    }
  })

  it('on a first pass, writes a calibration from the finished documents, and no floors', () => {
    const [set] = schemeSet(save(firstPass, {saved: 0, finished: 1}))
    const finished = input({documents: documents.slice(0, 199)})
    expect(set.calibration).toEqual({...assemble(finished, answers).calibration, at: 't1'})
    expect(set.calibration).toMatchObject({documents: 199})
    expect(set).not.toHaveProperty('floors')
  })

  it('appends only the rounds finished since the last save, and calibrates from every one', () => {
    const mutations = save(firstPass, {saved: 1, finished: 3})
    expect(appended(mutations, 'a').sort()).toEqual(ids(documents.slice(199)).sort())
    const [set] = schemeSet(mutations)
    expect(set.calibration).toEqual({...assemble(firstPass, answers).calibration, at: 't1'})
  })

  describe('on a recalibration', () => {
    const everyDoc = Object.fromEntries(documents.map((d) => [d.id, 6]))
    const run = input({
      documents,
      calibration: HELD,
      recalibrate: true,
      records: [A, B, C].map((c) => recorded(c, 9, everyDoc)),
    })
    // Every self-match moved: Sanity's embedding model changed (#276).
    const moved = {
      a: [9.5, answers.a[1]],
      b: [9.5, answers.b[1]],
      c: [9.5, answers.c[1]],
    } satisfies Record<string, [number, Record<string, number>]>
    const mutations = save(run, {saved: 0, finished: 1}, moved)

    it('unsets the entries the records held for the finished documents, then appends their own', () => {
      expect(unsetOf(mutations, 'a')).toEqual(
        ids(documents.slice(0, 199)).map((d) => `scores[_key=="${scoreKey(d)}"]`),
      )
      expect(appended(mutations, 'a').sort()).toEqual(ids(documents.slice(0, 199)).sort())
    })

    it('holds the old calibration until it completes, and writes the model change it saw', () => {
      const sets = schemeSet(mutations)
      expect(sets.some((set) => 'calibration' in set)).toBe(false)
      expect(sets).toContainEqual({modelShift: expect.objectContaining({at: 't1'})})
    })
  })

  describe('on the narrowed path, with a changed concept and a new one', () => {
    const ks = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const added = concept('added')
    const known = many(500, 250)
    const fresh = many(250)
    const run = input({
      calibration: HELD,
      concepts: [{...ks[0], definition: 'k0, defined anew.'}, ...ks.slice(1), added],
      documents: [...known, ...fresh],
      records: ks.map((k) => recorded(k, 9, Object.fromEntries(known.map((d) => [d.id, 6])))),
    })
    const plan = planRun(run)
    const all = [...fresh, ...known]
    const forward = Object.fromEntries(
      [...ks.map((k) => k.id), 'added'].map((c, i): [string, [number, Record<string, number>]] => [
        c,
        [9, varied(c === 'k0' || c === 'added' ? all : fresh, 5.5 + (i % 5) * 0.1)],
      ]),
    )
    const save = roundsWrite({...run, now: 't1'}, plan, results(forward), {saved: 0, finished: 1})
    const mutations = sent(save)

    it('plans both concepts over every document, the other 39 narrowed', () => {
      expect(plan).toMatchObject({staleConcepts: ['k0', 'added'], documentPath: 'forward'})
    })

    it("appends the narrowed concepts' entries for the finished new documents", () => {
      const written = new Set(mutations.map(idOf))
      expect([...written].sort()).toEqual(
        ks
          .slice(1)
          .map((k) => `autoTag.${k.id}`)
          .sort(),
      )
      const finished = new Set(ids(fresh.slice(0, 199)))
      expect(
        ks
          .slice(1)
          .flatMap((k) => appended(mutations, k.id))
          .every((d) => finished.has(d)),
      ).toBe(true)
    })

    it('leaves the changed concept and the new one until all their rounds finish', () => {
      expect(of(mutations, 'autoTag.k0')).toEqual([])
      expect(of(mutations, 'autoTag.added')).toEqual([])
      // Of the round's 41 searches, the 39 narrowed ones' scores are kept.
      expect(searchRounds(run, plan)[0].requests).toHaveLength(41)
      expect(save.searches).toBe(39)
    })
  })

  it('on a first pass, leaves a concept whose text changed until all its rounds finish', () => {
    const before = recorded({...A, definition: 'a, as it was.'}, 9, {d0: 6}, 'other')
    const mutations = save(input({documents, records: [before]}), {saved: 0, finished: 1})
    expect(of(mutations, 'autoTag.a')).toEqual([])
    expect(appended(mutations, 'b')).toHaveLength(199)
  })

  it('on the shortlist path, writes nothing until the run completes', () => {
    const ks = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const known = many(300, 1)
    const run = input({
      calibration: HELD,
      concepts: [{...ks[0], definition: 'k0, defined anew.'}, ...ks.slice(1)],
      documents: [doc('d0', {fingerprint: 'fp-d0-edited'}), ...known],
      records: ks.map((k) =>
        recorded(k, 9, Object.fromEntries([...ids(known), 'd0'].map((d) => [d, 6]))),
      ),
    })
    const plan = planRun(run)
    expect(plan.documentPath).toBe('shortlist')
    const rounds = searchRounds(run, plan).length
    const forward = {k0: [9, varied([doc('d0'), ...known], 5.5)]} satisfies Record<
      string,
      [number, Record<string, number>]
    >
    expect(
      roundsWrite({...run, now: 't1'}, plan, results(forward), {saved: 0, finished: rounds}),
    ).toEqual(NOTHING)
  })
})

describe('narrowOutcome', () => {
  const both = (id: string): RunDocument =>
    doc(id, {
      fields: [
        {field: 'topics', existing: [], limit: null},
        {field: 'primary', existing: [], limit: 1},
      ],
    })
  const post = doc('p1', {type: 'post', fields: [{field: 'themes', existing: [], limit: null}]})
  const run = input({documents: [both('d1'), both('d2'), post]})
  const outcome = assemble(run, {
    a: [9, {d1: 8, d2: 6, p1: 7.5}],
    b: [9, {d1: 6, d2: 8, p1: 5.5}],
    c: [9, {d1: 5.2, d2: 5.4, p1: 5.3}],
  })
  const fieldsIn = (narrowed: RunOutcome) =>
    [...narrowed.fields].map(([d, fields]) => [d, [...fields.keys()]])

  it('keeps only the chosen fields, on the chosen document types', () => {
    const narrowed = narrowOutcome(outcome, [{documentType: 'article', field: 'primary'}])
    expect(fieldsIn(narrowed)).toEqual([
      ['d1', ['primary']],
      ['d2', ['primary']],
    ])
  })

  it('selects only the chosen fields, as the whole outcome selects them', () => {
    const narrowed = narrowOutcome(outcome, [{documentType: 'article', field: 'primary'}])
    const whole = selected(outcome)
    expect([...selected(narrowed)]).toEqual(
      ['d1', 'd2'].map((d) => [d, new Map([['primary', whole.get(d)?.get('primary')]])]),
    )
  })

  it('matches a field by its document type too, and drops documents left with none', () => {
    const narrowed = narrowOutcome(outcome, [{documentType: 'post', field: 'themes'}])
    expect(fieldsIn(narrowed)).toEqual([['p1', ['themes']]])
    expect(narrowOutcome(outcome, [{documentType: 'post', field: 'topics'}]).fields).toEqual(
      new Map(),
    )
  })

  it("carries each document's type, which narrowing reads", () => {
    expect(outcome.types).toEqual(
      new Map([
        ['d1', 'article'],
        ['d2', 'article'],
        ['p1', 'post'],
      ]),
    )
  })

  // #297: the Staging Preview orders its rows by them.
  it("carries each document's dates, where its read had them", () => {
    const dated = assemble(
      input({
        documents: [
          doc('d1', {createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-19T08:30:00Z'}),
          doc('d2'),
        ],
      }),
      {a: [9, {d1: 8, d2: 6}]},
    )
    expect(dated.dates).toEqual(
      new Map([['d1', {createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-19T08:30:00Z'}]]),
    )
  })

  it('leaves what the run measured, and its record writes, as they were', () => {
    const narrowed = narrowOutcome(outcome, [])
    expect(narrowed.calibration).toBe(outcome.calibration)
    expect(narrowed.currentShares).toBe(outcome.currentShares)
    expect(narrowed.mutations).toBe(outcome.mutations)
    expect(narrowed.context).toBe(outcome.context)
    expect(narrowed.types).toBe(outcome.types)
    expect(narrowed.dates).toBe(outcome.dates)
    expect(narrowed.best).toBe(outcome.best)
    expect(narrowed.held).toBe(outcome.held)
  })
})

/** The records a run wrote, as a later read returns them. */
const written = (outcome: RunOutcome): ConceptRecord[] =>
  outcome.mutations.flatMap((m) =>
    'patch' in m && m.patch.set?.scores
      ? [{...emptyConceptRecord(m.patch.id.slice('autoTag.'.length)), ...m.patch.set}]
      : [],
  ) as ConceptRecord[]

/** A run rebuilt from what an earlier one wrote, with no search: what reopening the panel does. */
const rebuild = (run: RunInput, ran: RunOutcome) => {
  const held = {...run, records: written(ran), calibration: ran.calibration}
  return assembleRun({...held, now: 't2'}, planRun(held), {forward: new Map()})
}

// #254: records keep each document's best twelve; its existing tags keep their scores too, so
// re-evaluating weighs them the same from stored scores as in the run.
describe('existing tags outside the best twelve', () => {
  const ks = Array.from({length: 13}, (_, i) => concept(`k${i + 1}`))
  // d1 holds k13, its weakest match, by hand, in a field with room for one tag; k1 is its best.
  const holding = (existing: string[]) =>
    doc('d1', {fields: [{field: 'topics', existing, limit: 1}]})
  const others = Array.from({length: 20}, (_, i) => doc(`o${i}`))
  const results = (documents: readonly RunDocument[]) =>
    Object.fromEntries(
      ks.map((k, i): [string, [number, Record<string, number>]] => [
        k.id,
        [
          9.5,
          Object.fromEntries(
            documents.map((d) => [d.id, d.id === 'd1' ? 9 - (i + 1) * 0.25 : 5.5 + (i % 5) * 0.1]),
          ),
        ],
      ]),
    )
  const tagsOf = (outcome: RunOutcome) => {
    const plan = planned(outcome, 'd1')
    return {
      tags: plan?.tags.map((t) => `${t.concept} ${t.status}`),
      removed: plan?.removed.map((r) => r.concept),
    }
  }

  it("keeps a score for each document's existing tags, beside its best twelve", () => {
    const documents = [holding(['k13']), ...others]
    const ran = assemble(input({concepts: ks, documents}), results(documents))
    const k13 = written(ran).find((r) => r.concept === 'k13')
    expect(k13?.scores.find((e) => e.doc === 'd1')).toMatchObject({keptBy: ['scheme']})
  })

  it('weighs them the same in a rebuild from stored scores as in the run', () => {
    const documents = [holding(['k13']), ...others]
    const run = input({concepts: ks, documents})
    const ran = assemble(run, results(documents))
    expect(tagsOf(ran)).toEqual({tags: ['k1 added'], removed: ['k13']})
    expect(tagsOf(rebuild(run, ran))).toEqual({tags: ['k1 added'], removed: ['k13']})
  })

  it("lists the existing tags it couldn't weigh: candidates with no score, added since", () => {
    const before = [holding([]), ...others]
    const ran = assemble(input({concepts: ks, documents: before}), results(before))
    const since = input({concepts: ks, documents: [holding(['k13']), ...others]})
    const rebuilt = rebuild(since, ran)
    expect(rebuilt.unweighed).toEqual([{document: 'd1', field: 'topics', concept: 'k13'}])
    // Kept as it is, since nothing can weigh it.
    expect(tagsOf(rebuilt)).toEqual({tags: ['k13 kept'], removed: []})
  })

  it("doesn't list a tag no run would score, such as a grouping top concept", () => {
    const documents = [holding(['group']), ...others]
    const ran = assemble(input({concepts: [...ks, GROUP], documents}), results(documents))
    expect(ran.unweighed).toEqual([])
  })

  // #260: a run holds what its records keep, so selecting from it is selecting from stored scores.
  it("holds each field's candidates as the records keep them: the best twelve and existing tags", () => {
    const candidatesOf = (existing: string[]) => {
      const documents = [holding(existing), ...others]
      const ran = assemble(input({concepts: ks, documents}), results(documents))
      return ran.fields
        .get('d1')
        ?.get('topics')
        ?.candidates.map((c) => c.concept)
    }
    const best = ks.slice(0, 12).map((k) => k.id)
    expect(candidatesOf([])).toEqual(best)
    expect(candidatesOf(['k13'])).toEqual([...best, 'k13'])
  })

  it('selects what a rebuild from stored scores would, though the run searched every concept', () => {
    // d1's best twelve are all blocked on its field, so only its thirteenth, k13, is left to it.
    const blocked = new Map(
      ks.slice(0, 12).map((k) => [
        k.id,
        withMark(emptyConceptRecord(k.id), {
          doc: 'd1',
          field: 'topics',
          kind: 'blocked',
          at: 't',
        }),
      ]),
    )
    const documents = [holding([]), ...others]
    const run = input({concepts: ks, documents, records: [...blocked.values()]})
    const ran = assemble(run, results(documents))
    // The records keep d1's best twelve, all blocked: a rebuild has nothing to give it, nor the run.
    const marked = written(ran).map((r) => ({...r, marks: blocked.get(r.concept)?.marks ?? []}))
    const held = {...run, records: marked, calibration: ran.calibration}
    const rebuilt = assembleRun({...held, now: 't2'}, planRun(held), {forward: new Map()})
    expect(tagsOf(rebuilt)).toEqual({tags: [], removed: []})
    expect(tagsOf(ran)).toEqual({tags: [], removed: []})
  })
})

// #260, D46: a run selects on demand, under whatever the panel's controls set.
describe('selectRun', () => {
  // On the held floor of 5 with self-matches of 9: a scores 0.75 on d1, b 0.25 and c 0.125.
  const run = input({calibration: HELD, records: currentRecords()})
  const outcome = assembleRun({...run, now: 't1'}, planRun(run), {forward: new Map()})
  const tags = (selection: ReturnType<typeof selectRun>, d: string) =>
    selection
      .get(d)
      ?.get('topics')
      ?.tags.map((t) => t.concept)

  it('selects under the rules and options it is given', () => {
    const rules = withCalibration(DEFAULT_SELECTION_RULES, HELD)
    expect(tags(selectRun(outcome, rules), 'd1')).toEqual(['a'])
    expect(tags(selectRun(outcome, {...rules, minimum: 2}), 'd1')).toEqual(['a', 'b'])
    expect(
      tags(selectRun(outcome, rules, {existingTags: 'reevaluate', matches: 'strong'}), 'd2'),
    ).toEqual(['b'])
  })

  it("selects under D46's settings, with the held calibration's thresholds", () => {
    const {rules, options} = settingsRules(DEFAULT_SELECTION_RULES, calibratedThresholds(HELD), {
      ...DEFAULT_SELECTION_SETTINGS,
      min: 3,
      max: 3,
    })
    expect(tags(selectRun(outcome, rules, options), 'd1')).toEqual(['a', 'b', 'c'])
    expect(tags(selectRun(outcome, rules, {...options, matches: 'strong'}), 'd1')).toEqual(['a'])
  })

  // D92, reversing D51: matching settles the thresholds, whatever was staged under before.
  it('works out the thresholds fresh, at the held level too', () => {
    const settings = {...DEFAULT_SELECTION_SETTINGS, precision: 'strict' as const}
    const held = {...outcome, held: {settings, thresholds: {strong: 0.7, good: 0.6}}}
    expect(thresholdsFor(held, 'strict')).toEqual(thresholdsFor(outcome, 'strict'))
  })

  it('carries the matching settings and thresholds it read, as held', () => {
    const matching = {
      settings: DEFAULT_SELECTION_SETTINGS,
      thresholds: {strong: 0.7, good: 0.6},
    }
    const withHeld = input({calibration: HELD, records: currentRecords(), held: matching})
    const carried = assembleRun({...withHeld, now: 't1'}, planRun(withHeld), {forward: new Map()})
    expect(carried.held).toBe(matching)
    expect(outcome.held).toBeNull()
  })

  // #266: held floors take the place of the calibration's minimums.
  it('floors the thresholds by the held floors when the run has them', () => {
    const floored = {...outcome, floors: {strong: 0.8, good: 0.7}}
    expect(thresholdsFor(floored, 'strict')).toEqual({strong: 0.8, good: 0.7})
  })

  // #264: d1's and d2's best matches both score 0.75, above the held calibration's 0.54 and 0.45.
  it("works out a level's thresholds from the run's best matches, floored by the held calibration", () => {
    expect(thresholdsFor(outcome, 'strict')).toEqual({strong: 0.75, good: 0.75 * 0.85})
    // A best match of 0.3 is raised to the strong floor, 0.54, and good is 85% of that.
    const floored = {...outcome, best: new Map([['d1', 0.3]])}
    expect(thresholdsFor(floored, 'strict')).toEqual({strong: 0.54, good: 0.54 * 0.85})
  })

  it('selects under the settings in one step, as the panel and staging both do', () => {
    const settings = {...DEFAULT_SELECTION_SETTINGS, min: 3, max: 3}
    const thresholds = calibratedThresholds(HELD)
    const {rules, options} = settingsRules(DEFAULT_SELECTION_RULES, thresholds, settings)
    expect(selectWithSettings(outcome, DEFAULT_SELECTION_RULES, thresholds, settings)).toEqual(
      selectRun(outcome, rules, options),
    )
  })

  it('refuses rules that have problems, even with nothing to select', () => {
    const none = narrowOutcome(outcome, [])
    const bad = {...DEFAULT_SELECTION_RULES, minimum: 3, max: 2}
    expect(() => selectRun(none, bad)).toThrow(/minimum-exceeds-max/)
  })
})

// #256: a branch-filtered field takes only its branch's terms, for its matches and its minimum.
describe('a branch-filtered field', () => {
  // r is the branch; n sits under it. o, outside the branch, is d1's strongest match.
  const R = concept('r', {conceptId: 'rrr111', hasNarrower: true})
  const N = concept('n', {broader: ['r']})
  const O = concept('o')
  const d1 = doc('d1', {
    fields: [
      {field: 'topics', existing: [], limit: null},
      {field: 'region', existing: [], limit: null, branchId: 'rrr111'},
    ],
  })
  const outcome = assemble(input({concepts: [R, N, O], documents: [d1, doc('d2')]}), {
    o: [9, {d1: 8.5, d2: 5.4}],
    r: [9, {d1: 6.5, d2: 5.3}],
    n: [9, {d1: 5.6, d2: 5.2}],
  })

  it("draws only on the branch's members", () => {
    const region = planned(outcome, 'd1', 'region')
    expect(region?.tags.map((t) => t.concept)).toEqual(['n'])
  })

  it('leaves the other fields to every candidate', () => {
    expect(planned(outcome, 'd1', 'topics')?.tags.map((t) => t.concept)).toContain('o')
  })

  // #264: precision levels read each document's best match, scheme-wide.
  it("carries each document's best match across every candidate, whatever its fields take", () => {
    // The pass's floor is 5.2, its lowest score; o is each document's best, outside the branch.
    expect([...outcome.best.keys()]).toEqual(['d1', 'd2'])
    expect(outcome.best.get('d1')).toBeCloseTo((8.5 - 5.2) / (9 - 5.2), 10)
    expect(outcome.best.get('d2')).toBeCloseTo((5.4 - 5.2) / (9 - 5.2), 10)
  })
})

// #275: a branch field draws only on its branch, so each document keeps its best twelve within each
// branch its fields use, beside its best twelve scheme-wide, and shortlists each such branch too.
describe("each branch's best twelve", () => {
  // r is the branch, with fourteen members; thirteen concepts outside it all outrank them on d1.
  const R = concept('r', {conceptId: 'rrr111', hasNarrower: true})
  const os = Array.from({length: 13}, (_, i) => concept(`o${i + 1}`))
  const ns = Array.from({length: 14}, (_, i) => concept(`n${i + 1}`, {broader: ['r']}))
  const concepts = [...os, R, ...ns]
  const d1 = doc('d1', {
    fields: [
      {field: 'topics', existing: [], limit: null},
      {field: 'region', existing: [], limit: null, branchId: 'rrr111'},
    ],
  })
  // d2 has no branch field, and the branch's members are its weakest matches too.
  const d2 = doc('d2')
  const raw = (id: string, d: string): number => {
    const i = Number(id.slice(1))
    if (id === 'r') return d === 'd1' ? 7.5 : 5.5
    if (id.startsWith('o')) return d === 'd1' ? 9 - i * 0.1 : 6.5 - i * 0.05
    return d === 'd1' ? 7 - i * 0.1 : 5 + (14 - i) * 0.01
  }
  const forward = Object.fromEntries(
    concepts.map((c): [string, [number, Record<string, number>]] => [
      c.id,
      [9.5, {d1: raw(c.id, 'd1'), d2: raw(c.id, 'd2')}],
    ]),
  )
  const run = input({concepts, documents: [d1, d2]})
  const ran = assemble(run, forward)
  const record = (concept: string) => written(ran).find((r) => r.concept === concept)
  const region = (outcome: RunOutcome) =>
    planned(outcome, 'd1', 'region')?.tags.map((t) => t.concept)

  it("keeps the best twelve within each branch a document's fields use", () => {
    for (const n of ns.slice(0, 12)) {
      expect(record(n.id)?.scores.find((e) => e.doc === 'd1')).toMatchObject({keptBy: ['scheme']})
    }
    for (const n of ['n13', 'n14', 'o13']) {
      expect(record(n)?.scores.find((e) => e.doc === 'd1')).toBeUndefined()
    }
  })

  it('keeps nothing more for a document with no branch field', () => {
    expect(record('n1')?.scores.find((e) => e.doc === 'd2')).toBeUndefined()
  })

  it("gives a branch field its branch's best, in the run and in a rebuild from its records", () => {
    // Below both bands, n1 is the field's minimum tag.
    expect(region(ran)).toEqual(['n1'])
    expect(region(rebuild(run, ran))).toEqual(['n1'])
  })

  describe('an edited document on the shortlist path', () => {
    const rules = {...DEFAULT_SELECTION_RULES, shortlistSize: 2}
    const edited = (documents: RunDocument[]) => ({
      ...run,
      rules,
      documents,
      records: written(ran),
      calibration: ran.calibration,
    })
    const update = edited([{...d1, fingerprint: 'fp-d1-edited'}, d2])
    const plan = planRun(update)
    // Its chunks rank o1 and o2 first, then the branch's n3 and n1.
    const chunkResults = new Map([
      [
        'd1',
        [
          [
            {concept: 'o1', score: 0.9},
            {concept: 'o2', score: 0.8},
            {concept: 'n3', score: 0.7},
            {concept: 'n1', score: 0.6},
            {concept: 'r', score: 0.55},
            {concept: 'n2', score: 0.5},
          ],
        ],
      ],
    ])

    it("counts each branch's shortlist in the estimate, for the documents whose fields use it", () => {
      // One chunk search, then up to the shortlist of 2 and the branch's own 2: 5 against 28.
      expect(plan).toMatchObject({documentPath: 'shortlist', staleDocuments: ['d1'], estimate: 5})
      // d2 has no branch field: one chunk search and its shortlist.
      expect(planRun(edited([d1, {...d2, fingerprint: 'fp-d2-edited'}]))).toMatchObject({
        documentPath: 'shortlist',
        estimate: 3,
      })
    })

    it("shortlists each branch its fields use, from the chunks' own ranking", () => {
      expect(
        shortlistSearches(update, plan, chunkResults).map((s) => [s.concept, s.scope]),
      ).toEqual([
        ['o1', {ids: ['d1']}],
        ['o2', {ids: ['d1']}],
        ['n3', {ids: ['d1']}],
        ['n1', {ids: ['d1']}],
      ])
    })

    it("gives the branch field its branch's best of what was scored", () => {
      const searched = Object.fromEntries(
        ['o1', 'o2', 'n3', 'n1'].map((c): [string, [number, Record<string, number>]] => [
          c,
          [9.5, {d1: raw(c, 'd1')}],
        ]),
      )
      const updated = assembleRun({...update, now: 't3'}, plan, results(searched))
      expect(region(updated)).toEqual(['n1'])
    })
  })
})

// A shortlist scores an edited document against some concepts, and the rest keep the old text's
// scores: undo the edit, and those would pass for the document's.
describe('an edit that was undone', () => {
  const at = (record: ConceptRecord, when: string): ConceptRecord => ({
    ...record,
    scores: record.scores.map((e) =>
      e.doc === 'd1' ? {...e, docFingerprint: 'fp-edited', at: when} : e,
    ),
  })
  /** d1's best was scored again from its input under an edit; its text is the original again. */
  const undone = (when: string) =>
    input({
      calibration: HELD,
      records: [
        at(recorded(A, 9, {d1: 8, d2: 6}), when),
        recorded(B, 9, {d1: 6, d2: 7}),
        recorded(C, 9, {d1: 5.5, d2: 6}),
      ],
    })

  it('leaves the document to score again, and says it was edited', () => {
    const plan = planRun(undone('t1'))
    expect(plan.staleDocuments).toEqual(['d1'])
    expect(plan.changes.documents.edited.map((d) => d.id)).toEqual(['d1'])
  })

  it('stages meanwhile from the text scored last', () => {
    const outcome = storedOutcome({...undone('t1'), now: 't2'})
    expect(
      outcome?.fields
        .get('d1')
        ?.get('topics')
        ?.candidates.map((c) => c.concept),
    ).toEqual(['a'])
  })

  it('counts as scored again once the original text is', () => {
    expect(planRun(undone('s9')).staleDocuments).toEqual([])
  })

  it('leaves nothing of the old text once a refresh’s shortlist scores the new one', () => {
    const many = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const old = many.map((c) => recorded(c, 9, {d1: 6, d2: 6}))
    const run = input({
      concepts: many,
      calibration: HELD,
      documents: [doc('d1', {fingerprint: 'fp-new'}), doc('d2')],
      records: old,
      rules: {...DEFAULT_SELECTION_RULES, shortlistSize: 2},
    })
    const plan = planRun(run)
    expect(plan.documentPath).toBe('shortlist')
    const scores = new Map([['d1', 7]])
    const forward = new Map(['k0', 'k1'].map((id) => [id, {self: 9, scores}]))
    const {mutations} = assembleRun({...run, now: 't1'}, plan, {forward})
    const cleared = mutations.flatMap((m) =>
      'patch' in m && m.patch.unset?.includes(`scores[_key=="${scoreKey('d1')}"]`)
        ? [m.patch.id]
        : [],
    )
    expect(cleared).toEqual(many.slice(2).map((c) => `autoTag.${c.id}`))
  })
})

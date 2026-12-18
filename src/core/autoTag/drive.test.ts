import {describe, expect, it, vi} from 'vitest'

import {withCalibration, type Calibration} from './calibration'
import {driveRun, type ChunkRequest, type DriveProgress, type RunSearchers} from './drive'
import {conceptFingerprint} from './fingerprint'
import {emptyConceptRecord, withScores, type ConceptRecord} from './records'
import {
  assembleRun,
  planRun,
  selectRun,
  type ForwardRequest,
  type RunConcept,
  type RunDocument,
  type RunInput,
} from './run'
import type {ForwardScores} from './search'
import {DEFAULT_SELECTION_RULES} from './selection'
import type {ChunkScore} from './shortlist'

const concept = (id: string): RunConcept => ({
  id,
  prefLabel: id.toUpperCase(),
  definition: `${id} defined.`,
  top: false,
  hasNarrower: false,
  broader: [],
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

function recorded(c: RunConcept, scores: Record<string, number>): ConceptRecord {
  return withScores(emptyConceptRecord(c.id), {
    scheme: 'scheme',
    queryFingerprint: conceptFingerprint(c),
    self: 9,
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

const input = (over: Partial<RunInput> = {}): RunInput => ({
  scheme: 'scheme',
  concepts: [A, B, C],
  documents: [doc('d1'), doc('d2')],
  records: [],
  calibration: null,
  rules: DEFAULT_SELECTION_RULES,
  recalibrate: false,
  floors: null,
  held: null,
  modelShift: null,
  cap: 100,
  ...over,
})

/** What each concept's forward search answers, over every document. */
const ANSWERS: Record<string, {self: number; scores: Record<string, number>}> = {
  a: {self: 9, scores: {d1: 8, d2: 6}},
  b: {self: 9, scores: {d1: 6, d2: 8}},
  c: {self: 9, scores: {d1: 5.5, d2: 5.5}},
}

/** Searchers that answer from fixtures and record every search, in order. */
function searchers(chunkAnswers: Record<string, ChunkScore[]> = {}) {
  const sent: (ForwardRequest | ChunkRequest)[] = []
  const fns: RunSearchers = {
    forward: vi.fn((request: ForwardRequest): Promise<ForwardScores> => {
      sent.push(request)
      const answer = ANSWERS[request.concept]
      const scope = new Set(request.scope.ids)
      return Promise.resolve({
        self: answer?.self ?? null,
        scores: new Map(Object.entries(answer?.scores ?? {}).filter(([d]) => scope.has(d))),
      })
    }),
    chunk: vi.fn((request: ChunkRequest): Promise<ChunkScore[]> => {
      sent.push(request)
      return Promise.resolve(chunkAnswers[request.text] ?? [])
    }),
  }
  return {sent, fns}
}

describe('driveRun', () => {
  it('sends a full pass one search at a time, and merges the answers by concept', async () => {
    const run = input()
    const {sent, fns} = searchers()
    const driven = await driveRun(run, planRun(run), fns)
    expect(sent.map((s) => ('concept' in s ? s.concept : s.text))).toEqual(['a', 'b', 'c'])
    expect(driven.status).toBe('complete')
    expect(driven.spent).toBe(3)
    if (driven.status !== 'complete') return
    expect([...driven.results.forward.keys()]).toEqual(['a', 'b', 'c'])
    expect(driven.results.forward.get('b')).toEqual({
      self: 9,
      scores: new Map([
        ['d1', 6],
        ['d2', 8],
      ]),
    })
  })

  // #281, D62: a scope past 199 documents goes in groups, merged back into one answer.
  it("sends a concept's groups one at a time, and merges them into one answer", async () => {
    const documents = Array.from({length: 250}, (_, i) => doc(`d${i}`))
    const run = input({documents})
    const sizes: [string, number][] = []
    const forward = (request: ForwardRequest): Promise<ForwardScores> => {
      sizes.push([request.concept, request.scope.ids.length])
      return Promise.resolve({self: 9, scores: new Map(request.scope.ids.map((id) => [id, 6]))})
    }
    const driven = await driveRun(run, planRun(run), {forward, chunk: () => Promise.resolve([])})
    expect(sizes).toEqual([
      ['a', 199],
      ['a', 51],
      ['b', 199],
      ['b', 51],
      ['c', 199],
      ['c', 51],
    ])
    expect(driven).toMatchObject({status: 'complete', spent: 6})
    if (driven.status !== 'complete') return
    expect(driven.results.forward.get('a')?.scores.size).toBe(250)
  })

  it('waits for each search before sending the next', async () => {
    const run = input()
    let inFlight = 0
    let most = 0
    const forward = async (): Promise<ForwardScores> => {
      inFlight += 1
      most = Math.max(most, inFlight)
      await Promise.resolve()
      inFlight -= 1
      return {self: 9, scores: new Map()}
    }
    await driveRun(run, planRun(run), {forward, chunk: () => Promise.resolve([])})
    expect(most).toBe(1)
  })

  it('sends nothing when nothing changed', async () => {
    const run = input({
      calibration: HELD,
      records: [
        recorded(A, {d1: 8, d2: 6}),
        recorded(B, {d1: 6, d2: 8}),
        recorded(C, {d1: 5, d2: 5}),
      ],
    })
    const {sent, fns} = searchers()
    const driven = await driveRun(run, planRun(run), fns)
    expect(sent).toEqual([])
    expect(driven).toEqual({status: 'complete', spent: 0, results: {forward: new Map()}})
  })

  it("on the shortlist path, searches each edited document's chunks against the concepts in play, then its shortlist", async () => {
    const many = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const run = input({
      calibration: HELD,
      concepts: many,
      records: many.map((c) => recorded(c, {d1: 6, d2: 6})),
      rules: {...DEFAULT_SELECTION_RULES, shortlistSize: 2},
      documents: [doc('d1', {fingerprint: 'edited', chunks: ['one.']}), doc('d2')],
    })
    const plan = planRun(run)
    expect(plan).toMatchObject({documentPath: 'shortlist', estimate: 3})
    const {sent, fns} = searchers({
      'one.': [
        {concept: 'k1', score: 8},
        {concept: 'k2', score: 7},
        {concept: 'k3', score: 6},
      ],
    })
    const driven = await driveRun(run, plan, fns)
    expect(sent).toEqual([
      {document: 'd1', text: 'one.', concepts: many.map((c) => c.id)},
      expect.objectContaining({concept: 'k1', scope: {ids: ['d1']}}),
      expect.objectContaining({concept: 'k2', scope: {ids: ['d1']}}),
    ])
    expect(driven.spent).toBe(3)
  })

  it('reports progress after each search, tightening the estimate once the shortlists are known', async () => {
    const many = Array.from({length: 40}, (_, i) => concept(`k${i}`))
    const run = input({
      calibration: HELD,
      concepts: many,
      records: many.map((c) => recorded(c, {d1: 6, d2: 6})),
      documents: [doc('d1', {fingerprint: 'edited', chunks: ['one.', 'two.']}), doc('d2')],
    })
    const plan = planRun(run)
    // Two chunk searches, then up to a shortlist of 15.
    expect(plan.estimate).toBe(17)
    const {fns} = searchers({
      'one.': [{concept: 'k1', score: 8}],
      'two.': [{concept: 'k2', score: 8}],
    })
    const progress: DriveProgress[] = []
    await driveRun(run, plan, fns, {onProgress: (p) => progress.push(p)})
    expect(progress).toEqual([
      {spent: 0, estimate: 17},
      {spent: 1, estimate: 17},
      {spent: 2, estimate: 17},
      // The chunks shortlisted two concepts, not 15.
      {spent: 2, estimate: 4},
      {spent: 3, estimate: 4},
      {spent: 4, estimate: 4},
    ])
  })

  it('stops between searches when aborted, and says what it spent', async () => {
    const run = input()
    const controller = new AbortController()
    const {sent, fns} = searchers()
    const driven = await driveRun(run, planRun(run), fns, {
      signal: controller.signal,
      onProgress: ({spent}) => {
        if (spent === 1) controller.abort()
      },
    })
    expect(sent).toHaveLength(1)
    expect(driven).toEqual({status: 'aborted', spent: 1})
  })

  it('stops at a failed search, counting it as spent, since it may have been billed', async () => {
    const run = input()
    const error = new Error('network')
    const forward = vi
      .fn<RunSearchers['forward']>()
      .mockResolvedValueOnce({self: 9, scores: new Map()})
      .mockRejectedValueOnce(error)
    const driven = await driveRun(run, planRun(run), {forward, chunk: () => Promise.resolve([])})
    expect(forward).toHaveBeenCalledTimes(2)
    expect(driven).toEqual({status: 'failed', spent: 2, error})
  })

  it('drives a full pass the engine assembles: calibrated, with every record to write', async () => {
    const run = input()
    const plan = planRun(run)
    const driven = await driveRun(run, plan, searchers().fns)
    if (driven.status !== 'complete') throw new Error(driven.status)
    const outcome = assembleRun({...run, now: 't1'}, plan, driven.results)
    expect(outcome.skipped).toEqual([])
    expect(outcome.calibration.floor).toBe(5.5)
    expect(outcome.mutations.length).toBeGreaterThan(0)
    const selection = selectRun(
      outcome,
      withCalibration(DEFAULT_SELECTION_RULES, outcome.calibration),
    )
    expect(selection.get('d1')?.get('topics')?.tags[0]?.concept).toBe('a')
  })
})

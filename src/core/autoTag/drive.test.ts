import {describe, expect, it, vi} from 'vitest'

import {withCalibration, type Calibration} from './calibration'
import {driveRun, type ChunkRequest, type DriveProgress, type RunSearchers} from './drive'
import {conceptFingerprint} from './fingerprint'
import {emptyConceptRecord, heldFloors, withScores, type ConceptRecord} from './records'
import {
  assembleRun,
  planRun,
  roundsWrite,
  selectRun,
  type ForwardRequest,
  type RunConcept,
  type RunDocument,
  type RunInput,
  type RunOutcome,
  type RoundsSave,
  type RunResults,
} from './run'
import {forwardScoresFrom, SCORED_PER_SEARCH, type ForwardScores} from './search'
import {recordStore} from '../../test/recordStore'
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

  // #281, D62: a scope past 199 documents goes in groups, merged back into one answer; round by
  // round since #283.
  it("sends a concept's groups one at a time, round by round, and merges them into one answer", async () => {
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
      ['b', 199],
      ['c', 199],
      ['a', 51],
      ['b', 51],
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
    // No round finished, so nothing it answered can be kept (#283).
    expect(driven).toEqual({
      status: 'aborted',
      spent: 1,
      rounds: 0,
      results: {
        forward: new Map([
          [
            'a',
            {
              self: 9,
              scores: new Map([
                ['d1', 8],
                ['d2', 6],
              ]),
            },
          ],
        ]),
      },
    })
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
    expect(driven).toEqual({
      status: 'failed',
      spent: 2,
      error,
      rounds: 0,
      results: {forward: new Map([['a', {self: 9, scores: new Map()}]])},
    })
  })

  // #283: a finished round's documents have every score the run gives them, so a caller can save
  // them as the run goes, and a stopped run hands back what it finished.
  describe('rounds', () => {
    const documents = Array.from({length: 450}, (_, i) => doc(`d${i}`))
    const everyScore = (request: ForwardRequest): Promise<ForwardScores> =>
      Promise.resolve({self: 9, scores: new Map(request.scope.ids.map((id) => [id, 6]))})

    it('reports each finished round, with the searches spent and every answer so far', async () => {
      const run = input({documents})
      const reported: {rounds: number; spent: number; scored: number[]}[] = []
      const driven = await driveRun(
        run,
        planRun(run),
        {forward: everyScore, chunk: () => Promise.resolve([])},
        {
          onRound: ({rounds, spent, results}) => {
            const scored = [...results.forward.values()].map((answer) => answer.scores.size)
            reported.push({rounds, spent, scored})
          },
        },
      )
      expect(reported).toEqual([
        {rounds: 1, spent: 3, scored: [199, 199, 199]},
        {rounds: 2, spent: 6, scored: [398, 398, 398]},
        {rounds: 3, spent: 9, scored: [450, 450, 450]},
      ])
      expect(driven).toMatchObject({status: 'complete', spent: 9})
    })

    it('waits for each report before sending the next search', async () => {
      const run = input({documents})
      const order: string[] = []
      await driveRun(
        run,
        planRun(run),
        {
          forward: (request) => {
            order.push(`search ${request.concept}`)
            return everyScore(request)
          },
          chunk: () => Promise.resolve([]),
        },
        {
          onRound: async ({rounds}) => {
            await Promise.resolve()
            order.push(`round ${rounds}`)
          },
        },
      )
      expect(order.slice(0, 5)).toEqual(['search a', 'search b', 'search c', 'round 1', 'search a'])
    })

    it('hands back the rounds it finished when stopped, and every answer so far', async () => {
      const run = input({documents})
      const controller = new AbortController()
      const driven = await driveRun(
        run,
        planRun(run),
        {forward: everyScore, chunk: () => Promise.resolve([])},
        {
          signal: controller.signal,
          // Stopped partway through the second round: a's second group is in, b's and c's aren't.
          onProgress: ({spent}) => {
            if (spent === 4) controller.abort()
          },
        },
      )
      expect(driven).toMatchObject({status: 'aborted', spent: 4, rounds: 1})
      if (driven.status !== 'aborted') return
      expect([...driven.results.forward].map(([c, answer]) => [c, answer.scores.size])).toEqual([
        ['a', 398],
        ['b', 199],
        ['c', 199],
      ])
    })

    it('hands back the rounds it finished when a search fails', async () => {
      const run = input({documents})
      const error = new Error('network')
      let sent = 0
      const forward = (request: ForwardRequest) =>
        ++sent === 8 ? Promise.reject(error) : everyScore(request)
      const driven = await driveRun(run, planRun(run), {forward, chunk: () => Promise.resolve([])})
      expect(driven).toMatchObject({status: 'failed', spent: 8, error, rounds: 2})
    })

    it("counts only the first searches' rounds on the shortlist path", async () => {
      const many = Array.from({length: 40}, (_, i) => concept(`k${i}`))
      const run = input({
        calibration: HELD,
        concepts: many,
        records: many.map((c) => recorded(c, {d1: 6, d2: 6})),
        rules: {...DEFAULT_SELECTION_RULES, shortlistSize: 2},
        documents: [doc('d1', {fingerprint: 'edited', chunks: ['one.']}), doc('d2')],
      })
      const rounds: number[] = []
      await driveRun(run, planRun(run), searchers({'one.': [{concept: 'k1', score: 8}]}).fns, {
        onRound: (finished) => {
          rounds.push(finished.rounds)
        },
      })
      // No concept is searched over every document, so there are no rounds; only a chunk and its
      // shortlist.
      expect(rounds).toEqual([])
    })
  })

  // #283, offline against Sanity's cap (D62): a run saved round by round, stopped, and refreshed,
  // ends where one that never stopped does. Every write goes through an in-memory Content Lake.
  describe('saving as a run goes', () => {
    /** A score for each pair, spread like real ones, 5.05 to 8.45; the lowest, k0's on d0, pinned. */
    const rawScore = (text: string, concept: string, document: string) => {
      if (concept === 'k0' && document === 'd0') return 5
      let h = 2166136261
      for (const ch of `${text}|${document}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
      return 5.05 + 3.4 * ((h >>> 0) / 4294967296)
    }
    /** A forward search as Sanity answers one: only the 200 nearest in scope are scored (D62). */
    const cappedSearch = (request: ForwardRequest): Promise<ForwardScores> => {
      const rows = [
        {_id: request.concept, _score: 9.7},
        ...request.scope.ids.map((id) => ({
          _id: id,
          _score: rawScore(request.text, request.concept, id),
        })),
      ].sort((a, b) => b._score - a._score)
      const capped = rows.map((row, i) => (i < SCORED_PER_SEARCH ? row : {...row, _score: 0}))
      return Promise.resolve(forwardScoresFrom(capped, request.concept))
    }
    const capped: RunSearchers = {forward: cappedSearch, chunk: () => Promise.resolve([])}
    /** A save's writes, in the order they're sent. */
    const sent = (save: RoundsSave) => [...save.documents.flat(), ...save.scheme]

    const ks = Array.from({length: 20}, (_, i) => concept(`k${i}`))
    const documents = Array.from({length: 450}, (_, i) => doc(`d${i}`))
    const ids = (docs: readonly RunDocument[]) => docs.map((d) => d.id)
    const firstPass = input({concepts: ks, documents})

    async function complete(run: RunInput): Promise<RunOutcome> {
      const plan = planRun(run)
      const driven = await driveRun(run, plan, capped)
      if (driven.status !== 'complete') throw new Error(driven.status)
      return assembleRun({...run, now: 't1'}, plan, driven.results)
    }
    /** A run planned from what the store holds, as the panel's next refresh reads it. */
    const readBack = (run: RunInput, store: ReturnType<typeof recordStore>): RunInput => ({
      ...run,
      records: store.concepts(),
      calibration: store.scheme('scheme')?.calibration ?? null,
      floors: heldFloors(store.scheme('scheme')),
    })
    const tagsUnder = (calibration: Calibration) => (outcome: RunOutcome) =>
      selectRun(outcome, withCalibration(DEFAULT_SELECTION_RULES, calibration))

    it('a first pass stopped in its last round, then refreshed, tags as one that never stopped', async () => {
      const store = recordStore()
      const plan = planRun(firstPass)
      const controller = new AbortController()
      let saved = 0
      const save = (finished: number, results: RunResults) => {
        store.apply(sent(roundsWrite({...firstPass, now: 't1'}, plan, results, {saved, finished})))
        saved = finished
      }
      const driven = await driveRun(firstPass, plan, capped, {
        signal: controller.signal,
        // Saved after the first round, as the run goes; stopped five searches into the third.
        onRound: ({rounds, results}) => {
          if (rounds === 1) save(rounds, results)
        },
        onProgress: ({spent}) => {
          if (spent === 45) controller.abort()
        },
      })
      expect(driven).toMatchObject({status: 'aborted', spent: 45, rounds: 2})
      if (driven.status !== 'aborted') return
      // What it finished since the last save, saved as it stops.
      save(driven.rounds, driven.results)

      // A calibration from the two rounds it finished, and no floors until a full pass completes.
      expect(store.scheme('scheme')).toMatchObject({
        calibration: {documents: 398, floor: 5},
        floors: null,
      })
      const next = readBack(firstPass, store)
      expect(planRun(next)).toMatchObject({
        mode: 'incremental',
        staleConcepts: [],
        staleDocuments: ids(documents.slice(398)),
        documentPath: 'forward',
        // One search per concept, for the round it didn't finish; a full pass is 60.
        estimate: 20,
      })

      const whole = await complete(firstPass)
      const tags = tagsUnder(whole.calibration)
      expect(tags(await complete(next))).toEqual(tags(whole))
    })

    it('saved as it goes, a run that completes leaves the records one saved only at its end does', async () => {
      const plan = planRun(firstPass)
      const saving = recordStore()
      const atEnd = recordStore()
      let saved = 0
      const driven = await driveRun(firstPass, plan, capped, {
        onRound: ({rounds, results}) => {
          saving.apply(
            sent(roundsWrite({...firstPass, now: 't1'}, plan, results, {saved, finished: rounds})),
          )
          saved = rounds
        },
      })
      if (driven.status !== 'complete') throw new Error(driven.status)
      const outcome = assembleRun({...firstPass, now: 't1'}, plan, driven.results)
      saving.apply(outcome.mutations)
      atEnd.apply(outcome.mutations)
      expect(saving.concepts()).toEqual(atEnd.concepts())
      expect(saving.scheme('scheme')).toEqual(atEnd.scheme('scheme'))
    })

    it('leaves a concept whose text changed until all its rounds finish, and a refresh searches it again', async () => {
      const store = recordStore()
      store.apply((await complete(firstPass)).mutations)
      const added = Array.from({length: 250}, (_, i) => doc(`n${i}`))
      const run: RunInput = {
        ...readBack(firstPass, store),
        concepts: [{...ks[0], definition: 'k0, defined anew.'}, ...ks.slice(1)],
        documents: [...documents, ...added],
      }
      const plan = planRun(run)
      // k0 over all 700 documents, 4 groups; the other 19 over the 250 new ones, 2 each.
      expect(plan).toMatchObject({staleConcepts: ['k0'], documentPath: 'forward', estimate: 42})
      const before = store.concepts().find((r) => r.concept === 'k0')

      const controller = new AbortController()
      let saved = 0
      const driven = await driveRun(run, plan, capped, {
        signal: controller.signal,
        onRound: ({rounds, results}) => {
          store.apply(
            sent(roundsWrite({...run, now: 't1'}, plan, results, {saved, finished: rounds})),
          )
          saved = rounds
          if (rounds === 2) controller.abort()
        },
      })
      expect(driven).toMatchObject({status: 'aborted', spent: 40, rounds: 2})
      expect(store.concepts().find((r) => r.concept === 'k0')).toEqual(before)

      const next = readBack(run, store)
      // Every new document was finished and saved; k0 is searched again, over every document.
      expect(planRun(next)).toMatchObject({
        mode: 'incremental',
        staleConcepts: ['k0'],
        staleDocuments: [],
        estimate: 4,
      })
      const tags = tagsUnder(run.calibration as Calibration)
      expect(tags(await complete(next))).toEqual(tags(await complete(run)))
    })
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

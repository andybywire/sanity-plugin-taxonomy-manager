import {act, renderHook, waitFor} from '@testing-library/react'
import type {ReactNode} from 'react'
import {describe, expect, it} from 'vitest'

import {TaxonomyConfigContext} from '../context'
import type {Calibration} from '../core/autoTag/calibration'
import type {AutoTagConfig} from '../core/autoTag/config'
import {conceptFingerprint} from '../core/autoTag/fingerprint'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  withScores,
  type ConceptRecord,
} from '../core/autoTag/records'
import type {RunConcept, RunDocument} from '../core/autoTag/run'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import type {ForwardScores} from '../core/autoTag/search'
import {DEFAULT_SELECTION_OPTIONS, DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'
import type {ForwardSearchParams, TaxonomyDataPort} from '../core/ports'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort, type FakeDataPortConfig} from '../test/FakeDataPort'

import {useSchemeRun, type SchemeRunChoices} from './useSchemeRun'

const concept = (id: string): RunConcept => ({
  id,
  prefLabel: id.toUpperCase(),
  definition: `${id} defined.`,
  top: false,
  hasNarrower: false,
  broader: [],
})

const doc = (id: string): RunDocument => ({
  id,
  fingerprint: `fp-${id}`,
  chunks: [`${id} text.`],
  fields: [{field: 'topics', existing: [], limit: null}],
})

const A = concept('a')
const B = concept('b')
const C = concept('c')
const PROJECTION = '{ _type == "article" => { title, body } }'

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}

const specs: RunFieldSpec[] = [
  {documentType: 'article', field: 'topics', limit: null, contentFields: ['body']},
]
const choices: SchemeRunChoices = {
  specs,
  recalibrate: false,
  options: DEFAULT_SELECTION_OPTIONS,
}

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
    queryFingerprint: conceptFingerprint(c),
    self: 9,
    scoredAt: 't0',
    scope: Object.keys(scores),
    scores: Object.entries(scores).map(([d, raw]) => ({doc: d, raw, docFingerprint: `fp-${d}`})),
  })
}

const SCORES = {
  a: {self: 9, scores: {d1: 8, d2: 6}},
  b: {self: 9, scores: {d1: 6, d2: 8}},
  c: {self: 9, scores: {d1: 5.5, d2: 5.5}},
}

const corpus = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {enabled: true, projection: PROJECTION, status: 'ready'},
  schemeConcepts: [A, B, C],
  runDocuments: [doc('d1'), doc('d2')],
  forwardScores: SCORES,
  ...over,
})

/** Records and a calibration that leave nothing to search. */
const current = (): FakeDataPortConfig['records'] => ({
  concepts: [
    recorded(A, {d1: 8, d2: 6}),
    recorded(B, {d1: 6, d2: 8}),
    recorded(C, {d1: 5.5, d2: 5.5}),
  ],
  schemes: [{...emptySchemeRecord('scheme'), calibration: {...HELD, at: 't0'}}],
})

function renderRun(port: TaxonomyDataPort, autoTag: AutoTagConfig = AUTO_TAG) {
  return renderHook(() => useSchemeRun({scheme: 'scheme', perspective: undefined}), {
    wrapper: ({children}: {children: ReactNode}) => (
      <TaxonomyConfigContext.Provider value={{autoTag}}>
        <TaxonomyPortProvider port={port}>{children}</TaxonomyPortProvider>
      </TaxonomyConfigContext.Provider>
    ),
  })
}

/** A port whose forward searches wait until released, one at a time. */
function gated(port: ReturnType<typeof createFakeDataPort>) {
  const waiting: (() => void)[] = []
  const inner = port.useForwardSearch()
  const forward = (params: ForwardSearchParams): Promise<ForwardScores> =>
    new Promise((resolve) => waiting.push(() => resolve(inner(params))))
  return {
    port: {...port, useForwardSearch: () => forward} as TaxonomyDataPort,
    release: () => waiting.shift()?.(),
    waiting,
  }
}

describe('useSchemeRun', () => {
  it('can prepare once Auto Tag is on and the settings have loaded', () => {
    expect(renderRun(createFakeDataPort(corpus())).result.current.canPrepare).toBe(true)
    const loading = createFakeDataPort(corpus({embeddingsSettings: undefined}))
    expect(renderRun(loading).result.current.canPrepare).toBe(false)
    expect(
      renderRun(createFakeDataPort(corpus()), {enabled: false}).result.current.canPrepare,
    ).toBe(false)
  })

  it('prepares for free: reads the inputs with the projection, and plans a first run as a full pass', async () => {
    const port = createFakeDataPort(corpus())
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    expect(port.lastRunDocumentsParams).toEqual({
      specs,
      projection: PROJECTION,
      perspective: undefined,
    })
    expect(result.current.state).toMatchObject({
      status: 'ready',
      plan: {mode: 'full', estimate: 3},
    })
    expect(port.forwardSearches).toEqual([])
    expect(port.chunkSearches).toEqual([])
  })

  it('refuses a run over the cap, and starting it sends nothing', async () => {
    const port = createFakeDataPort(corpus())
    const {result} = renderRun(port, {...AUTO_TAG, searchCap: 2})
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toMatchObject({status: 'refused', cap: 2, plan: {estimate: 3}})
    await act(() => result.current.start())
    expect(port.forwardSearches).toEqual([])
    expect(result.current.state.status).toBe('refused')
  })

  it('runs a full pass, then writes the records and the calibration', async () => {
    const port = createFakeDataPort(corpus())
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    expect(port.forwardSearches.map((s) => [s.concept, s.scope, s.perspective])).toEqual([
      ['a', {ids: ['d1', 'd2']}, undefined],
      ['b', {ids: ['d1', 'd2']}, undefined],
      ['c', {ids: ['d1', 'd2']}, undefined],
    ])
    const {state} = result.current
    expect(state).toMatchObject({status: 'done', spent: 3, recordsError: null})
    if (state.status !== 'done') return
    expect(state.outcome.plans.get('d1')?.get('topics')?.tags[0]?.concept).toBe('a')
    expect(port.recordWrites).toEqual([state.outcome.mutations])
    expect(state.outcome.mutations.some((m) => JSON.stringify(m).includes('calibration'))).toBe(
      true,
    )
  })

  it("plans from the scheme record's calibration and stored scores: nothing to search or write", async () => {
    const port = createFakeDataPort(corpus({records: current()}))
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toMatchObject({status: 'ready', plan: {mode: 'none', estimate: 0}})
    await act(() => result.current.start())
    expect(port.forwardSearches).toEqual([])
    expect(port.recordWrites).toEqual([])
    const {state} = result.current
    expect(state).toMatchObject({status: 'done', spent: 0})
    if (state.status !== 'done') return
    expect(state.outcome.calibration).toMatchObject(HELD)
    expect(state.outcome.plans.get('d2')?.get('topics')?.tags[0]?.concept).toBe('b')
  })

  it('reports progress, one search at a time', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    let run!: Promise<void>
    act(() => {
      run = result.current.start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    // The first search is out; progress counts answers.
    expect(result.current.state).toMatchObject({
      status: 'running',
      progress: {spent: 0, estimate: 3},
    })
    await act(async () => release())
    await waitFor(() =>
      expect(result.current.state).toMatchObject({progress: {spent: 1, estimate: 3}}),
    )
    // Only ever one search waiting.
    await waitFor(() => expect(waiting).toHaveLength(1))
    await act(async () => release())
    await waitFor(() =>
      expect(result.current.state).toMatchObject({progress: {spent: 2, estimate: 3}}),
    )
    await act(async () => {
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await run
    })
    expect(result.current.state).toMatchObject({status: 'done', spent: 3})
  })

  it('cancels between searches and writes nothing, saying what it spent', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    let run!: Promise<void>
    act(() => {
      run = result.current.start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    await act(async () => {
      result.current.cancel()
      release()
      await run
    })
    expect(fake.forwardSearches).toHaveLength(1)
    expect(fake.recordWrites).toEqual([])
    expect(result.current.state).toEqual({status: 'canceled', spent: 1})
  })

  it('stops at a failed search and writes nothing, saying what it spent', async () => {
    const fake = createFakeDataPort(corpus())
    const error = new Error('network')
    let calls = 0
    const port: TaxonomyDataPort = {
      ...fake,
      useForwardSearch: () => (params) => {
        calls += 1
        return calls === 2 ? Promise.reject(error) : fake.useForwardSearch()(params)
      },
    }
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    expect(fake.recordWrites).toEqual([])
    expect(result.current.state).toEqual({status: 'failed', spent: 2, error})
  })

  it("keeps the run's outcome when writing the records fails, and says so", async () => {
    const fake = createFakeDataPort(corpus())
    const error = new Error('permission denied')
    const port: TaxonomyDataPort = {...fake, useWriteRecords: () => () => Promise.reject(error)}
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    expect(result.current.state).toMatchObject({status: 'done', spent: 3, recordsError: error})
  })

  it('reports a failed read as a failed run that spent nothing', async () => {
    const fake = createFakeDataPort(corpus())
    const error = new Error('read failed')
    const port: TaxonomyDataPort = {
      ...fake,
      useReadRunDocuments: () => () => Promise.reject(error),
    }
    const {result} = renderRun(port)
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toEqual({status: 'failed', spent: 0, error})
  })
})

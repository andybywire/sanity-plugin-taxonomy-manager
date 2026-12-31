import {act, cleanup, render, renderHook, screen, waitFor} from '@testing-library/react'
import type {ReactNode} from 'react'
import {afterEach, describe, expect, it, vi} from 'vitest'

import {PLAN_FRESH_MS, SchemeRunProvider} from '../components/SchemeRunProvider'
import type {Calibration} from '../core/autoTag/calibration'
import {DEFAULT_AUTO_TAG_RULES, type AutoTagConfig} from '../core/autoTag/config'
import {conceptFingerprint} from '../core/autoTag/fingerprint'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  scoreKey,
  withScores,
  type ConceptRecord,
} from '../core/autoTag/records'
import type {RunConcept, RunDocument} from '../core/autoTag/run'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import type {ForwardScores} from '../core/autoTag/search'
import {overviewOf, type RunOverview} from '../core/autoTag/overview'
import {draftedEntries} from '../core/autoTag/drafted'
import {WRITE_GROUP} from '../core/autoTag/rounds'
import {
  draftedWrite,
  lastRunWrite,
  recordBatches,
  matchingWrite,
  stagedClear,
  stagedWrite,
  type RecordMutation,
} from '../core/autoTag/recordWrites'
import {tagChanges} from '../core/autoTag/stage'
import {
  DEFAULT_SELECTION_SETTINGS,
  selectWithSettings,
  thresholdsFor,
  type SelectionSettings,
} from '../core/autoTag/settings'
import {summarizeRun} from '../core/autoTag/summary'
import type {
  ForwardSearchParams,
  StageResult,
  StageToReleaseParams,
  TaxonomyDataPort,
} from '../core/ports'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort, type FakeDataPortConfig} from '../test/FakeDataPort'
import {recordStore} from '../test/recordStore'
import {UiProviders} from '../test/renderWithUi'

import {useSchemeRun, type SchemeRunChoices, type SchemeRunState} from './useSchemeRun'

/** D46's default settings, at their precision level's thresholds over the run. */
const DEFAULTS = {settings: DEFAULT_SELECTION_SETTINGS}

type Done = Extract<SchemeRunState, {status: 'done'}>

/** A finished run's selection under `settings`, at their level's thresholds, as staging makes it. */
const selected = (state: Done, settings: SelectionSettings = DEFAULT_SELECTION_SETTINGS) =>
  selectWithSettings(
    state.outcome,
    state.rules,
    thresholdsFor(state.outcome, settings.precision),
    settings,
  )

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
  type: 'article',
  fingerprint: `fp-${id}`,
  chunks: [`${id} text.`],
  fields: [{field: 'topics', existing: [], limit: null}],
})

const A = concept('a')
const B = concept('b')
const C = concept('c')
const PROJECTION = '{ _type == "article" => { title, body } }'

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_AUTO_TAG_RULES, searchCap: 100}

const specs: RunFieldSpec[] = [
  {documentType: 'article', field: 'topics', kind: 'array', limit: null, contentFields: ['body']},
]
const choices: SchemeRunChoices = {specs, recalibrate: false}

const HELD: Calibration = {
  floor: 5,
  mins: [0.45, 0.54],
  shares: [0.15, 0.05],
  pairs: 6,
  documents: 2,
  concepts: 3,
  thin: true,
}

function recorded(c: RunConcept, scores: Record<string, number>, scheme = 'scheme'): ConceptRecord {
  return withScores(emptyConceptRecord(c.id), {
    scheme,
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

/** Records and a calibration that leave nothing to search, for `scheme`. */
const current = (scheme = 'scheme'): NonNullable<FakeDataPortConfig['records']> => ({
  concepts: [
    recorded(A, {d1: 8, d2: 6}, scheme),
    recorded(B, {d1: 6, d2: 8}, scheme),
    recorded(C, {d1: 5.5, d2: 5.5}, scheme),
  ],
  schemes: [{...emptySchemeRecord(scheme), calibration: {...HELD, at: 't0'}}],
})

/** The Studio around a panel: the port, and the holder the plugin mounts around the layout. */
function Studio({
  port,
  autoTag = AUTO_TAG,
  children,
}: {
  port: TaxonomyDataPort
  autoTag?: AutoTagConfig
  children?: ReactNode
}) {
  return (
    <UiProviders>
      <TaxonomyPortProvider port={port}>
        <SchemeRunProvider autoTag={autoTag}>{children}</SchemeRunProvider>
      </TaxonomyPortProvider>
    </UiProviders>
  )
}

/**
 * Let the holder's first read of the embeddings settings answer (#291): a
 * one-shot read, so a run can't be prepared in the same tick as the render.
 */
const settled = () => act(() => Promise.resolve())

async function renderRun(port: TaxonomyDataPort, autoTag: AutoTagConfig = AUTO_TAG) {
  const view = renderHook(() => useSchemeRun({scheme: 'scheme', perspective: undefined}), {
    wrapper: ({children}: {children: ReactNode}) => (
      <Studio port={port} autoTag={autoTag}>
        {children}
      </Studio>
    ),
  })
  await settled()
  return view
}

/** A panel for one scheme that can come and go, and what it last read. */
function panel(scheme: string) {
  const latest: {current: ReturnType<typeof useSchemeRun> | null} = {current: null}
  function Panel() {
    latest.current = useSchemeRun({scheme, perspective: undefined})
    return null
  }
  const read = () => {
    if (!latest.current) throw new Error(`the ${scheme} panel never rendered`)
    return latest.current
  }
  return {Panel, read}
}

/** Whether the page asks before it unloads. */
function unloadIsBlocked() {
  const event = new Event('beforeunload', {cancelable: true})
  window.dispatchEvent(event)
  return event.defaultPrevented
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
  it('can prepare once Auto Tag is on and the settings have loaded', async () => {
    expect((await renderRun(createFakeDataPort(corpus()))).result.current.canPrepare).toBe(true)
    const loading = createFakeDataPort(corpus({embeddingsSettings: undefined}))
    expect((await renderRun(loading)).result.current.canPrepare).toBe(false)
    expect(
      (await renderRun(createFakeDataPort(corpus()), {enabled: false})).result.current.canPrepare,
    ).toBe(false)
  })

  it('prepares for free: reads the inputs with the projection, and plans a first run as a full pass', async () => {
    const port = createFakeDataPort(corpus())
    const {result} = await renderRun(port)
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
    const {result} = await renderRun(port, {...AUTO_TAG, searchCap: 2})
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toMatchObject({status: 'refused', cap: 2, plan: {estimate: 3}})
    await act(() => result.current.start())
    expect(port.forwardSearches).toEqual([])
    expect(result.current.state.status).toBe('refused')
  })

  it('runs a full pass, then writes the records and the calibration', async () => {
    const port = createFakeDataPort(corpus())
    const {result} = await renderRun(port)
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
    expect(selected(state).get('d1')?.get('topics')?.tags[0]?.concept).toBe('a')
    // #274: the concept records in one request under 4 MB, then the scheme record's, last.
    expect(port.recordWrites).toHaveLength(2)
    const written = port.recordWrites.flat()
    expect(written.slice(0, state.outcome.mutations.length)).toEqual(
      recordBatches(state.outcome.mutations).flat(),
    )
    expect(port.recordWrites[1].every((m) => JSON.stringify(m).includes('autoTag.scheme'))).toBe(
      true,
    )
    expect(state.outcome.mutations.some((m) => JSON.stringify(m).includes('calibration'))).toBe(
      true,
    )
    // #266: a full pass measures the floors and writes them with the calibration.
    expect(state.outcome.floors).not.toBeNull()
    expect(written.some((m) => 'patch' in m && m.patch.set?.floors !== undefined)).toBe(true)
  })

  // D123: a plan is made as the panel opens, and was started however old it was. Someone else may
  // have refreshed the scheme since, and the searches are billed.
  describe('starting a plan made a while ago', () => {
    afterEach(() => vi.restoreAllMocks())
    const later = () => {
      const then = Date.now() + PLAN_FRESH_MS + 1
      vi.spyOn(Date, 'now').mockImplementation(() => then)
    }
    /** One edited document, so a refresh costs a search for each of the three concepts. */
    const edited = {...doc('d2'), fingerprint: 'fp-d2-edited'}
    const opened = async (over: FakeDataPortConfig = {}) => {
      const fixtures = corpus({runDocuments: [doc('d1'), edited], records: current(), ...over})
      const fake = createFakeDataPort(fixtures)
      const {result} = await renderRun(fake)
      await act(() => result.current.prepare(choices))
      expect(result.current.state).toMatchObject({status: 'ready', plan: {estimate: 3}})
      return {fixtures, fake, result}
    }

    it('spends nothing when someone else has refreshed it, and says so', async () => {
      const {fixtures, fake, result} = await opened()
      fixtures.runDocuments = [doc('d1'), doc('d2')]
      later()
      await act(() => result.current.start())
      expect(fake.forwardSearches).toEqual([])
      expect(result.current.state).toMatchObject({status: 'done', spent: 0})
      expect(await screen.findByText('Nothing left to refresh')).toBeInTheDocument()
    })

    it('waits to be started again when it costs more now', async () => {
      const {fixtures, fake, result} = await opened()
      fixtures.schemeConcepts = [A, B, C, concept('e')]
      later()
      await act(() => result.current.start())
      expect(fake.forwardSearches).toEqual([])
      expect(result.current.state).toMatchObject({
        status: 'ready',
        plan: {estimate: 4},
        raisedFrom: 3,
      })
      await act(() => result.current.start())
      expect(fake.forwardSearches).toHaveLength(4)
      expect(result.current.state).toMatchObject({status: 'done', spent: 4})
    })

    it('goes on with the plan as it is now when it costs no more', async () => {
      const {fixtures, fake, result} = await opened()
      fixtures.schemeConcepts = [A, B]
      later()
      await act(() => result.current.start())
      expect(fake.forwardSearches.map((s) => s.concept)).toEqual(['a', 'b'])
      expect(result.current.state).toMatchObject({status: 'done', spent: 2})
    })

    it('starts one just made as it stands, reading nothing again', async () => {
      const {fake, result} = await opened()
      const reads = fake.schemeConceptsReads.length
      await act(() => result.current.start())
      expect(fake.schemeConceptsReads).toHaveLength(reads)
      expect(fake.forwardSearches).toHaveLength(3)
    })

    it('spends nothing when it can’t be checked', async () => {
      let down = false
      const fake = createFakeDataPort(
        corpus({runDocuments: [doc('d1'), edited], records: current()}),
      )
      const read = fake.useReadRunDocuments()
      const documents: typeof read = (params) =>
        down ? Promise.reject(new Error('Network')) : read(params)
      const {result} = await renderRun({...fake, useReadRunDocuments: () => documents})
      await act(() => result.current.prepare(choices))
      down = true
      later()
      await act(() => result.current.start())
      expect(fake.forwardSearches).toEqual([])
      expect(result.current.state).toMatchObject({status: 'failed', spent: 0})
      expect(result.current.canPrepare).toBe(true)
    })
  })

  // D124: another perspective reads other versions, so what was planned from one isn't the other's.
  it('has no plan in another perspective until it’s prepared there', async () => {
    const fake = createFakeDataPort(corpus({records: current()}))
    const {result, rerender} = renderHook(
      ({perspective}: {perspective: string | undefined}) =>
        useSchemeRun({scheme: 'scheme', perspective}),
      {
        initialProps: {perspective: undefined as string | undefined},
        wrapper: ({children}: {children: ReactNode}) => <Studio port={fake}>{children}</Studio>,
      },
    )
    await settled()
    await act(() => result.current.prepare(choices))
    expect(result.current.state.status).toBe('done')
    rerender({perspective: 'published'})
    expect(result.current.state).toEqual({status: 'idle'})
    rerender({perspective: undefined})
    expect(result.current.state.status).toBe('done')
  })

  // D118: a blank document never gets a score, and every refresh paid to search for it.
  it('spends nothing on a document with no text, and says how many there are', async () => {
    const blank: RunDocument = {...doc('new'), chunks: [], blank: true}
    const fake = createFakeDataPort(
      corpus({runDocuments: [doc('d1'), doc('d2'), blank], records: current()}),
    )
    const {result} = await renderRun(fake)
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toMatchObject({
      status: 'done',
      spent: 0,
      plan: {estimate: 0, blank: 1},
    })
  })

  // #270: a release where the project has Content Releases, drafts otherwise.
  it('says where it stages: a release where releases are available, drafts otherwise', async () => {
    const at = async (releaseSupport: FakeDataPortConfig['releaseSupport']) =>
      (await renderRun(createFakeDataPort(corpus({releaseSupport})))).result.current.staging
    expect(await at({features: ['contentReleases'], releasesEnabled: true})).toBe('release')
    expect(await at({features: ['singleDocRelease'], releasesEnabled: true})).toBe('drafts')
    expect(await at({features: ['contentReleases'], releasesEnabled: false})).toBe('drafts')
    expect(await at(null)).toBeNull()
  })

  // #267, D12, D46: the panel opens on the settings last staged under; D92: their thresholds
  // aren't held, but follow the matches.
  it('reads the settings last staged under, and stages at the level’s fresh thresholds', async () => {
    const held = current()
    const [scheme] = held.schemes ?? []
    const matching = {
      settings: {...DEFAULT_SELECTION_SETTINGS, max: 6},
      thresholds: {strong: 0.7, good: 0.6},
      at: 't0',
    }
    const port = createFakeDataPort(corpus({records: {...held, schemes: [{...scheme, matching}]}}))
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    const {state} = result.current
    if (state.status !== 'done') throw new Error(state.status)
    expect(state.outcome.held).toEqual({
      settings: matching.settings,
      thresholds: matching.thresholds,
    })
    // Staged at 0.7 before, Strict now gives 0.75.
    await act(() =>
      result.current.apply({settings: matching.settings, release: {title: 'AutoTag'}}),
    )
    expect(result.current.state).toMatchObject({
      applied: {thresholds: {strong: 0.75, good: 0.75 * 0.85}},
    })
  })

  // #266: the floors a full pass measured are read back with the calibration, and floor the levels.
  it('reads the held floors with the calibration, and floors the thresholds by them', async () => {
    const held = current()
    const [scheme] = held.schemes ?? []
    const floors = {strong: 0.8, good: 0.7, at: 't0'}
    const port = createFakeDataPort(corpus({records: {...held, schemes: [{...scheme, floors}]}}))
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    const {state} = result.current
    if (state.status !== 'done') throw new Error(state.status)
    expect(state.outcome.floors).toEqual({strong: 0.8, good: 0.7})
    // Strict over best matches of 0.75 would give 0.75, but the floors hold it at 0.8 and 0.7.
    expect(thresholdsFor(state.outcome, 'strict')).toEqual({strong: 0.8, good: 0.7})
  })

  // D30: the panel shows the most recent run, and can reset to its fields.
  // #274: a failed request stops the rest, so the scheme record never says a run is done early.
  it("stops writing at a failed request, leaving the run's calibration and last run unwritten", async () => {
    const fake = createFakeDataPort(corpus())
    const error = new Error('413 Payload Too Large')
    const sent: unknown[] = []
    const port: TaxonomyDataPort = {
      ...fake,
      useWriteRecords: () => (mutations) => {
        sent.push(mutations)
        return Promise.reject(error)
      },
    }
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    expect(sent).toHaveLength(1)
    expect(JSON.stringify(sent)).not.toMatch(/autoTag\.scheme/)
    expect(result.current.state).toMatchObject({status: 'done', recordsError: error})
  })

  it('writes the run as the most recent, with its records: when, what it spent, and its fields', async () => {
    const port = createFakeDataPort(corpus())
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    expect(port.recordWrites).toHaveLength(2)
    const written = port.recordWrites.flat()
    // The run's own time, as its calibration has it.
    const calibration = written.flatMap((m) =>
      'patch' in m && m.patch.set?.calibration ? [m.patch.set.calibration as {at: string}] : [],
    )
    expect(calibration).toHaveLength(1)
    expect(written.slice(-2)).toEqual(
      lastRunWrite('scheme', {at: calibration[0].at, spent: 3, fields: specs}),
    )
  })

  // D46, #260: the settings are chosen after the run, and each selects from the same searches.
  it('holds the run and its rules, so any settings select from the same searches', async () => {
    // d3 matches nothing well: all matches give it its minimum tag, the other options nothing.
    const port = createFakeDataPort(
      corpus({
        runDocuments: [doc('d1'), doc('d2'), doc('d3')],
        forwardScores: {
          a: {self: 9, scores: {d1: 8, d2: 6, d3: 5.6}},
          b: {self: 9, scores: {d1: 6, d2: 8, d3: 5.6}},
          c: {self: 9, scores: {d1: 5.5, d2: 5.5, d3: 5.7}},
        },
      }),
    )
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    expect(port.forwardSearches).toHaveLength(3)
    expect(port.recordWrites).toHaveLength(2)
    const {state} = result.current
    if (state.status !== 'done') throw new Error(state.status)
    expect(state.rules).toEqual(DEFAULT_AUTO_TAG_RULES)
    const thresholds = thresholdsFor(state.outcome, DEFAULT_SELECTION_SETTINGS.precision)
    const overview = (matches: SelectionSettings['matches']) => {
      const settings = {...DEFAULT_SELECTION_SETTINGS, matches}
      return overviewOf(state.outcome, selected(state, settings), thresholds, settings.max)
    }
    const added = ({overview: {newTags}}: RunOverview) =>
      newTags.strong + newTags.good + newTags.nextBest
    const everyField = overview('every-field')
    const strongAndGood = overview('strong-and-good')
    expect(added(everyField)).toBeGreaterThan(added(strongAndGood))
    expect(added(strongAndGood)).toBeGreaterThanOrEqual(added(overview('strong')))
    expect(everyField.overview.newTags.nextBest).toBeGreaterThan(0)
    expect(everyField.fields[0].empty).toBe(0)
    expect(strongAndGood.fields[0].empty).toBeGreaterThan(0)
    const summary = summarizeRun(state.outcome, selected(state), {
      candidates: state.plan.candidates,
    })
    expect(summary.documentsOnMinimum).toContain('d3')
  })

  // D30, D33: a plan that costs nothing is rebuilt from stored scores without a click.
  it('finishes a plan that costs nothing when it is prepared: nothing searched, written or announced', async () => {
    const port = createFakeDataPort(corpus({records: current()}))
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    expect(port.forwardSearches).toEqual([])
    expect(port.recordWrites).toEqual([])
    expect(screen.queryByText(/AutoTag run finished/)).toBeNull()
    const {state} = result.current
    expect(state).toMatchObject({
      status: 'done',
      spent: 0,
      plan: {mode: 'none', estimate: 0},
      applied: null,
    })
    if (state.status !== 'done') return
    expect(state.outcome.calibration).toMatchObject(HELD)
    expect(selected(state).get('d2')?.get('topics')?.tags[0]?.concept).toBe('b')
  })

  it('reports progress, one search at a time', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const {result} = await renderRun(port)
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

  it('cancels between searches, and with no round finished writes nothing, saying what it spent', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const {result} = await renderRun(port)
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
    expect(result.current.state).toEqual({status: 'canceled', spent: 1, saved: 0})
  })

  it('stops at a failed search, and with no round finished writes nothing, saying what it spent', async () => {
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
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    expect(fake.recordWrites).toEqual([])
    expect(result.current.state).toEqual({status: 'failed', spent: 2, error, saved: 0})
  })

  it("keeps the run's outcome when writing the records fails, and says so", async () => {
    const fake = createFakeDataPort(corpus())
    const error = new Error('permission denied')
    const port: TaxonomyDataPort = {...fake, useWriteRecords: () => () => Promise.reject(error)}
    const {result} = await renderRun(port)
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
    const {result} = await renderRun(port)
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toEqual({status: 'failed', spent: 0, error, saved: 0})
  })
})

// #284: a run saves its finished rounds as it goes, and when it stops, so only a closed tab loses
// anything. Every write goes through an in-memory Content Lake the next prepare reads back.
describe('saving as a run goes', () => {
  // 100 concepts over 650 documents: 4 rounds of 100 searches, so a save falls due after the second.
  const ks = Array.from({length: 100}, (_, i) => concept(`k${i}`))
  const docs = Array.from({length: 650}, (_, i) => doc(`d${i}`))
  const forwardScores = Object.fromEntries(
    ks.map((k, c) => [
      k.id,
      {
        self: 9.7,
        scores: Object.fromEntries(
          docs.map((d, i) => [d.id, 5.05 + ((c * 31 + i * 17) % 340) / 100]),
        ),
      },
    ]),
  )
  const big = corpus({schemeConcepts: ks, runDocuments: docs, forwardScores})
  const autoTag = {...AUTO_TAG, searchCap: 1000}

  /** A port whose records live in a store, whose writes can fail, and whose searches are counted. */
  function storing(options: {failWrite?: (write: number, searched: number) => boolean} = {}) {
    const fake = createFakeDataPort(big)
    const store = recordStore()
    const writes: RecordMutation[][] = []
    let searched = 0
    const cancelAt: {at: number; cancel: (() => void) | null} = {at: 0, cancel: null}
    const forward = (params: ForwardSearchParams) => {
      searched += 1
      if (searched === cancelAt.at) cancelAt.cancel?.()
      return fake.useForwardSearch()(params)
    }
    const write = (mutations: readonly RecordMutation[]) => {
      writes.push([...mutations])
      return options.failWrite?.(writes.length, searched)
        ? Promise.reject(new Error('network'))
        : store.write(mutations)
    }
    const read = () => {
      const scheme = store.scheme('scheme')
      return Promise.resolve({concepts: store.concepts(), schemes: scheme ? [scheme] : []})
    }
    const port: TaxonomyDataPort = {
      ...fake,
      useForwardSearch: () => forward,
      useWriteRecords: () => write,
      useReadRecords: () => read,
    }
    return {port, store, writes, cancelAt}
  }
  /** Each save's and write's `lastRun`, in the order sent: what each said the run had spent. */
  const lastRuns = (writes: RecordMutation[][]) =>
    writes.flatMap((request) =>
      request.flatMap((m) => ('patch' in m && m.patch.set?.lastRun ? [m.patch.set.lastRun] : [])),
    ) as {spent: number}[]

  it('saves its finished rounds every ~200 searches, with the run as the most recent', async () => {
    const {port, writes, store} = storing()
    const {result} = await renderRun(port, autoTag)
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toMatchObject({status: 'ready', plan: {estimate: 400}})
    await act(() => result.current.start())
    expect(result.current.state).toMatchObject({
      status: 'done',
      spent: 400,
      saved: 400,
      recordsError: null,
    })
    // Saved after rounds 2 and 4, then written whole.
    expect(lastRuns(writes).map((run) => run.spent)).toEqual([200, 400, 400])
    expect(store.scheme('scheme')?.lastRun).toMatchObject({spent: 400})
  })

  it('saves the rounds a canceled run finished, says how many searches it kept, and the next refresh picks up the rest', async () => {
    const {port, cancelAt} = storing()
    const p = panel('scheme')
    render(
      <Studio port={port} autoTag={autoTag}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    // Canceled 50 searches into the fourth round: rounds 1 and 2 were saved as it went, round 3
    // as it stopped.
    cancelAt.at = 350
    cancelAt.cancel = () => p.read().cancel()
    await act(() => p.read().start())
    expect(p.read().state).toEqual({status: 'canceled', spent: 350, saved: 300})
    expect(
      await screen.findByText(
        '350 searches spent. The scores from 300 of them were saved; the next refresh picks up the rest.',
      ),
    ).toBeInTheDocument()
    await act(() => p.read().prepare(choices))
    expect(p.read().state).toMatchObject({
      status: 'ready',
      plan: {
        mode: 'incremental',
        documentPath: 'forward',
        staleDocuments: docs.slice(597).map((d) => d.id),
        estimate: 100,
      },
    })
  })

  it('keeps going when a save fails, and the next save sends what it missed, holding no document twice', async () => {
    // The first save's scheme request fails, after its documents' requests landed.
    const {port, writes, store} = storing({
      failWrite: (write) => write === 2,
    })
    const {result} = await renderRun(port, autoTag)
    await act(() => result.current.prepare(choices))
    await act(() => result.current.start())
    // The store refuses a _key held twice, so a re-sent document that wasn't unset would fail.
    expect(result.current.state).toMatchObject({status: 'done', spent: 400, recordsError: null})
    expect(writes[1].some((m) => 'patch' in m && m.patch.set?.lastRun)).toBe(true)
    // The next save, after round 4, unsets the first save's documents before appending them again.
    const unset = writes[2].flatMap((m) => ('patch' in m ? (m.patch.unset ?? []) : []))
    expect(unset).toContain(`scores[_key=="${scoreKey('d0')}"]`)
    expect(lastRuns(writes.slice(2, 4)).map((run) => run.spent)).toEqual([400])
    const entries = store.concepts().reduce((sum, r) => sum + r.scores.length, 0)
    expect(entries).toBe(650 * 12)
  })

  it('at completion, saves its last rounds first, and if that fails sends no whole write and says what was kept', async () => {
    // 800 documents: 5 rounds; saved after rounds 2 and 4, so the last round waits for completion.
    const more = Array.from({length: 800}, (_, i) => doc(`d${i}`))
    const scores = Object.fromEntries(
      ks.map((k, c) => [
        k.id,
        {
          self: 9.7,
          scores: Object.fromEntries(
            more.map((d, i) => [d.id, 5.05 + ((c * 31 + i * 17) % 340) / 100]),
          ),
        },
      ]),
    )
    const fake = createFakeDataPort(
      corpus({schemeConcepts: ks, runDocuments: more, forwardScores: scores}),
    )
    const store = recordStore()
    const writes: RecordMutation[][] = []
    let searched = 0
    const port: TaxonomyDataPort = {
      ...fake,
      useForwardSearch: () => (params) => {
        searched += 1
        return fake.useForwardSearch()(params)
      },
      // Every search is in: what's left is the last save, then the whole write.
      useWriteRecords: () => (mutations) => {
        writes.push([...mutations])
        return searched === 500 ? Promise.reject(new Error('network')) : store.write(mutations)
      },
    }
    const p = panel('scheme')
    render(
      <Studio port={port} autoTag={autoTag}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    await act(() => p.read().start())
    expect(p.read().state).toMatchObject({status: 'done', spent: 500, saved: 400})
    // Only the last save's first request went out, and nothing set a record's scores whole.
    expect(writes.some((request) => request.some((m) => 'patch' in m && m.patch.set?.scores))).toBe(
      false,
    )
    expect(
      await screen.findByText(
        '500 searches spent. The scores from 400 of them were saved; the next refresh picks up the rest.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('AutoTag run finished, but not all its scores were saved'),
    ).toBeInTheDocument()
  })
})

describe('a run held above the panel (D25)', () => {
  it('keeps running when the panel goes away, writes its records, and shows its outcome when the panel comes back', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const p = panel('scheme')
    const view = render(
      <Studio port={port}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    let run!: Promise<void>
    act(() => {
      run = p.read().start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    view.rerender(<Studio port={port} />)
    await act(async () => {
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await run
    })
    expect(fake.forwardSearches).toHaveLength(3)
    expect(fake.recordWrites).toHaveLength(2)
    view.rerender(
      <Studio port={port}>
        <p.Panel />
      </Studio>,
    )
    expect(p.read().state).toMatchObject({status: 'done', spent: 3})
  })

  // D33: only searching and staging are one at a time; preparing reads, and spends nothing.
  it('searches one scheme at a time: another scheme can prepare and rebuild, but not start', async () => {
    // Places is calibrated and scored, so it rebuilds for free; Subjects has never run.
    const fake = createFakeDataPort(corpus({records: current('places')}))
    const {port, release, waiting} = gated(fake)
    const subjects = panel('scheme')
    const places = panel('places')
    render(
      <Studio port={port}>
        <subjects.Panel />
        <places.Panel />
      </Studio>,
    )
    await settled()
    await act(() => subjects.read().prepare(choices))
    let run!: Promise<void>
    act(() => {
      run = subjects.read().start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(places.read()).toMatchObject({busy: {scheme: 'scheme'}, canPrepare: true})

    await act(() => places.read().prepare(choices))
    expect(places.read().state).toMatchObject({status: 'done', spent: 0})
    expect(subjects.read().state.status).toBe('running')

    // Places, recalibrating, would search: it plans, but can't start while Subjects searches.
    await act(() => places.read().prepare({...choices, recalibrate: true}))
    expect(places.read().state.status).toBe('ready')
    await act(() => places.read().start())
    expect(places.read().state.status).toBe('ready')
    expect(waiting).toHaveLength(1)

    await act(async () => {
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await run
    })
    expect(places.read()).toMatchObject({busy: null, canPrepare: true})
    expect(subjects.read().state).toMatchObject({status: 'done', spent: 3})
  })

  it("can't prepare a scheme while it searches", async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const p = panel('scheme')
    render(
      <Studio port={port}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    let run!: Promise<void>
    act(() => {
      run = p.read().start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(p.read().canPrepare).toBe(false)
    await act(() => p.read().prepare(choices))
    expect(p.read().state.status).toBe('running')
    await act(async () => {
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await run
    })
    expect(p.read().canPrepare).toBe(true)
  })

  it('keeps the newest prepare of a scheme when an older one finishes reading after it', async () => {
    const fake = createFakeDataPort(corpus({records: current()}))
    // The first read of the documents waits until released; later ones answer at once.
    const inner = fake.useReadRunDocuments()
    let releaseFirst!: () => void
    let calls = 0
    const port: TaxonomyDataPort = {
      ...fake,
      useReadRunDocuments: () => (params) => {
        calls += 1
        if (calls > 1) return inner(params)
        return new Promise((resolve) => {
          releaseFirst = () => resolve(inner(params))
        })
      },
    }
    const {result} = await renderRun(port)
    let first!: Promise<void>
    act(() => {
      // Recalibrating: it would plan a full pass.
      first = result.current.prepare({...choices, recalibrate: true})
    })
    await act(() => result.current.prepare(choices))
    expect(result.current.state).toMatchObject({status: 'done', spent: 0})
    await act(async () => {
      releaseFirst()
      await first
    })
    expect(result.current.state).toMatchObject({status: 'done', spent: 0})
  })

  it("keeps each scheme's own state: one scheme's rebuild leaves another's finished run alone", async () => {
    const fake = createFakeDataPort(corpus({records: current('places')}))
    const subjects = panel('scheme')
    const places = panel('places')
    render(
      <Studio port={fake}>
        <subjects.Panel />
        <places.Panel />
      </Studio>,
    )
    await settled()
    await act(() => subjects.read().prepare(choices))
    await act(() => subjects.read().start())
    const finished = subjects.read().state
    expect(finished).toMatchObject({status: 'done', spent: 3})
    await act(() => places.read().prepare(choices))
    expect(places.read().state).toMatchObject({status: 'done', spent: 0})
    expect(subjects.read().state).toBe(finished)
  })

  it('asks before the page unloads only while a run is searching', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const p = panel('scheme')
    render(
      <Studio port={port}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    expect(unloadIsBlocked()).toBe(false)
    let run!: Promise<void>
    act(() => {
      run = p.read().start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(unloadIsBlocked()).toBe(true)
    await act(async () => {
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await waitFor(() => expect(waiting).toHaveLength(1))
      release()
      await run
    })
    expect(unloadIsBlocked()).toBe(false)
  })

  it('says in a toast when a run finishes, and what it spent', async () => {
    const p = panel('scheme')
    render(
      <Studio port={createFakeDataPort(corpus())}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    await act(() => p.read().start())
    const toast = (await screen.findByText('3 searches spent.')).closest('[data-ui="Toast"]')
    expect(toast).toHaveAttribute('data-tone', 'positive')
  })

  it('says in a toast when a run is canceled, and that nothing was saved', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const p = panel('scheme')
    render(
      <Studio port={port}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    let run!: Promise<void>
    act(() => {
      run = p.read().start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    await act(async () => {
      p.read().cancel()
      release()
      await run
    })
    expect(await screen.findByText('1 search spent. Nothing was saved.')).toBeInTheDocument()
    expect(fake.recordWrites).toEqual([])
  })

  it('cancels the run when the Studio goes away, and writes nothing', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release, waiting} = gated(fake)
    const p = panel('scheme')
    const view = render(
      <Studio port={port}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    let run!: Promise<void>
    act(() => {
      run = p.read().start()
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    view.unmount()
    release()
    await run
    expect(fake.forwardSearches).toHaveLength(1)
    expect(fake.recordWrites).toEqual([])
    expect(unloadIsBlocked()).toBe(false)
  })

  it('needs the holder the plugin mounts around the Studio', () => {
    expect(() =>
      renderHook(() => useSchemeRun({scheme: 'scheme', perspective: undefined})),
    ).toThrow(/SchemeRunProvider/)
  })
})

/** Run a full pass to done, in a Studio around one panel, and hand back the panel. */
async function finishedRun(port: TaxonomyDataPort) {
  const p = panel('scheme')
  render(
    <Studio port={port}>
      <p.Panel />
    </Studio>,
  )
  await settled()
  await act(() => p.read().prepare(choices))
  await act(() => p.read().start())
  const {state} = p.read()
  if (state.status !== 'done') throw new Error(state.status)
  return {p, done: state}
}

/** A port whose staging waits until released, reporting one document done first. */
function gatedStaging(port: ReturnType<typeof createFakeDataPort>) {
  let release!: () => void
  const stage = async (params: StageToReleaseParams): Promise<StageResult> => {
    port.stagings.push(params)
    params.onProgress?.(1, params.changes.length)
    await new Promise<void>((resolve) => {
      release = resolve
    })
    return {staged: params.changes.map((c) => c.document), failed: [], skipped: []}
  }
  return {
    port: {...port, useStageToRelease: () => stage} as TaxonomyDataPort,
    release: () => release(),
  }
}

describe('applying a run (D7, D27, D30)', () => {
  it("records the new release on the scheme, then stages the chosen option's changes into it", async () => {
    const fake = createFakeDataPort(corpus())
    const order: string[] = []
    const write = fake.useWriteRecords()
    const stage = fake.useStageToRelease()
    const port: TaxonomyDataPort = {
      ...fake,
      useWriteRecords: () => (mutations) => {
        order.push('record')
        return write(mutations)
      },
      useStageToRelease: () => (params) => {
        order.push('stage')
        return stage(params)
      },
    }
    const {p, done} = await finishedRun(port)
    order.length = 0
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))

    expect(order).toEqual(['record', 'stage'])
    const [staging] = fake.stagings
    expect(staging.release).toMatch(/^r[0-9A-Za-z]{8}$/)
    expect(staging.create).toEqual({title: 'Auto Tag: Subjects'})
    expect(staging.changes).toEqual(tagChanges(selected(done)))
    expect(staging.specs).toEqual(specs)
    // #267: with the release, the settings and thresholds it stages under, held for the panel.
    const matching = {
      settings: DEFAULT_SELECTION_SETTINGS,
      thresholds: thresholdsFor(done.outcome, 'strict'),
    }
    expect(fake.recordWrites.at(-1)).toEqual(
      stagedWrite('scheme', {release: staging.release, at: expect.any(String) as string}, matching),
    )
    const after = p.read().state
    expect(after.status === 'done' && after.outcome.held).toEqual(matching)
    expect(p.read().state).toMatchObject({
      status: 'done',
      outcome: {...done.outcome, held: matching},
      applied: {
        ...DEFAULTS,
        release: staging.release,
        staged: staging.changes.map((c) => c.document),
        failed: [],
        error: null,
      },
    })
  })

  it('stages under the existing-tags setting chosen when applying', async () => {
    // d1 holds c, weak, in a field with room for one tag; a is strong on d1, and b on d2.
    const staged = async (existingTags: 'keep' | 'reevaluate') => {
      const fake = createFakeDataPort(
        corpus({
          records: current(),
          runDocuments: [
            {...doc('d1'), fields: [{field: 'topics', existing: ['c'], limit: 1}]},
            doc('d2'),
          ],
        }),
      )
      const {p} = await finishedRun(fake)
      const settings = {...DEFAULT_SELECTION_SETTINGS, existingTags}
      await act(() => p.read().apply({settings, release: {title: 'Auto Tag'}}))
      expect(p.read().state).toMatchObject({applied: {settings: {existingTags}}})
      return fake.stagings[0].changes
    }
    expect(await staged('keep')).toEqual([
      {document: 'd2', fields: [{field: 'topics', add: ['b'], remove: []}]},
    ])
    expect(await staged('reevaluate')).toEqual([
      {document: 'd1', fields: [{field: 'topics', add: ['a'], remove: ['c']}]},
      {document: 'd2', fields: [{field: 'topics', add: ['b'], remove: []}]},
    ])
  })

  // D36: one release at a time, read from the scheme record, so another Studio's staging counts.
  // #253, D41: a run covers every field; staging takes only the fields chosen.
  it('stages only the fields chosen, and reads only those', async () => {
    const primary: RunFieldSpec = {
      documentType: 'article',
      field: 'primary',
      kind: 'reference',
      limit: 1,
      contentFields: ['body'],
    }
    const fields = [
      {field: 'topics', existing: [], limit: null},
      {field: 'primary', existing: [], limit: 1},
    ]
    const fake = createFakeDataPort(
      corpus({
        runDocuments: [
          {...doc('d1'), fields},
          {...doc('d2'), fields},
        ],
      }),
    )
    const p = panel('scheme')
    render(
      <Studio port={fake}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare({specs: [...specs, primary], recalibrate: false}))
    await act(() => p.read().start())
    await act(() =>
      p.read().apply({
        ...DEFAULTS,
        fields: [{documentType: 'article', field: 'primary'}],
        release: {title: 'AutoTag'},
      }),
    )
    const [staging] = fake.stagings
    expect(staging.changes.map((c) => c.document)).toEqual(['d1', 'd2'])
    expect(staging.changes.flatMap((c) => c.fields.map((f) => f.field))).toEqual([
      'primary',
      'primary',
    ])
    expect(staging.specs).toEqual([primary])
  })

  // #271, D53: where releases aren't available, each document's draft is edited instead.
  describe('to drafts', () => {
    const noReleases = {features: ['singleDocRelease'], releasesEnabled: true}

    it('creates, records and checks no release, and holds the settings it stages under', async () => {
      // An open release on the record would block a release; drafts don't look.
      const fake = createFakeDataPort(
        corpus({
          releaseSupport: noReleases,
          records: {
            schemes: [{...emptySchemeRecord('scheme'), staged: {release: 'rOpen', at: 't'}}],
          },
          releaseStates: {
            rOpen: {name: 'rOpen', state: 'active', title: 'Earlier', releaseType: 'undecided'},
          },
        }),
      )
      const {p, done} = await finishedRun(fake)
      await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))

      expect(fake.stagings).toEqual([])
      const [drafting] = fake.draftStagings
      expect(drafting.changes).toEqual(tagChanges(selected(done)))
      expect(drafting.specs).toEqual(specs)
      const matching = {
        settings: DEFAULT_SELECTION_SETTINGS,
        thresholds: thresholdsFor(done.outcome, 'strict'),
      }
      // The settings are held before staging; what it changed is recorded after (#272).
      expect(fake.recordWrites.at(-2)).toEqual(
        matchingWrite('scheme', matching, expect.any(String) as string),
      )
      expect(p.read().state).toMatchObject({
        status: 'done',
        outcome: {held: matching},
        applied: {target: 'drafts', release: null, staged: drafting.changes.map((c) => c.document)},
      })
      expect(await screen.findByText('Matches written to drafts')).toBeInTheDocument()
    })

    it('names the documents skipped because their type publishes on edit', async () => {
      const fake = createFakeDataPort(corpus({releaseSupport: noReleases}))
      const port: TaxonomyDataPort = {
        ...fake,
        useStageToDrafts: () => (params) =>
          Promise.resolve({
            staged: params.changes.slice(1).map((c) => c.document),
            failed: [],
            skipped: [
              {document: params.changes[0].document, fields: ['topics'], reason: 'live-edit'},
            ],
            drafted: [],
          }),
      }
      const {p} = await finishedRun(port)
      await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))
      expect(await screen.findByText(/1 that publishes on edit skipped/)).toBeInTheDocument()
    })
  })

  // D115: what an author has done since the plan is skipped, and said.
  it('says how many it skipped because they have changed since', async () => {
    const fake = createFakeDataPort(corpus())
    const port: TaxonomyDataPort = {
      ...fake,
      useStageToRelease: () => (params) =>
        Promise.resolve({
          staged: params.changes.slice(1).map((c) => c.document),
          failed: [],
          skipped: [{document: params.changes[0].document, fields: ['topics'], reason: 'changed'}],
        }),
    }
    const {p} = await finishedRun(port)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))
    expect(
      await screen.findByText(/1 skipped because its tags or pins have changed since\./),
    ).toBeInTheDocument()
  })

  // #272: what staging to drafts changed is recorded, to undo it or publish what AutoTag made.
  describe('recorded drafts', () => {
    const noReleases = {features: ['singleDocRelease'], releasesEnabled: true}
    const recorded = draftedEntries([
      {document: 'created', hadDraft: false, rev: 't-created', before: {topics: null}},
      {
        document: 'existed',
        hadDraft: true,
        rev: 't-existed',
        before: {topics: [{_type: 'reference', _ref: 'c', _key: 'k'}]},
      },
      {document: 'edited', hadDraft: false, rev: 't-edited', before: {topics: null}},
      {document: 'gone', hadDraft: false, rev: 't-gone', before: {topics: null}},
    ])
    const withRecord = (over: FakeDataPortConfig = {}) =>
      corpus({
        releaseSupport: noReleases,
        records: {
          ...current(),
          schemes: [{...emptySchemeRecord('scheme'), drafted: {at: 't', documents: recorded}}],
        },
        draftRevisions: {created: 't-created', existed: 't-existed', edited: 'someone-else'},
        ...over,
      })
    const sentFor = (fake: ReturnType<typeof createFakeDataPort>) =>
      fake.draftActionsSent.map((r) => [r.document, r.actions.map((a) => a.actionType)])

    it('records what a drafts staging changed, in place of the last batch', async () => {
      // The last round is settled: only an editor's draft, one edited since, and one gone remain.
      const settled = recorded.filter((r) => r.document !== 'created')
      const fake = createFakeDataPort(
        withRecord({
          records: {
            ...current(),
            schemes: [{...emptySchemeRecord('scheme'), drafted: {at: 't', documents: settled}}],
          },
        }),
      )
      const {p, done} = await finishedRun(fake)
      await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))

      const staged = tagChanges(selected(done)).map((c) => c.document)
      const written = fake.recordWrites.at(-1) ?? []
      const set = written.flatMap((m) =>
        'patch' in m && m.patch.set?.drafted ? [m.patch.set] : [],
      )
      const {documents, eligible} = set[0]?.drafted as {
        documents: {document: string}[]
        eligible: number
      }
      // #299, D91: the last batch's drafts are their editors' now.
      expect(documents.map((d) => d.document)).toEqual(staged)
      // #299: how many were eligible, for Tagged drafts' line.
      expect(eligible).toBe(staged.length)
    })

    // D116: it was recorded only once every draft was written, so a tab closed partway left up to
    // 1,000 drafts that AutoTag couldn't publish or discard.
    describe('as staging goes', () => {
      const edits = ['x', 'y', 'z'].map((document) => ({
        document,
        hadDraft: false,
        rev: `t-${document}`,
        before: {topics: null},
      }))
      /** Stages one draft at a time. Never finishes, as in a tab that's closed, unless told to. */
      const staging = async (finishes: boolean, failing: readonly number[] = []) => {
        const fake = createFakeDataPort(corpus({releaseSupport: noReleases, records: current()}))
        let saves = 0
        const port: TaxonomyDataPort = {
          ...fake,
          useStageToDrafts:
            () =>
            async ({onDrafted}) => {
              for (const edit of edits) await onDrafted?.([edit])
              if (!finishes) await new Promise(() => {})
              return {
                staged: edits.map((e) => e.document),
                failed: [],
                skipped: [],
                drafted: [...edits],
              }
            },
          useWriteRecords: () => (mutations) => {
            const drafts = mutations.some(
              (m) => 'patch' in m && (m.patch.insert ?? m.patch.set?.drafted),
            )
            return drafts && failing.includes(++saves)
              ? Promise.reject(new Error('Network'))
              : fake.useWriteRecords()(mutations)
          },
        }
        const {p} = await finishedRun(port)
        await act(async () => {
          void p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}})
          await new Promise((resolve) => setTimeout(resolve, 10))
        })
        const {schemes} = await fake.useReadRecords()({schemes: ['scheme']})
        return {
          p,
          recorded: schemes[0].drafted?.documents.map((d) => d.document),
          eligible: schemes[0].drafted?.eligible,
        }
      }

      it('records each few drafts as they’re written', async () => {
        const {p, recorded: documents, eligible} = await staging(false)
        expect(p.read().state.status).toBe('staging')
        expect(documents).toEqual(['x', 'y', 'z'])
        expect(eligible).toBeGreaterThan(0)
      })

      it('makes up for a save that failed with the next, or once more at the end', async () => {
        for (const failing of [[1], [2], [3]]) {
          expect((await staging(true, failing)).recorded).toEqual(['x', 'y', 'z'])
          expect(screen.queryByText(/may not cover them all/)).toBeNull()
          cleanup()
        }
      })

      it('says so when they can’t all be recorded', async () => {
        await staging(true, [3, 4])
        expect(await screen.findByText(/may not cover them all/)).toBeInTheDocument()
      })
    })

    // #299: a publish that fails keeps the count Tagged drafts' line reads.
    it('keeps the eligible count when what failed stays recorded', async () => {
      const fake = createFakeDataPort(
        withRecord({
          records: {
            ...current(),
            schemes: [
              {
                ...emptySchemeRecord('scheme'),
                drafted: {at: 't', documents: recorded, eligible: 9},
              },
            ],
          },
        }),
      )
      const port: TaxonomyDataPort = {
        ...fake,
        useSendDraftActions: () => (requests) =>
          Promise.resolve({
            done: [],
            failed: requests.map((r) => ({document: r.document, error: new Error('409')})),
          }),
      }
      const {p} = await finishedRun(port)
      await act(() => p.read().publish())
      const failed = recorded.filter((r) => r.document !== 'gone')
      expect(fake.recordWrites.at(-1)).toEqual(
        draftedWrite('scheme', failed, expect.any(String) as string, 9),
      )
    })

    // #273: a drafts round waits until AutoTag's drafts from the last are published or undone.
    it('waits while the last round has drafts AutoTag made, unpublished and untouched', async () => {
      const fake = createFakeDataPort(withRecord())
      const {p, done} = await finishedRun(fake)
      await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))

      expect(fake.draftStagings).toEqual([])
      const {state} = p.read()
      if (state.status !== 'done') throw new Error(state.status)
      expect(String(state.applied?.error)).toMatch(
        /1 document from the last batch is still waiting/,
      )
      expect(state.applied?.remaining).toBe(tagChanges(selected(done)).length)
    })

    it('undoes what nobody has edited since, leaves edited drafts to their editors, and ends the record', async () => {
      const fake = createFakeDataPort(withRecord())
      const {p} = await finishedRun(fake)
      let settled: Awaited<ReturnType<ReturnType<typeof p.read>['undo']>> = null
      await act(async () => {
        settled = await p.read().undo()
      })

      expect(sentFor(fake)).toEqual([
        ['created', ['sanity.action.document.discard']],
        ['existed', ['sanity.action.document.edit']],
      ])
      expect(settled).toEqual({
        mode: 'undo',
        done: ['created', 'existed'],
        failed: [],
        left: ['edited'],
        gone: ['gone'],
      })
      expect(fake.recordWrites.at(-1)).toEqual(
        draftedWrite('scheme', [], expect.any(String) as string),
      )
      expect(await screen.findByText('Drafts undone')).toBeInTheDocument()
    })

    it('publishes only the drafts AutoTag made that nobody has edited, keeping the rest to clear', async () => {
      const fake = createFakeDataPort(withRecord())
      const {p} = await finishedRun(fake)
      await act(() => p.read().publish())

      expect(sentFor(fake)).toEqual([['created', ['sanity.action.document.publish']]])
      const kept = recorded.filter((r) => r.document === 'existed' || r.document === 'edited')
      expect(fake.recordWrites.at(-1)).toEqual(
        draftedWrite('scheme', kept, expect.any(String) as string),
      )
      expect(await screen.findByText('Drafts published')).toBeInTheDocument()
      expect(
        screen.getByText(
          '1 document published. 2 documents with unpublished changes outside of AutoTag remain in the draft state.',
        ),
      ).toBeInTheDocument()
    })

    // D113: publishing would put the document back as it was when AutoTag staged it.
    it('leaves a draft whose published document has changed since, and says so', async () => {
      const documents = draftedEntries(
        ['same', 'moved'].map((document) => ({
          document,
          hadDraft: false,
          rev: `t-${document}`,
          publishedRev: 'p1',
          before: {topics: null},
        })),
      )
      const fake = createFakeDataPort(
        withRecord({
          records: {
            ...current(),
            schemes: [{...emptySchemeRecord('scheme'), drafted: {at: 't', documents}}],
          },
          draftRevisions: {same: 't-same', moved: 't-moved'},
          taggedVersions: [
            {_id: 'same', _rev: 'p1', _type: 'article'},
            {_id: 'moved', _rev: 'p2', _type: 'article'},
          ],
        }),
      )
      const {p} = await finishedRun(fake)
      await act(() => p.read().publish())

      expect(sentFor(fake)).toEqual([['same', ['sanity.action.document.publish']]])
      expect(fake.recordWrites.at(-1)).toEqual(
        draftedWrite('scheme', [documents[1]], expect.any(String) as string),
      )
      expect(await screen.findByText(/1 draft is out of date/)).toBeInTheDocument()
    })

    // D114: Sanity can't guard a discard by revision, so the check has to come just before it.
    describe('over more drafts than one group', () => {
      const names = Array.from({length: WRITE_GROUP + 2}, (_, i) => `n${i}`)
      const last = names[names.length - 1]
      const documents = draftedEntries(
        names.map((document) => ({
          document,
          hadDraft: false,
          rev: `t-${document}`,
          before: {topics: null},
        })),
      )
      const many = () =>
        createFakeDataPort(
          withRecord({
            records: {
              ...current(),
              schemes: [{...emptySchemeRecord('scheme'), drafted: {at: 't', documents}}],
            },
            draftRevisions: Object.fromEntries(names.map((n) => [n, `t-${n}`])),
          }),
        )

      it('keeps a draft an editor changed while the ones before it were discarded', async () => {
        const fake = many()
        let calls = 0
        const port: TaxonomyDataPort = {
          ...fake,
          useSendDraftActions: () => async (requests) => {
            if (calls++ === 0) fake.editDraft(last, 'someone-else')
            return fake.useSendDraftActions()(requests)
          },
        }
        const {p} = await finishedRun(port)
        await act(() => p.read().undo())
        expect(fake.draftActionsSent.map((r) => r.document)).toEqual(names.slice(0, -1))
      })

      it('stops when the drafts can’t be read, keeping the rest recorded, and says how far it got', async () => {
        const fake = many()
        let reads = 0
        const port: TaxonomyDataPort = {
          ...fake,
          useReadDraftRevisions: () => (asked) =>
            reads++ === 0
              ? fake.useReadDraftRevisions()(asked)
              : Promise.reject(new Error('Network')),
        }
        const {p} = await finishedRun(port)
        await act(() => p.read().undo())
        expect(fake.draftActionsSent.map((r) => r.document)).toEqual(names.slice(0, WRITE_GROUP))
        expect(fake.recordWrites.at(-1)).toEqual(
          draftedWrite('scheme', documents.slice(WRITE_GROUP), expect.any(String) as string),
        )
        expect(await screen.findByText('Drafts partly undone')).toBeInTheDocument()
        expect(
          screen.getByText(`${WRITE_GROUP} documents undone. 2 documents not tried: Network.`),
        ).toBeInTheDocument()
      })
    })

    // D114: the drafts were gone, and it said nothing had changed.
    it('says what it did when only its record can’t be saved', async () => {
      for (const [mode, line] of [
        [
          'undo',
          /^2 documents undone, 1 left to their editors\. AutoTag couldn’t update its list, so they may still show here\. Discard again to clear them\. Network\.$/,
        ],
        [
          'publish',
          /^1 document published\. .* AutoTag couldn’t update its list, so they may still show here for now\. Network\.$/,
        ],
      ] as const) {
        const fake = createFakeDataPort(withRecord())
        let sent = false
        const port: TaxonomyDataPort = {
          ...fake,
          useSendDraftActions: () => (requests) => {
            sent = true
            return fake.useSendDraftActions()(requests)
          },
          useWriteRecords: () => (mutations) =>
            sent ? Promise.reject(new Error('Network')) : fake.useWriteRecords()(mutations),
        }
        const {p} = await finishedRun(port)
        await act(() => p.read()[mode]())
        expect(await screen.findByText(line)).toBeInTheDocument()
        expect(screen.queryByText(/Nothing was changed/)).toBeNull()
        cleanup()
      }
    })

    it('says nothing changed when nothing did', async () => {
      const fake = createFakeDataPort(withRecord())
      const port: TaxonomyDataPort = {
        ...fake,
        useReadDraftRevisions: () => () => Promise.reject(new Error('Network')),
      }
      const {p} = await finishedRun(port)
      await act(() => p.read().undo())
      expect(await screen.findByText('Couldn’t undo the drafts')).toBeInTheDocument()
      expect(screen.getByText('Nothing was changed. Network')).toBeInTheDocument()
      // Every draft is still recorded, and no longer said to be on its way out.
      expect(fake.recordWrites.at(-1)).toEqual(
        draftedWrite('scheme', recorded, expect.any(String) as string),
      )
    })

    // D129: a batch goes one document at a time, and only turned its buttons off.
    it('says how far publishing and discarding have got', async () => {
      const total = WRITE_GROUP * 2 + 1
      const names = Array.from({length: total}, (_, i) => `n${i}`)
      const documents = draftedEntries(
        names.map((document) => ({
          document,
          hadDraft: false,
          rev: `t-${document}`,
          before: {topics: null},
        })),
      )
      for (const mode of ['publish', 'undo'] as const) {
        const fake = createFakeDataPort(
          withRecord({
            records: {
              ...current(),
              schemes: [{...emptySchemeRecord('scheme'), drafted: {at: 't', documents}}],
            },
            draftRevisions: Object.fromEntries(names.map((n) => [n, `t-${n}`])),
          }),
        )
        const p = panel('scheme')
        const other = panel('other')
        let goOn = () => {}
        const port: TaxonomyDataPort = {
          ...fake,
          useSendDraftActions: () => async (requests) => {
            await new Promise<void>((resolve) => (goOn = resolve))
            return fake.useSendDraftActions()(requests)
          },
        }
        render(
          <Studio port={port}>
            <p.Panel />
            <other.Panel />
          </Studio>,
        )
        await settled()
        /** Lets what's going on go as far as it can before the next group is sent. */
        const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)))
        void p.read()[mode]()
        await tick()
        for (const done of [0, WRITE_GROUP, WRITE_GROUP * 2]) {
          expect(p.read().settlingDrafts).toEqual({scheme: 'scheme', mode, done, total})
          expect(other.read().settlingDrafts).toBeNull()
          goOn()
          await tick()
        }
        expect(p.read().settlingDrafts).toBeNull()
        cleanup()
      }
    })

    // D125: it held the turn and nothing said so. Refresh did nothing, and closing the tab didn't ask.
    it('is busy while drafts are published, in every scheme’s panel', async () => {
      const fake = createFakeDataPort(withRecord())
      let finish = () => {}
      const port: TaxonomyDataPort = {
        ...fake,
        useSendDraftActions: () => async (requests) => {
          await new Promise<void>((resolve) => (finish = resolve))
          return fake.useSendDraftActions()(requests)
        },
      }
      const mine = panel('scheme')
      const other = panel('other')
      render(
        <Studio port={port}>
          <mine.Panel />
          <other.Panel />
        </Studio>,
      )
      await settled()
      expect(unloadIsBlocked()).toBe(false)
      let published: Promise<unknown> = Promise.resolve()
      await act(async () => {
        published = mine.read().publish()
        await new Promise((resolve) => setTimeout(resolve, 5))
      })
      expect(mine.read()).toMatchObject({settling: true, canPrepare: false, busy: null})
      expect(other.read()).toMatchObject({settling: false, busy: {scheme: 'scheme'}})
      expect(unloadIsBlocked()).toBe(true)
      await act(async () => {
        finish()
        await published
      })
      expect(mine.read()).toMatchObject({settling: false, canPrepare: true})
      expect(other.read().busy).toBeNull()
      expect(unloadIsBlocked()).toBe(false)
    })

    it('clears the batch, leaving its drafts as they are', async () => {
      const fake = createFakeDataPort(withRecord())
      const {p} = await finishedRun(fake)
      await act(() => p.read().clearDrafts())
      expect(fake.draftActionsSent).toEqual([])
      expect(fake.recordWrites.at(-1)).toEqual(
        draftedWrite('scheme', [], expect.any(String) as string),
      )
    })

    // #299, D92: Studio's "Discard changes" took AutoTag's tags with the draft.
    describe('putting back a draft discarded in Studio', () => {
      const [entry] = draftedEntries([
        {
          document: 'gone',
          hadDraft: true,
          rev: 't0',
          publishedRev: 'p1',
          before: {topics: null},
          after: {topics: ['a']},
        },
      ])
      const discarded = (over: {_rev?: string; discarding?: true} = {}) =>
        createFakeDataPort(
          withRecord({
            records: {
              ...current(),
              schemes: [
                {
                  ...emptySchemeRecord('scheme'),
                  drafted: {
                    at: 't',
                    documents: [entry],
                    eligible: 3,
                    ...(over.discarding ? {discarding: true} : {}),
                  },
                },
              ],
            },
            taggedVersions: [{_id: 'gone', _rev: over._rev ?? 'p1', _type: 'article'}],
          }),
        )

      it('stages its tags again, from the published document, as AutoTag’s own draft', async () => {
        const fake = discarded()
        const {p} = await finishedRun(fake)
        await act(() => p.read().restoreDrafts(specs))
        expect(fake.draftStagings.map((s) => s.changes)).toEqual([
          [{document: 'gone', fields: [{field: 'topics', add: ['a'], remove: []}]}],
        ])
        const set = fake.recordWrites.at(-1)?.flatMap((m) => ('patch' in m ? [m.patch.set] : []))[0]
        expect(set?.drafted).toMatchObject({
          eligible: 3,
          documents: [{document: 'gone', hadDraft: false, rev: 't-gone'}],
        })
      })

      it('only drops one that was published', async () => {
        const fake = discarded({_rev: 'p2'})
        const {p} = await finishedRun(fake)
        await act(() => p.read().restoreDrafts(specs))
        expect(fake.draftStagings).toEqual([])
        expect(fake.recordWrites.at(-1)).toEqual(
          draftedWrite('scheme', [], expect.any(String) as string),
        )
      })

      // Another Studio's Discard takes the drafts away before it ends the record.
      it('writes nothing while AutoTag itself is discarding them', async () => {
        const fake = discarded({discarding: true})
        const {p} = await finishedRun(fake)
        const writes = fake.recordWrites.length
        await act(() => p.read().restoreDrafts(specs))
        expect(fake.draftStagings).toEqual([])
        expect(fake.recordWrites).toHaveLength(writes)
      })

      it('says a Discard is under way before it takes any draft', async () => {
        const fake = createFakeDataPort(withRecord())
        const {p} = await finishedRun(fake)
        await act(() => p.read().undo())
        const [flagged] = fake.recordWrites
          .at(-2)!
          .flatMap((m) => ('patch' in m ? [m.patch.set?.drafted] : []))
        expect(flagged).toMatchObject({discarding: true})
      })
    })

    // #299, D91: Discard takes AutoTag's tags out of a draft edited since, and keeps its edits.
    it('takes only its own tags out of a draft edited since', async () => {
      const [edited] = draftedEntries([
        {
          document: 'edited',
          hadDraft: false,
          rev: 't-edited',
          before: {topics: null},
          after: {topics: ['a']},
        },
      ])
      const fake = createFakeDataPort(
        withRecord({
          records: {
            ...current(),
            schemes: [{...emptySchemeRecord('scheme'), drafted: {at: 't', documents: [edited]}}],
          },
          taggedVersions: [
            {
              _id: 'drafts.edited',
              _rev: 'someone-else',
              _type: 'article',
              topics: [{_type: 'reference', _ref: 'a', _key: 'k'}],
            },
          ],
        }),
      )
      const {p} = await finishedRun(fake)
      await act(() => p.read().undo())
      expect(fake.draftActionsSent).toEqual([
        {
          document: 'edited',
          actions: [
            {
              actionType: 'sanity.action.document.edit',
              draftId: 'drafts.edited',
              publishedId: 'edited',
              patch: {unset: ['topics']},
            },
          ],
        },
      ])
    })

    it('keeps a document whose request failed in the record, to try again', async () => {
      const fake = createFakeDataPort(withRecord())
      const error = new Error('409')
      const port: TaxonomyDataPort = {
        ...fake,
        useSendDraftActions: () => (requests) =>
          Promise.resolve({
            done: requests.slice(1).map((r) => r.document),
            failed: [{document: requests[0].document, error}],
          }),
      }
      const {p} = await finishedRun(port)
      await act(() => p.read().undo())

      const created = recorded.filter((r) => r.document === 'created')
      expect(fake.recordWrites.at(-1)).toEqual(
        draftedWrite('scheme', created, expect.any(String) as string),
      )
    })
  })

  // #273: a release holds at most 1,000 document versions, so a round does too.
  it('stages at most 1,000 documents a round, saying how many are left for the next', async () => {
    const many = Array.from({length: 1002}, (_, i) => doc(`d${i}`))
    const scores = (raw: number) => Object.fromEntries(many.map((d) => [d.id, raw]))
    const fake = createFakeDataPort(
      corpus({
        runDocuments: many,
        forwardScores: {
          a: {self: 9, scores: scores(8)},
          b: {self: 9, scores: scores(6)},
          c: {self: 9, scores: scores(5.5)},
        },
      }),
    )
    const {p} = await finishedRun(fake)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))

    const [staging] = fake.stagings
    expect(staging.changes).toHaveLength(1000)
    expect(staging.changes[0].document).toBe('d0')
    expect(p.read().state).toMatchObject({applied: {remaining: 2}})
    expect(await screen.findByText(/2 documents left for the next batch/)).toBeInTheDocument()
  })

  // #298, D85: Filter and sort chooses the batch; the rest wait for the next.
  it('stages the batch Filter and sort chose, in its order, saying how many wait', async () => {
    // Created a day apart, d0 first: oldest first is id order, and newest first its reverse.
    const many = Array.from({length: 30}, (_, i) => ({
      ...doc(`d${String(i).padStart(2, '0')}`),
      createdAt: `2026-11-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    }))
    const scores = (raw: number) => Object.fromEntries(many.map((d) => [d.id, raw]))
    const fake = createFakeDataPort(
      corpus({
        runDocuments: many,
        forwardScores: {
          a: {self: 9, scores: scores(8)},
          b: {self: 9, scores: scores(6)},
          c: {self: 9, scores: scores(5.5)},
        },
      }),
    )
    const {p} = await finishedRun(fake)
    await act(() =>
      p.read().apply({
        ...DEFAULTS,
        batch: {order: 'newest', untaggedOnly: false, size: 25},
        release: {title: 'AutoTag'},
      }),
    )

    const [staging] = fake.stagings
    expect(staging.changes.map((c) => c.document)).toEqual(
      many
        .map((d) => d.id)
        .reverse()
        .slice(0, 25),
    )
    expect(p.read().state).toMatchObject({applied: {remaining: 5}})
    expect(await screen.findByText(/5 documents left for the next batch/)).toBeInTheDocument()
  })

  it('says when a round stopped on a repeated error, and how many are left', async () => {
    const fake = createFakeDataPort(corpus())
    const error = new Error('Document limit exceeded')
    const port: TaxonomyDataPort = {
      ...fake,
      useStageToRelease: () => (params) =>
        Promise.resolve({
          staged: [],
          failed: params.changes.slice(0, 1).map((c) => ({document: c.document, error})),
          skipped: [],
          stopped: {error, untried: params.changes.slice(1).map((c) => c.document)},
        }),
    }
    const {p} = await finishedRun(port)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))
    expect(await screen.findByText('Staging stopped')).toBeInTheDocument()
    expect(screen.getByText(/the same error repeated: Document limit exceeded/)).toBeInTheDocument()
  })

  it("refuses to stage while it's still reading whether releases are available", async () => {
    const fake = createFakeDataPort(corpus({releaseSupport: null}))
    const {p} = await finishedRun(fake)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'AutoTag'}}))

    expect(fake.stagings).toEqual([])
    expect(fake.draftStagings).toEqual([])
    const {state} = p.read()
    if (state.status !== 'done') throw new Error(state.status)
    expect(String(state.applied?.error)).toMatch(/Content Releases/)
  })

  it('refuses to stage while the release it last staged into is open', async () => {
    const fake = createFakeDataPort(
      corpus({
        records: {schemes: [{...emptySchemeRecord('scheme'), staged: {release: 'rOpen', at: 't'}}]},
        releaseStates: {
          rOpen: {name: 'rOpen', state: 'active', title: 'Earlier', releaseType: 'undecided'},
        },
      }),
    )
    const {p} = await finishedRun(fake)
    const writes = fake.recordWrites.length
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))

    expect(fake.stagings).toEqual([])
    expect(fake.recordWrites).toHaveLength(writes)
    expect(p.read().state).toMatchObject({applied: {release: null, staged: []}})
    expect(
      await screen.findByText(/Documents are already staged in .Earlier.\./),
    ).toBeInTheDocument()
  })

  it('stages again once that release is published, archived or gone', async () => {
    const fake = createFakeDataPort(
      corpus({
        records: {schemes: [{...emptySchemeRecord('scheme'), staged: {release: 'rDone', at: 't'}}]},
        releaseStates: {
          rDone: {name: 'rDone', state: 'published', title: 'Earlier', releaseType: 'asap'},
        },
      }),
    )
    const {p} = await finishedRun(fake)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))
    expect(fake.stagings).toHaveLength(1)
  })

  it('creates no release when the settings change nothing, and say so', async () => {
    // Each document already holds what the stored scores would give it.
    const fake = createFakeDataPort(
      corpus({
        records: current(),
        runDocuments: [
          {...doc('d1'), fields: [{field: 'topics', existing: ['a'], limit: null}]},
          {...doc('d2'), fields: [{field: 'topics', existing: ['b'], limit: null}]},
        ],
      }),
    )
    const {p} = await finishedRun(fake)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))

    expect(fake.stagings).toEqual([])
    expect(p.read().state).toMatchObject({
      status: 'done',
      applied: {...DEFAULTS, release: null, staged: [], failed: [], error: null},
    })
    expect(await screen.findByText('These settings change no documents.')).toBeInTheDocument()
  })

  // #260, #264: the panel passes the thresholds it shows, so what's staged is what it showed.
  it("stages under the thresholds given, or else the level's, and records them", async () => {
    // On the held floor of 5, a scores 0.75 on d1 and b 0.75 on d2: nothing reaches 0.8.
    const fake = createFakeDataPort(corpus({records: current()}))
    const {p} = await finishedRun(fake)
    const settings = {...DEFAULT_SELECTION_SETTINGS, matches: 'strong-and-good' as const}
    const thresholds = {strong: 0.8, good: 0.8}
    await act(() => p.read().apply({settings, thresholds, release: {title: 'AutoTag'}}))
    expect(fake.stagings).toEqual([])
    expect(p.read().state).toMatchObject({applied: {settings, thresholds, release: null}})

    // Strict over d1's and d2's best matches, 0.75 each: strong 0.75, and good 85% of it.
    await act(() => p.read().apply({settings, release: {title: 'AutoTag'}}))
    expect(fake.stagings).toHaveLength(1)
    expect(p.read().state).toMatchObject({
      applied: {
        thresholds: {strong: 0.75, good: 0.75 * 0.85},
        release: expect.any(String) as string,
      },
    })
  })

  it('stages nothing under settings the rules refuse, and says why', async () => {
    const fake = createFakeDataPort(corpus({records: current()}))
    const {p} = await finishedRun(fake)
    const writes = fake.recordWrites.length
    const settings = {...DEFAULT_SELECTION_SETTINGS, min: 5, max: 4}
    await act(() => p.read().apply({settings, release: {title: 'AutoTag'}}))
    expect(fake.stagings).toEqual([])
    expect(fake.recordWrites).toHaveLength(writes)
    const {state} = p.read()
    if (state.status !== 'done') throw new Error(state.status)
    expect(state.applied).toMatchObject({release: null, staged: []})
    expect(String(state.applied?.error)).toMatch(/minimum-exceeds-max/)
    expect(await screen.findByText('Couldn’t stage the matches')).toBeInTheDocument()
  })

  it('shows its progress while staging, counts as busy, and asks before the page unloads', async () => {
    const fake = createFakeDataPort(corpus())
    const {port, release} = gatedStaging(fake)
    const p = panel('scheme')
    const other = panel('places')
    render(
      <Studio port={port}>
        <p.Panel />
        <other.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    await act(() => p.read().start())
    let applying!: Promise<void>
    act(() => {
      applying = p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}})
    })
    // It shows none done from the press (D132), and the first once the settings are saved.
    await waitFor(() =>
      expect(p.read().state).toMatchObject({
        status: 'staging',
        ...DEFAULTS,
        release: expect.stringMatching(/^r[0-9A-Za-z]{8}$/) as string,
        progress: {done: 1, total: 2},
      }),
    )
    expect(other.read()).toMatchObject({busy: {scheme: 'scheme'}, canPrepare: true})
    expect(unloadIsBlocked()).toBe(true)
    await act(async () => {
      release()
      await applying
    })
    expect(p.read().state).toMatchObject({status: 'done', applied: {staged: ['d1', 'd2']}})
    expect(unloadIsBlocked()).toBe(false)
    expect(await screen.findByText('2 documents staged.')).toBeInTheDocument()
  })

  it('reports a release that was refused, keeping the results to try again', async () => {
    const fake = createFakeDataPort(corpus())
    const error = Object.assign(new Error('Forbidden'), {statusCode: 403})
    const port: TaxonomyDataPort = {...fake, useStageToRelease: () => () => Promise.reject(error)}
    const {p, done} = await finishedRun(port)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))

    // The settings were held with the release record, before staging was refused (#267).
    const matching = {
      settings: DEFAULT_SELECTION_SETTINGS,
      thresholds: thresholdsFor(done.outcome, 'strict'),
    }
    expect(p.read().state).toMatchObject({
      status: 'done',
      outcome: {...done.outcome, held: matching},
      applied: {...DEFAULTS, staged: [], failed: [], error},
    })
    const toast = (await screen.findByText('Nothing was staged. Forbidden')).closest(
      '[data-ui="Toast"]',
    )
    expect(toast).toHaveAttribute('data-tone', 'critical')
    // The release was never made, so the record of it is cleared again (D36).
    expect(fake.recordWrites.at(-1)).toEqual(stagedClear('scheme'))
  })

  it('names the documents that failed, beside the ones staged', async () => {
    const fake = createFakeDataPort(corpus())
    const error = new Error('409 revision changed')
    const port: TaxonomyDataPort = {
      ...fake,
      useStageToRelease: () => (params) =>
        Promise.resolve({
          staged: params.changes.slice(1).map((c) => c.document),
          failed: [{document: params.changes[0].document, error}],
          skipped: [],
        }),
    }
    const {p} = await finishedRun(port)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))

    expect(p.read().state).toMatchObject({
      applied: {staged: ['d2'], failed: [{document: 'd1', error}], skipped: [], error: null},
    })
    expect(await screen.findByText('1 document staged, 1 failed.')).toBeInTheDocument()
  })

  // D35: fields the current user can't edit are skipped at staging, and listed.
  it('lists the fields skipped as read-only, and says staging was only partly done', async () => {
    const fake = createFakeDataPort(corpus())
    const port: TaxonomyDataPort = {
      ...fake,
      useStageToRelease: () => (params) =>
        Promise.resolve({
          staged: params.changes.slice(1).map((c) => c.document),
          failed: [],
          skipped: [
            {document: params.changes[0].document, fields: ['topics'], reason: 'read-only'},
          ],
        }),
    }
    const {p} = await finishedRun(port)
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))

    expect(p.read().state).toMatchObject({
      applied: {staged: ['d2'], failed: [], skipped: [{document: 'd1', fields: ['topics']}]},
    })
    const toast = (await screen.findByText('Matches partly staged')).closest('[data-ui="Toast"]')
    expect(toast).toHaveTextContent('1 document staged, 1 with read-only fields skipped.')
  })

  it('applies only a finished run', async () => {
    const fake = createFakeDataPort(corpus())
    const p = panel('scheme')
    render(
      <Studio port={fake}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    await act(() => p.read().prepare(choices))
    await act(() => p.read().apply({...DEFAULTS, release: {title: 'Auto Tag: Subjects'}}))
    expect(fake.stagings).toEqual([])
    expect(p.read().state.status).toBe('ready')
  })
})

describe('clearing the staged release (D36)', () => {
  const recorded = (state: string) =>
    corpus({
      records: {schemes: [{...emptySchemeRecord('scheme'), staged: {release: 'rOpen', at: 't'}}]},
      releaseStates: {
        rOpen: {name: 'rOpen', state, title: 'Auto Tag: Subjects', releaseType: 'undecided'},
      },
    })
  const mounted = async (port: TaxonomyDataPort) => {
    const p = panel('scheme')
    render(
      <Studio port={port}>
        <p.Panel />
      </Studio>,
    )
    await settled()
    return p
  }

  it('archives and deletes the open release, then clears the record, and says so', async () => {
    const fake = createFakeDataPort(recorded('active'))
    const p = await mounted(fake)
    await act(() => p.read().clear())

    expect(fake.clears).toEqual(['rOpen'])
    expect(fake.recordWrites).toEqual([stagedClear('scheme')])
    expect(await screen.findByText('Staged documents cleared')).toBeInTheDocument()
  })

  // A scheduled release has to be unscheduled before it can be archived.
  it("won't clear a release that isn't active, and says why", async () => {
    const fake = createFakeDataPort(recorded('scheduled'))
    const p = await mounted(fake)
    await act(() => p.read().clear())

    expect(fake.clears).toEqual([])
    expect(fake.recordWrites).toEqual([])
    expect(await screen.findByText(/Unschedule it in Releases first/)).toBeInTheDocument()
  })

  it('keeps the record when the release was archived but not deleted', async () => {
    const fake = createFakeDataPort(recorded('active'))
    const error = new Error('Forbidden')
    const port: TaxonomyDataPort = {
      ...fake,
      useClearRelease: () => () => Promise.resolve({archived: true, deleted: false, error}),
    }
    const p = await mounted(port)
    await act(() => p.read().clear())

    expect(fake.recordWrites).toEqual([])
    const toast = (await screen.findByText('Release archived, not deleted')).closest(
      '[data-ui="Toast"]',
    )
    expect(toast).toHaveAttribute('data-tone', 'caution')
  })

  it('does nothing when no open release is recorded', async () => {
    const fake = createFakeDataPort(corpus())
    const p = await mounted(fake)
    await act(() => p.read().clear())
    expect(fake.clears).toEqual([])
    expect(fake.recordWrites).toEqual([])
  })
})

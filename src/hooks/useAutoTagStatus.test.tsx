import {act, render, renderHook, waitFor} from '@testing-library/react'
import type {ReactNode} from 'react'
import {describe, expect, it, vi} from 'vitest'

import {SchemeRunProvider} from '../components/SchemeRunProvider'
import type {Calibration} from '../core/autoTag/calibration'
import type {AutoTagConfig} from '../core/autoTag/config'
import {withFilterOptions} from '../core/autoTag/fieldOptions'
import {emptySchemeRecord} from '../core/autoTag/records'
import type {RunConcept} from '../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'
import {DEFAULT_SELECTION_SETTINGS} from '../core/autoTag/settings'
import type {TaxonomyDataPort} from '../core/ports'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort, type FakeDataPortConfig} from '../test/FakeDataPort'
import {UiProviders} from '../test/renderWithUi'

/** Studio's compiled schema: an article with a themes field bound to the scheme. */
const mocks = vi.hoisted(() => ({schema: null as unknown}))
vi.mock('sanity', () => ({useSchema: () => mocks.schema}))

import {useAutoTagStatus} from './useAutoTagStatus'
import {useSchemeRun} from './useSchemeRun'

const filter = withFilterOptions((props: unknown) => props, {
  schemeId: 'sch1',
  branchId: null,
  autoTag: {contentFields: ['body']},
})
const types: Record<string, unknown> = {
  article: {
    name: 'article',
    title: 'Article',
    jsonType: 'object',
    type: {name: 'document'},
    fields: [
      {
        name: 'themes',
        type: {name: 'array', title: 'Themes', jsonType: 'array', of: [{options: {filter}}]},
      },
    ],
  },
  skosConcept: {
    name: 'skosConcept',
    title: 'Concept',
    jsonType: 'object',
    type: {name: 'document'},
    fields: [],
  },
}
mocks.schema = {getTypeNames: () => Object.keys(types), get: (name: string) => types[name]}

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id,
  definition: `${id} defined.`,
  example: `${id} example.`,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})

const CALIBRATION: Calibration & {at: string} = {
  floor: 4.8,
  mins: [0.36, 0.43],
  shares: [0.161, 0.051],
  pairs: 146,
  documents: 73,
  concepts: 2,
  thin: false,
  at: '2026-12-07T00:00:00Z',
}

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}

const config = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {
    enabled: true,
    projection: '{ _type == "article" => { title } }',
    status: 'ready',
  },
  coverage: {article: 'projected', skosConcept: 'projected'},
  schemeConcepts: [concept('a'), concept('b', {example: null})],
  documentCounts: {article: 73},
  records: {schemes: [{...emptySchemeRecord('scheme'), calibration: CALIBRATION}]},
  ...over,
})

function wrapper(port: TaxonomyDataPort) {
  return function Studio({children}: {children: ReactNode}) {
    return (
      <UiProviders>
        <TaxonomyPortProvider port={port}>
          <SchemeRunProvider autoTag={AUTO_TAG}>{children}</SchemeRunProvider>
        </TaxonomyPortProvider>
      </UiProviders>
    )
  }
}

const params = {scheme: 'scheme', schemeId: 'sch1', perspective: undefined}

describe('useAutoTagStatus', () => {
  it("reads the scheme's status: its fields with counts and coverage, its concepts and its calibration", async () => {
    const port = createFakeDataPort(config())
    const {result} = renderHook(() => useAutoTagStatus(params), {wrapper: wrapper(port)})

    await waitFor(() => expect(result.current.status).not.toBeNull())
    const {status} = result.current
    expect(status?.fields.map((f) => [f.documentType, f.field, f.coverage, f.documents])).toEqual([
      ['article', 'themes', 'projected', 73],
    ])
    expect(status?.concepts).toMatchObject({canTag: 2, noExample: 1})
    expect(status?.calibration).toEqual(CALIBRATION)
    expect(status?.readiness.canRun).toBe(true)
    expect(port.lastCountParams).toEqual({types: ['article'], perspective: undefined})
    expect(result.current.loading).toBe(false)
  })

  // #277: the coverage read's projected fields reach each field's warnings.
  it("warns of a tag field the projection embeds, from the coverage read's field names", async () => {
    const port = createFakeDataPort(config({projectedFields: {article: ['title', 'themes']}}))
    const {result} = renderHook(() => useAutoTagStatus(params), {wrapper: wrapper(port)})

    await waitFor(() => expect(result.current.status).not.toBeNull())
    expect(result.current.status?.fields.map((f) => [f.field, f.warnings])).toEqual([
      ['themes', ['tags-embedded']],
    ])
  })

  it('is loading until the embeddings settings have been read', () => {
    const port = createFakeDataPort(config({embeddingsSettings: undefined}))
    const {result} = renderHook(() => useAutoTagStatus(params), {wrapper: wrapper(port)})
    expect(result.current).toMatchObject({loading: true, status: null})
  })

  it('reads again on refresh', async () => {
    const fixtures = config()
    const port = createFakeDataPort(fixtures)
    const {result} = renderHook(() => useAutoTagStatus(params), {wrapper: wrapper(port)})
    await waitFor(() => expect(result.current.status?.fields[0].documents).toBe(73))

    fixtures.documentCounts = {article: 74}
    act(() => result.current.refresh())
    await waitFor(() => expect(result.current.status?.fields[0].documents).toBe(74))
  })

  it('reads again when a run of the scheme finishes', async () => {
    const fake = createFakeDataPort(
      config({
        runDocuments: [
          {
            id: 'd1',
            type: 'article',
            fingerprint: 'f1',
            chunks: [],
            fields: [{field: 'themes', existing: [], limit: null}],
          },
        ],
        forwardScores: {a: {self: 9, scores: {d1: 8}}, b: {self: 9, scores: {d1: 6}}},
        records: undefined,
      }),
    )
    const counted = vi.fn(fake.useCountDocuments())
    const port: TaxonomyDataPort = {...fake, useCountDocuments: () => counted}
    const {result} = renderHook(
      () => ({status: useAutoTagStatus(params), run: useSchemeRun(params)}),
      {wrapper: wrapper(port)},
    )
    await waitFor(() => expect(result.current.status.status).not.toBeNull())
    expect(counted).toHaveBeenCalledTimes(1)

    const specs = [
      {
        documentType: 'article',
        field: 'themes',
        kind: 'array' as const,
        limit: null,
        contentFields: ['body'],
      },
    ]
    await act(() => result.current.run.prepare({specs, recalibrate: false}))
    await act(() => result.current.run.start())
    await waitFor(() => expect(counted).toHaveBeenCalledTimes(2))
  })

  // D33: a free rebuild runs on every selection change, and mustn't cost three more queries.
  it('reads again after staging, but not after a free rebuild', async () => {
    // A held calibration and nothing to score: the plan costs nothing.
    const fake = createFakeDataPort(config({schemeConcepts: [], runDocuments: []}))
    const counted = vi.fn(fake.useCountDocuments())
    const port: TaxonomyDataPort = {...fake, useCountDocuments: () => counted}
    const {result} = renderHook(
      () => ({status: useAutoTagStatus(params), run: useSchemeRun(params)}),
      {wrapper: wrapper(port)},
    )
    await waitFor(() => expect(result.current.status.status).not.toBeNull())
    expect(counted).toHaveBeenCalledTimes(1)

    await act(() => result.current.run.prepare({specs: [], recalibrate: false}))
    expect(result.current.run.state).toMatchObject({status: 'done', spent: 0})
    await act(() => result.current.run.prepare({specs: [], recalibrate: false}))
    expect(counted).toHaveBeenCalledTimes(1)

    await act(() =>
      result.current.run.apply({
        settings: DEFAULT_SELECTION_SETTINGS,
        release: {title: 'Auto Tag: Subjects'},
      }),
    )
    await waitFor(() => expect(counted).toHaveBeenCalledTimes(2))
  })

  // D36: the panel blocks Stage while the release it staged into is open, and reads again on Clear.
  it('reads the open release the scheme staged into, and again after it is cleared', async () => {
    const fake = createFakeDataPort(
      config({
        records: {
          schemes: [
            {
              ...emptySchemeRecord('scheme'),
              calibration: CALIBRATION,
              staged: {release: 'rOpen', at: 't'},
            },
          ],
        },
        releaseStates: {
          rOpen: {name: 'rOpen', state: 'active', title: 'Auto Tag', releaseType: 'undecided'},
        },
      }),
    )
    const {result} = renderHook(
      () => ({status: useAutoTagStatus(params), run: useSchemeRun(params)}),
      {wrapper: wrapper(fake)},
    )
    await waitFor(() =>
      expect(result.current.status.status?.staged).toMatchObject({
        release: 'rOpen',
        clearable: true,
      }),
    )

    await act(() => result.current.run.clear())
    expect(fake.clears).toEqual(['rOpen'])
    await waitFor(() => expect(result.current.status.status?.staged).toBeNull())
  })

  // #291: a projection changed with the CLI shows without a Studio reload.
  describe('reading the setup again', () => {
    const LEFT_OUT = '{ _type == "skosConcept" => { prefLabel } }'
    const NAMED = '{ _type == "skosConcept" => { prefLabel }, _type == "article" => { title } }'
    /** `dev` before Andy's fix: the projection leaves the articles out. */
    const leftOut = () =>
      config({
        embeddingsSettings: {enabled: true, projection: LEFT_OUT, status: 'ready'},
        coverage: {article: 'unprojected', skosConcept: 'projected'},
      })
    /** After it: the CLI added the articles. */
    const fix = (fixtures: FakeDataPortConfig) => {
      fixtures.embeddingsSettings = {enabled: true, projection: NAMED, status: 'ready'}
      fixtures.coverage = {article: 'projected', skosConcept: 'projected'}
    }

    it('reads the settings and the coverage again each time the panel opens', async () => {
      const fixtures = leftOut()
      const port = createFakeDataPort(fixtures)
      const Studio = wrapper(port)
      let latest: ReturnType<typeof useAutoTagStatus> | null = null
      function Panel() {
        latest = useAutoTagStatus(params)
        return null
      }
      const view = render(
        <Studio>
          <Panel />
        </Studio>,
      )
      await waitFor(() =>
        expect(latest?.status?.readiness.problems).toEqual(['types-not-projected']),
      )

      fix(fixtures)
      view.rerender(<Studio>{null}</Studio>)
      latest = null
      view.rerender(
        <Studio>
          <Panel />
        </Studio>,
      )
      await waitFor(() => expect(latest?.status?.readiness.canRun).toBe(true))
      expect(port.coverageReads.at(-1)).toEqual({
        types: ['article', 'skosConcept'],
        projection: NAMED,
      })
    })

    it('reads them again when the tab regains focus, while the projection leaves a tagged type out', async () => {
      const fixtures = leftOut()
      const port = createFakeDataPort(fixtures)
      const {result} = renderHook(() => useAutoTagStatus(params), {wrapper: wrapper(port)})
      await waitFor(() => expect(result.current.status?.readiness.canRun).toBe(false))

      fix(fixtures)
      act(() => {
        window.dispatchEvent(new Event('focus'))
      })
      await waitFor(() => expect(result.current.status?.readiness.canRun).toBe(true))
    })

    it("doesn't read again on focus once nothing the settings decide stops a run", async () => {
      const port = createFakeDataPort(config())
      const {result} = renderHook(() => useAutoTagStatus(params), {wrapper: wrapper(port)})
      await waitFor(() => expect(result.current.status?.readiness.canRun).toBe(true))
      const reads = port.settingsReads

      act(() => {
        window.dispatchEvent(new Event('focus'))
      })
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(port.settingsReads).toBe(reads)
    })

    it('keeps what it shows while it reads again', async () => {
      const fixtures = leftOut()
      const port = createFakeDataPort(fixtures)
      const {result} = renderHook(() => useAutoTagStatus(params), {wrapper: wrapper(port)})
      await waitFor(() => expect(result.current.status?.readiness.canRun).toBe(false))

      // A settings read that hasn't answered yet.
      fixtures.embeddingsSettings = undefined
      act(() => result.current.refresh())
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(result.current.loading).toBe(false)
      expect(result.current.status?.readiness.problems).toEqual(['types-not-projected'])
    })
  })
})

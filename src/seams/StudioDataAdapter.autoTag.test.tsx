import {renderHook, waitFor} from '@testing-library/react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

/**
 * Auto Tag's readiness reads, against a stand-in client. Kept apart from
 * `StudioDataAdapter.test.tsx`, whose client is an empty object: these members
 * make one-shot requests rather than open listeners.
 */
const mocks = vi.hoisted(() => {
  const client = {
    config: () => ({dataset: 'autotag'}),
    request: vi.fn(),
    fetch: vi.fn(),
  }
  return {client}
})

vi.mock('sanity-plugin-utils', () => ({useListeningQuery: vi.fn()}))
vi.mock('sanity', () => ({useClient: () => mocks.client, useDocumentStore: () => ({})}))

import {studioDataAdapter} from './StudioDataAdapter'

const PROJECTION = '{ _type == "skosConcept" => { prefLabel }, _type == "article" => { title } }'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('StudioDataAdapter — embeddings settings', () => {
  it("reads the dataset's settings from the project API", async () => {
    mocks.client.request.mockResolvedValue({enabled: true, projection: PROJECTION, status: 'ready'})
    const {result} = renderHook(() => studioDataAdapter.useEmbeddingsSettings())

    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(mocks.client.request).toHaveBeenCalledWith({
      uri: '/datasets/autotag/settings/embeddings',
    })
    expect(result.current.settings).toEqual({
      enabled: true,
      projection: PROJECTION,
      status: 'ready',
    })
  })

  // A role that may not read the project's settings gets a refusal. The panel
  // warns and lets a run go on (D17), so the member answers, never throws.
  it('answers unknown when the settings are refused', async () => {
    mocks.client.request.mockRejectedValue(Object.assign(new Error('Forbidden'), {statusCode: 403}))
    const {result} = renderHook(() => studioDataAdapter.useEmbeddingsSettings())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.settings).toBeNull()
  })
})

describe('StudioDataAdapter — type coverage', () => {
  it('tests every type in one query under raw, and classifies the answer', async () => {
    mocks.client.fetch.mockResolvedValue({t0: {title: 'A title'}, t1: {}})
    const params = {types: ['article', 'skosConceptScheme'], projection: PROJECTION}
    const {result} = renderHook(() => studioDataAdapter.useTypeCoverage(params))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
    const [query, queryParams, options] = mocks.client.fetch.mock.calls[0]
    expect(query).toContain(PROJECTION)
    expect(queryParams).toEqual({t0: 'article', t1: 'skosConceptScheme'})
    expect(options).toEqual({perspective: 'raw'})
    expect(result.current.coverage).toEqual(
      new Map([
        ['article', 'projected'],
        ['skosConceptScheme', 'unprojected'],
      ]),
    )
  })

  it('asks nothing with no projection, since every document is embedded whole', () => {
    const {result} = renderHook(() =>
      studioDataAdapter.useTypeCoverage({types: ['article'], projection: null}),
    )
    expect(mocks.client.fetch).not.toHaveBeenCalled()
    expect(result.current).toEqual({coverage: new Map(), loading: false})
  })

  it('answers unknown for every type when the query fails', async () => {
    mocks.client.fetch.mockRejectedValue(new Error('Bad projection'))
    const {result} = renderHook(() =>
      studioDataAdapter.useTypeCoverage({types: ['article'], projection: PROJECTION}),
    )

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.coverage).toEqual(new Map([['article', 'unknown']]))
  })
})

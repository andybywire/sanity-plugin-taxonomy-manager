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
    mutate: vi.fn(),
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

describe('StudioDataAdapter — searches', () => {
  it('sends a forward search as the core builds it, and splits off the self-match', async () => {
    mocks.client.fetch.mockResolvedValue([
      {_id: 'c1', _score: 9.4},
      {_id: 'd1', _score: 6.5},
    ])
    const {result} = renderHook(() => studioDataAdapter.useForwardSearch())
    const scores = await result.current({
      concept: 'c1',
      text: 'Kinship',
      scope: {types: ['article']},
      perspective: 'published',
    })

    const [query, params, options] = mocks.client.fetch.mock.calls[0]
    expect(query).toContain('score(text::semanticSimilarity($searchQuery))')
    expect(params).toEqual({self: 'c1', searchQuery: 'Kinship', types: ['article']})
    expect(options).toEqual({perspective: ['published']})
    expect(scores).toEqual({self: 9.4, scores: new Map([['d1', 6.5]])})
  })

  it("sends a chunk search filtered to the scheme's concepts", async () => {
    mocks.client.fetch.mockResolvedValue([{concept: 'c1', score: 7.1}])
    const {result} = renderHook(() => studioDataAdapter.useChunkSearch())
    const scores = await result.current({
      text: 'A chunk.',
      concepts: ['c1'],
      perspective: undefined,
    })

    expect(mocks.client.fetch.mock.calls[0][1]).toEqual({searchQuery: 'A chunk.', concepts: ['c1']})
    expect(scores).toEqual([{concept: 'c1', score: 7.1}])
  })
})

describe('StudioDataAdapter — records', () => {
  it('reads records by their owners, under raw, and answers empty for none', async () => {
    mocks.client.fetch.mockResolvedValue({concepts: [], schemes: []})
    const {result} = renderHook(() => studioDataAdapter.useReadRecords())
    expect(await result.current({concepts: ['c1'], schemes: ['s1']})).toEqual({
      concepts: [],
      schemes: [],
    })
    const [, params, options] = mocks.client.fetch.mock.calls[0]
    expect(params).toEqual({conceptIds: ['autoTag.c1'], schemeIds: ['autoTag.s1']})
    expect(options).toEqual({perspective: 'raw'})
  })

  it('applies planned mutations in one call, and sends nothing for none', async () => {
    mocks.client.mutate.mockResolvedValue({})
    const {result} = renderHook(() => studioDataAdapter.useWriteRecords())
    const mutations = [{patch: {id: 'autoTag.c1', unset: ['marks[_key=="k"]']}}]
    await result.current(mutations)
    await result.current([])

    expect(mocks.client.mutate).toHaveBeenCalledTimes(1)
    expect(mocks.client.mutate).toHaveBeenCalledWith(mutations)
  })
})

describe("StudioDataAdapter — a run's inputs", () => {
  it("reads a scheme's concepts in its order, under the run's perspective", async () => {
    mocks.client.fetch.mockResolvedValue({
      top: ['t1'],
      ids: ['t1', 'c1'],
      concepts: [
        {_id: 'c1', prefLabel: 'C1', broader: ['t1']},
        {_id: 't1', prefLabel: 'T1', broader: []},
      ],
    })
    const {result} = renderHook(() => studioDataAdapter.useReadSchemeConcepts())
    const concepts = await result.current({scheme: 's1', perspective: undefined})

    const [, params, options] = mocks.client.fetch.mock.calls[0]
    expect(params).toEqual({scheme: 's1'})
    expect(options).toEqual({perspective: 'drafts'})
    expect(concepts.map((c) => [c.id, c.top, c.hasNarrower])).toEqual([
      ['t1', true, true],
      ['c1', false, false],
    ])
  })

  it("reads the run's documents in one query, and asks nothing with no fields", async () => {
    mocks.client.fetch.mockResolvedValue([
      {
        _id: 'a1',
        _type: 'article',
        fields: {themes: [{_ref: 'c1'}]},
        content: {},
        embedded: {title: 'A'},
      },
    ])
    const {result} = renderHook(() => studioDataAdapter.useReadRunDocuments())
    const specs = [{documentType: 'article', field: 'themes', limit: 6, contentFields: ['body']}]
    const documents = await result.current({specs, projection: null, perspective: undefined})

    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
    expect(documents.map((d) => [d.id, d.fields[0].existing])).toEqual([['a1', ['c1']]])
    expect(await result.current({specs: [], projection: null, perspective: undefined})).toEqual([])
    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
  })
})

import {act, renderHook} from '@testing-library/react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import type {ConceptTreeParams} from '../core/ports'

// The adapter's watch members are thin wrappers over `useListeningQuery`.
// Stubbed here so the arguments it is given can be asserted without a Studio.
const mocks = vi.hoisted(() => ({
  useListeningQuery: vi.fn(),
  documentStore: {listenQuery: vi.fn()},
}))

vi.mock('sanity-plugin-utils', () => ({useListeningQuery: mocks.useListeningQuery}))
vi.mock('sanity', () => ({
  useClient: () => ({}),
  useDocumentStore: () => mocks.documentStore,
}))

import {studioDataAdapter} from './StudioDataAdapter'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useListeningQuery.mockReturnValue({data: null, loading: false, error: null})
})

/** Every query object handed to `useListeningQuery`, in call order. */
function queryArgs() {
  return mocks.useListeningQuery.mock.calls.map((call) => call[0])
}

describe('StudioDataAdapter — listener stability', () => {
  // `useListeningQuery` keys its subscription effect on the identity of the
  // query object. A new object per render tore the listener down and rebuilt it
  // every time, which drops whatever refetch that subscription had pending — so
  // a mutation's own re-render could race the refetch it had just triggered and
  // leave the tree stale until the view was reloaded.

  it('hands the trunk watch the same query object on every render', () => {
    const params: ConceptTreeParams = {
      mode: 'trunk',
      documentId: 'scheme-1',
      perspective: undefined,
    }
    const {rerender} = renderHook(() => studioDataAdapter.useWatchTree(params))
    rerender()
    rerender()

    const queries = queryArgs()
    expect(queries.length).toBeGreaterThanOrEqual(3)
    queries.forEach((query) => expect(query).toBe(queries[0]))
  })

  it('hands the input watch the same query object on every render', () => {
    const params: ConceptTreeParams = {
      mode: 'input',
      documentId: 'scheme-1',
      branchId: null,
      perspective: undefined,
    }
    const {rerender} = renderHook(() => studioDataAdapter.useWatchTree(params))
    rerender()

    const queries = queryArgs()
    expect(queries.length).toBeGreaterThanOrEqual(2)
    queries.forEach((query) => expect(query).toBe(queries[0]))
  })

  it('gives the trunk and input watches different queries', () => {
    renderHook(() =>
      studioDataAdapter.useWatchTree({
        mode: 'trunk',
        documentId: 's',
        perspective: undefined,
      }),
    )
    renderHook(() =>
      studioDataAdapter.useWatchTree({
        mode: 'input',
        documentId: 's',
        branchId: null,
        perspective: undefined,
      }),
    )

    const [trunk, input] = queryArgs()
    expect(trunk).not.toBe(input)
    expect(trunk.listen).toContain('skosConceptScheme')
    expect(input.listen).toContain('$id')
  })
})

type Listener = {
  next: (rows: unknown[]) => void
  error: (error: Error) => void
  unsubscribe: ReturnType<typeof vi.fn>
}

function watchChunks() {
  const listeners: Listener[] = []
  mocks.documentStore.listenQuery.mockImplementation(() => ({
    subscribe: ({next, error}: Omit<Listener, 'unsubscribe'>) => {
      const listener = {next, error, unsubscribe: vi.fn()}
      listeners.push(listener)
      return listener
    },
  }))
  return listeners
}

const largeScheme = Array.from(
  {length: 400},
  (_, i) => `12345678-4321-4321-abcd-${String(i).padStart(12, '0')}`,
)

describe('StudioDataAdapter — large concept schemes', () => {
  it('chunks the usage listener and waits for every chunk in the selected perspective', () => {
    const listeners = watchChunks()
    const {result, rerender, unmount} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: [...largeScheme], perspective: 'rMyRelease'}),
    )

    const calls = mocks.documentStore.listenQuery.mock.calls
    expect(calls.length).toBeGreaterThan(1)
    expect(calls.flatMap(([, params]) => params.ids)).toEqual(largeScheme)
    for (const [query, params, options] of calls) {
      expect(options.perspective).toEqual(['rMyRelease'])
      const search = new URLSearchParams({query: query.listen, $ids: JSON.stringify(params.ids)})
      expect(search.toString().length).toBeLessThan(14_800)
    }

    expect(result.current).toEqual({data: null, loading: true, error: null})
    act(() => listeners[0].next([{id: largeScheme[0], uses: 19}]))
    expect(result.current.data).toBeNull()
    act(() => {
      for (const listener of listeners.slice(1)) listener.next([{id: largeScheme.at(-1), uses: 0}])
    })
    expect(result.current.data).toEqual(
      new Map([
        [largeScheme[0], 19],
        [largeScheme.at(-1), 0],
      ]),
    )
    const data = result.current.data
    const subscriptions = calls.length
    rerender()
    expect(result.current.data).toBe(data)
    expect(calls).toHaveLength(subscriptions)
    act(() => listeners[0].next([{id: largeScheme[0], uses: 19}]))
    expect(result.current.data).toBe(data)
    act(() => listeners[0].next([{id: largeScheme[0], uses: 20}]))
    expect(result.current.data).toEqual(
      new Map([
        [largeScheme[0], 20],
        [largeScheme.at(-1), 0],
      ]),
    )
    unmount()
    listeners.forEach(({unsubscribe}) => expect(unsubscribe).toHaveBeenCalledOnce())
  })

  it('merges version rows from all chunks under raw perspective', () => {
    const listeners = watchChunks()
    const {result} = renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: largeScheme}))

    const calls = mocks.documentStore.listenQuery.mock.calls
    expect(calls.length).toBeGreaterThan(1)
    expect(calls.flatMap(([, params]) => params.ids)).toEqual(largeScheme)
    expect(calls.every(([, , options]) => options.perspective === 'raw')).toBe(true)
    act(() => {
      listeners.forEach((listener, i) => {
        const [id] = calls[i][1].ids
        listener.next([
          {_id: id, _createdAt: '2023-01-01', _updatedAt: '2025-01-01'},
          {_id: `versions.rAsap.${id}`, _createdAt: '2023-01-01', _updatedAt: '2026-01-01'},
        ])
      })
    })
    expect(result.current.data?.size).toBe(listeners.length)
    expect(result.current.data?.get(largeScheme[0])?.releases?.[0]?.release).toBe('rAsap')
  })

  it('does not open an empty listener and replaces data when ids change', () => {
    const listeners = watchChunks()
    const {result, rerender} = renderHook(
      ({ids}) => studioDataAdapter.useWatchConceptUsage({ids, perspective: undefined}),
      {initialProps: {ids: [] as string[]}},
    )
    expect(mocks.documentStore.listenQuery).not.toHaveBeenCalled()
    expect(result.current.loading).toBe(false)
    rerender({ids: ['a']})
    expect(mocks.documentStore.listenQuery.mock.calls[0][2].perspective).toBe('drafts')
    act(() => listeners[0].next([{id: 'a', uses: 1}]))
    expect(result.current.data?.get('a')).toBe(1)
    rerender({ids: ['b']})
    expect(listeners[0].unsubscribe).toHaveBeenCalledOnce()
    expect(result.current.data).toBeNull()
    act(() => listeners[0].next([{id: 'a', uses: 42}]))
    expect(result.current.data).toBeNull()
    const error = new Error('test listener failed')
    act(() => listeners[1].error(error))
    expect(result.current).toEqual({data: null, loading: false, error})
  })
})

describe('StudioDataAdapter — releases', () => {
  it('hands the releases watch the same query object on every render', () => {
    const {rerender} = renderHook(() => studioDataAdapter.useWatchReleases())
    rerender()

    const queries = queryArgs()
    expect(queries.length).toBeGreaterThanOrEqual(2)
    queries.forEach((query) => expect(query).toBe(queries[0]))
  })

  it('reads the release documents under raw', () => {
    renderHook(() => studioDataAdapter.useWatchReleases())
    expect(mocks.useListeningQuery.mock.calls[0][1].options.perspective).toBe('raw')
  })

  it('answers with each active release by name', () => {
    mocks.useListeningQuery.mockReturnValue({
      data: [
        {
          _id: '_.releases.rAsap',
          _createdAt: '2026-12-04T18:51:30Z',
          publishAt: null,
          title: 'Anthropology refresh',
          releaseType: 'asap',
          intendedPublishAt: null,
        },
      ],
      loading: false,
      error: null,
    })
    const {result} = renderHook(() => studioDataAdapter.useWatchReleases())

    expect(result.current.data?.get('rAsap')).toMatchObject({
      title: 'Anthropology refresh',
      releaseType: 'asap',
    })
  })

  it('reports null until the query lands', () => {
    const {result} = renderHook(() => studioDataAdapter.useWatchReleases())
    expect(result.current.data).toBeNull()
  })
})

describe('StudioDataAdapter — the tree cache', () => {
  // Distinct scheme ids per test: the cache is module-level by design, so
  // sharing one would let these leak into each other.
  const TREE = {topConcepts: [{id: 'a', prefLabel: 'Anthropology'}], concepts: []}

  function mountTrunk(documentId: string, perspective?: string) {
    return renderHook(() =>
      studioDataAdapter.useWatchTree({mode: 'trunk', documentId, perspective}),
    )
  }

  /** The `initialValue` handed to the most recent `useListeningQuery` call. */
  function lastInitialValue() {
    const calls = mocks.useListeningQuery.mock.calls
    return calls[calls.length - 1][1].initialValue
  }

  it('hands a remount the tree it last saw, instead of starting from nothing', () => {
    mocks.useListeningQuery.mockReturnValue({data: TREE, loading: false, error: null})
    mountTrunk('scheme-cache-1').unmount()

    mocks.useListeningQuery.mockReturnValue({data: null, loading: true, error: null})
    mountTrunk('scheme-cache-1')

    expect(lastInitialValue()).toEqual(TREE)
  })

  it('starts a scheme it has not seen from nothing', () => {
    mocks.useListeningQuery.mockReturnValue({data: TREE, loading: false, error: null})
    mountTrunk('scheme-cache-2').unmount()

    mountTrunk('scheme-cache-3')

    expect(lastInitialValue()).toBeNull()
  })

  // A release and the drafts view are different trees. Handing one the other's
  // would show an editor content that does not exist in the perspective they
  // selected — the class of bug ADR 0005 was written about.
  it('never hands one perspective another perspective’s tree', () => {
    mocks.useListeningQuery.mockReturnValue({data: TREE, loading: false, error: null})
    mountTrunk('scheme-cache-4', undefined).unmount()

    mountTrunk('scheme-cache-4', 'rMyRelease')

    expect(lastInitialValue()).toBeNull()
  })
})

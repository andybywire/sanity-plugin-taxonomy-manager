import {renderHook} from '@testing-library/react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import type {ConceptTreeParams} from '../core/ports'

// The adapter's watch members are thin wrappers over `useListeningQuery`.
// Stubbed here so the arguments it is given can be asserted without a Studio.
const mocks = vi.hoisted(() => ({useListeningQuery: vi.fn()}))

vi.mock('sanity-plugin-utils', () => ({useListeningQuery: mocks.useListeningQuery}))
vi.mock('sanity', () => ({useClient: () => ({})}))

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

  it('hands the published-concepts watch the same query object on every render', () => {
    const {rerender} = renderHook(() =>
      studioDataAdapter.useWatchPublishedConcepts({ids: ['a', 'b']}),
    )
    rerender()

    const queries = queryArgs()
    expect(queries.length).toBeGreaterThanOrEqual(2)
    queries.forEach((query) => expect(query).toBe(queries[0]))
  })

  it('answers with when each published concept was last published, by id', () => {
    mocks.useListeningQuery.mockReturnValue({
      data: [{id: 'a', _updatedAt: '2025-11-17T10:00:00Z'}],
      loading: false,
      error: null,
    })
    const {result} = renderHook(() =>
      studioDataAdapter.useWatchPublishedConcepts({ids: ['a', 'b']}),
    )

    expect(result.current.data).toEqual(new Map([['a', '2025-11-17T10:00:00Z']]))
    expect(result.current.data?.has('b')).toBe(false)
  })
})

describe('StudioDataAdapter — concept usage', () => {
  it('hands the usage watch the same query object on every render', () => {
    const {rerender} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a', 'b'], perspective: undefined}),
    )
    rerender()

    const queries = queryArgs()
    expect(queries.length).toBeGreaterThanOrEqual(2)
    queries.forEach((query) => expect(query).toBe(queries[0]))
  })

  // The count beside a tree row has to be counting the world that row came
  // from, so the perspective is the tree's, mapped exactly as the tree maps it.
  it('follows the perspective it is given, as the tree does', () => {
    renderHook(() => studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: undefined}))
    expect(mocks.useListeningQuery.mock.calls[0][1].options.perspective).toBe('drafts')

    vi.clearAllMocks()
    mocks.useListeningQuery.mockReturnValue({data: null, loading: false, error: null})
    renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: 'rMyRelease'}),
    )
    expect(mocks.useListeningQuery.mock.calls[0][1].options.perspective).toEqual(['rMyRelease'])
  })

  it('passes the ids through as a query parameter', () => {
    renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a', 'b'], perspective: undefined}),
    )
    expect(mocks.useListeningQuery.mock.calls[0][1].params).toEqual({ids: ['a', 'b']})
  })

  it('turns the projected rows into a map of id to count', () => {
    mocks.useListeningQuery.mockReturnValue({
      data: [
        {id: 'a', uses: 19},
        {id: 'b', uses: 0},
      ],
      loading: false,
      error: null,
    })
    const {result} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a', 'b'], perspective: undefined}),
    )
    expect(result.current.data?.get('a')).toBe(19)
    expect(result.current.data?.get('b')).toBe(0)
  })

  // A row reads this on every pass, so a fresh Map per render would make every
  // consumer of it re-render for nothing.
  it('builds a new map per result, not per render', () => {
    mocks.useListeningQuery.mockReturnValue({
      data: [{id: 'a', uses: 1}],
      loading: false,
      error: null,
    })
    const {result, rerender} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: undefined}),
    )
    const first = result.current.data
    rerender()
    expect(result.current.data).toBe(first)
  })

  it('reports null until the query lands, rather than an empty map', () => {
    const {result} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: undefined}),
    )
    expect(result.current.data).toBeNull()
  })
})

describe('StudioDataAdapter — concept versions', () => {
  it('hands the versions watch the same query object on every render', () => {
    const {rerender} = renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))
    rerender()

    const queries = queryArgs()
    expect(queries.length).toBeGreaterThanOrEqual(2)
    queries.forEach((query) => expect(query).toBe(queries[0]))
  })

  // Every version is the question, so no perspective may collapse them: the
  // drafts view would hide the published document behind its draft, and a
  // release would hide the draft altogether.
  it('reads under raw, whatever the tree is rendering', () => {
    renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))
    expect(mocks.useListeningQuery.mock.calls[0][1].options.perspective).toBe('raw')
  })

  it('passes the ids through as its only query parameter', () => {
    renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a', 'b']}))
    expect(mocks.useListeningQuery.mock.calls[0][1].params).toEqual({ids: ['a', 'b']})
  })

  it('gathers the rows into each concept’s versions, by published id', () => {
    mocks.useListeningQuery.mockReturnValue({
      data: [
        {_id: 'a', _createdAt: '2023-01-01T00:00:00Z', _updatedAt: '2025-01-01T00:00:00Z'},
        {_id: 'versions.rAsap.a', _createdAt: '2023-01-01T00:00:00Z', _updatedAt: '2026-01-01'},
      ],
      loading: false,
      error: null,
    })
    const {result} = renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))

    expect(result.current.data?.get('a')).toEqual({
      published: {createdAt: '2023-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z'},
      releases: [{release: 'rAsap', createdAt: '2023-01-01T00:00:00Z', updatedAt: '2026-01-01'}],
    })
  })

  it('builds a new map per result, not per render', () => {
    mocks.useListeningQuery.mockReturnValue({
      data: [{_id: 'a', _createdAt: 'x', _updatedAt: 'x'}],
      loading: false,
      error: null,
    })
    const {result, rerender} = renderHook(() =>
      studioDataAdapter.useWatchConceptVersions({ids: ['a']}),
    )
    const first = result.current.data
    rerender()
    expect(result.current.data).toBe(first)
  })

  it('reports null until the query lands', () => {
    const {result} = renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))
    expect(result.current.data).toBeNull()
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

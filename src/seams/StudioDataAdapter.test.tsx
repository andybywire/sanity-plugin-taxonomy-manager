import {act, renderHook} from '@testing-library/react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {LISTENER_IDS_BUDGET} from '../core/listenerChunks'
import type {ConceptTreeParams} from '../core/ports'

/**
 * One listener the adapter opened through `documentStore.listenQuery`, and the
 * observer it subscribed with, so a test can answer it or fail it.
 */
type FakeListen = {
  query: {fetch: string; listen: string}
  params: {ids: string[]}
  options: {perspective?: unknown}
  observer?: {next: (rows: unknown[]) => void; error: (error: unknown) => void}
  closed: boolean
}
const listens: FakeListen[] = []

// The tree and release watches are thin wrappers over `useListeningQuery`; the
// id-scoped watches open Studio's `listenQuery` themselves, one per chunk of
// ids. Both are stubbed so the arguments can be asserted without a Studio. The
// client carries only what the concept-plan request reads.
const mocks = vi.hoisted(() => ({
  useListeningQuery: vi.fn(),
  documentStore: {listenQuery: vi.fn()},
  client: {config: () => ({dataset: 'taxonomy'}), request: vi.fn()},
}))

vi.mock('sanity-plugin-utils', () => ({useListeningQuery: mocks.useListeningQuery}))
vi.mock('sanity', () => ({
  useClient: () => mocks.client,
  useDocumentStore: () => mocks.documentStore,
}))

import {studioDataAdapter} from './StudioDataAdapter'

beforeEach(() => {
  vi.clearAllMocks()
  listens.length = 0
  mocks.useListeningQuery.mockReturnValue({data: null, loading: false, error: null})
  mocks.documentStore.listenQuery.mockImplementation(
    (query: FakeListen['query'], params: FakeListen['params'], options: FakeListen['options']) => {
      const listen: FakeListen = {query, params, options, closed: false}
      listens.push(listen)
      return {
        subscribe: (observer: FakeListen['observer']) => {
          listen.observer = observer
          return {unsubscribe: () => (listen.closed = true)}
        },
      }
    },
  )
})

/** Deliver one fetch result from the listener opened `index`th. */
function answer(index: number, rows: unknown[]) {
  act(() => listens[index].observer?.next(rows))
}

/** Fail the listener opened `index`th, as Studio's `listenQuery` does. */
function fail(index: number, error: unknown) {
  act(() => listens[index].observer?.error(error))
}

/** A Studio-created concept id: a 36-character UUID. */
const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const uuids = (count: number): string[] => Array.from({length: count}, (_, i) => uuid(i))

/** What an id list costs in a listener URL, as `@sanity/client` encodes it. */
function encodedIdsParam(ids: readonly string[]): number {
  return new URLSearchParams({v: JSON.stringify(ids)}).toString().length - 2
}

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

describe('StudioDataAdapter — concept usage', () => {
  it('listens with the usage query, the same object every time', () => {
    renderHook(() => studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: undefined}))
    renderHook(() => studioDataAdapter.useWatchConceptUsage({ids: ['b'], perspective: undefined}))

    expect(listens).toHaveLength(2)
    expect(listens[0].query).toBe(listens[1].query)
    expect(listens[0].query.listen).toContain('references($ids)')
  })

  // The count beside a tree row has to be counting the world that row came
  // from, so the perspective is the tree's, mapped exactly as the tree maps it.
  it('follows the perspective it is given, as the tree does', () => {
    renderHook(() => studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: undefined}))
    renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: 'rMyRelease'}),
    )
    expect(listens[0].options.perspective).toBe('drafts')
    expect(listens[1].options.perspective).toEqual(['rMyRelease'])
  })

  it('passes the ids through as a query parameter', () => {
    renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a', 'b'], perspective: undefined}),
    )
    expect(listens[0].params).toEqual({ids: ['a', 'b']})
  })

  it('turns the projected rows into a map of id to count', () => {
    const {result} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a', 'b'], perspective: undefined}),
    )
    answer(0, [
      {id: 'a', uses: 19},
      {id: 'b', uses: 0},
    ])
    expect(result.current.data?.get('a')).toBe(19)
    expect(result.current.data?.get('b')).toBe(0)
  })

  // A row reads this on every pass, so a fresh Map per render would make every
  // consumer of it re-render for nothing.
  it('builds a new map per result, not per render', () => {
    const {result, rerender} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: undefined}),
    )
    answer(0, [{id: 'a', uses: 1}])
    const first = result.current.data
    rerender()
    expect(result.current.data).toBe(first)
  })

  it('reports null until the query lands, rather than an empty map', () => {
    const {result} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: ['a'], perspective: undefined}),
    )
    expect(result.current.data).toBeNull()
    expect(result.current.loading).toBe(true)
  })
})

describe('StudioDataAdapter — concept versions', () => {
  it('listens with the versions query, the same object every time', () => {
    renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))
    renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['b']}))

    expect(listens).toHaveLength(2)
    expect(listens[0].query).toBe(listens[1].query)
    expect(listens[0].query.listen).toContain('path("versions.**")')
  })

  // Every version is the question, so no perspective may collapse them: the
  // drafts view would hide the published document behind its draft, and a
  // release would hide the draft altogether.
  it('reads under raw, whatever the tree is rendering', () => {
    renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))
    expect(listens[0].options.perspective).toBe('raw')
  })

  it('passes the ids through as its only query parameter', () => {
    renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a', 'b']}))
    expect(listens[0].params).toEqual({ids: ['a', 'b']})
  })

  it('gathers the rows into each concept’s versions, by published id', () => {
    const {result} = renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))
    answer(0, [
      {_id: 'a', _createdAt: '2023-01-01T00:00:00Z', _updatedAt: '2025-01-01T00:00:00Z'},
      {_id: 'versions.rAsap.a', _createdAt: '2023-01-01T00:00:00Z', _updatedAt: '2026-01-01'},
    ])

    expect(result.current.data?.get('a')).toEqual({
      published: {createdAt: '2023-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z'},
      releases: [{release: 'rAsap', createdAt: '2023-01-01T00:00:00Z', updatedAt: '2026-01-01'}],
    })
  })

  it('builds a new map per result, not per render', () => {
    const {result, rerender} = renderHook(() =>
      studioDataAdapter.useWatchConceptVersions({ids: ['a']}),
    )
    answer(0, [{_id: 'a', _createdAt: 'x', _updatedAt: 'x'}])
    const first = result.current.data
    rerender()
    expect(result.current.data).toBe(first)
  })

  it('reports null until the query lands', () => {
    const {result} = renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: ['a']}))
    expect(result.current.data).toBeNull()
  })
})

describe('StudioDataAdapter — schemes too large for one listener', () => {
  // A listener's params travel in its URL, and `@sanity/client` refuses one
  // over 14,800 characters. Observed: 323 Studio-created concept ids on screen
  // were enough. Each id-scoped watch splits its ids across as many listeners
  // as it takes (#176).
  const usageOf400 = () =>
    renderHook(({ids}) => studioDataAdapter.useWatchConceptUsage({ids, perspective: undefined}), {
      initialProps: {ids: uuids(400)},
    })

  it('splits 400 concepts across listeners that each fit under the cap', () => {
    usageOf400()

    expect(listens).toHaveLength(2)
    listens.forEach((listen) =>
      expect(encodedIdsParam(listen.params.ids)).toBeLessThanOrEqual(LISTENER_IDS_BUDGET),
    )
    expect(listens.flatMap((listen) => listen.params.ids)).toEqual(uuids(400))
  })

  it('sends both watches through the same split', () => {
    renderHook(() => studioDataAdapter.useWatchConceptVersions({ids: uuids(400)}))
    expect(listens).toHaveLength(2)
  })

  it('answers nothing until every listener has answered', () => {
    // A concept in the silent listener would otherwise read as unused.
    const {result} = usageOf400()
    answer(0, [{id: uuid(0), uses: 3}])
    expect(result.current.data).toBeNull()

    answer(1, [{id: uuid(399), uses: 5}])
    expect(result.current.data?.get(uuid(0))).toBe(3)
    expect(result.current.data?.get(uuid(399))).toBe(5)
    expect(result.current.loading).toBe(false)
  })

  it('takes each listener’s later updates as they come', () => {
    const {result} = usageOf400()
    answer(0, [{id: uuid(0), uses: 3}])
    answer(1, [{id: uuid(399), uses: 5}])
    answer(1, [{id: uuid(399), uses: 6}])

    expect(result.current.data?.get(uuid(0))).toBe(3)
    expect(result.current.data?.get(uuid(399))).toBe(6)
  })

  it('keeps the same map when a refetch brings back the same rows', () => {
    const {result} = usageOf400()
    answer(0, [{id: uuid(0), uses: 3}])
    answer(1, [])
    const first = result.current.data
    answer(0, [{id: uuid(0), uses: 3}])
    expect(result.current.data).toBe(first)
  })

  it('reports a listener’s error rather than throwing it', () => {
    // `useListeningQuery`'s error handler threw a TypeError of its own, which
    // Studio raised as an "Uncaught error" toast; and it never resubscribed.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const {result} = usageOf400()
    answer(0, [{id: uuid(0), uses: 3}])
    answer(1, [])
    const before = result.current.data

    const failure = new Error('Query too large for listener')
    fail(1, failure)

    expect(result.current.error).toBe(failure)
    expect(result.current.loading).toBe(false)
    expect(result.current.data).toBe(before)
    expect(consoleError).toHaveBeenCalledWith(failure)
    consoleError.mockRestore()
  })

  it('keeps showing the last answer while new ids are answered, then replaces it', () => {
    const {result, rerender} = usageOf400()
    answer(0, [{id: uuid(0), uses: 3}])
    answer(1, [])
    const before = result.current.data

    rerender({ids: uuids(401)})
    expect(result.current.loading).toBe(true)
    expect(result.current.data).toBe(before)

    answer(2, [{id: uuid(0), uses: 4}])
    answer(3, [])
    expect(result.current.loading).toBe(false)
    expect(result.current.data?.get(uuid(0))).toBe(4)
  })

  it('closes the old listeners when the ids change, and all of them on unmount', () => {
    const {rerender, unmount} = usageOf400()
    rerender({ids: uuids(401)})
    expect(listens.slice(0, 2).every((listen) => listen.closed)).toBe(true)
    expect(listens.slice(2).some((listen) => listen.closed)).toBe(false)

    unmount()
    expect(listens.every((listen) => listen.closed)).toBe(true)
  })

  it('recovers from an error when the ids change', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const {result, rerender} = usageOf400()
    fail(0, new Error('Query too large for listener'))
    expect(result.current.error).not.toBeNull()

    rerender({ids: uuids(401)})
    expect(result.current.error).toBeNull()
    answer(2, [{id: uuid(0), uses: 1}])
    answer(3, [])
    expect(result.current.data?.get(uuid(0))).toBe(1)
    consoleError.mockRestore()
  })

  it('does not resubscribe when the same ids arrive in a new array', () => {
    const {rerender} = usageOf400()
    rerender({ids: uuids(400)})
    rerender({ids: [...uuids(400)]})
    expect(listens).toHaveLength(2)
  })

  it('opens no listener for no ids, and answers with an empty map', () => {
    const {result} = renderHook(() =>
      studioDataAdapter.useWatchConceptUsage({ids: [], perspective: undefined}),
    )
    expect(listens).toHaveLength(0)
    expect(result.current.data?.size).toBe(0)
    expect(result.current.loading).toBe(false)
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

// #299, D89: Tagged drafts follows edits made in the next pane as they happen.
describe('useWatchDraftRevisions', () => {
  it('listens to each document’s draft, under raw', () => {
    renderHook(() => studioDataAdapter.useWatchDraftRevisions(['a', 'b']))
    expect(listens[0].params).toEqual({ids: ['drafts.a', 'drafts.b']})
    expect(listens[0].options).toEqual({perspective: 'raw'})
    expect(listens[0].query).toEqual({fetch: '*[_id in $ids]{_id, _rev}', listen: '*[_id in $ids]'})
  })

  it('answers each draft’s revision by published id, and again as the drafts change', () => {
    const {result} = renderHook(() => studioDataAdapter.useWatchDraftRevisions(['a', 'b']))
    expect(result.current.data).toBeNull()
    answer(0, [
      {_id: 'drafts.a', _rev: 'r1'},
      {_id: 'drafts.b', _rev: 'r2'},
    ])
    expect(result.current.data).toEqual(
      new Map([
        ['a', 'r1'],
        ['b', 'r2'],
      ]),
    )
    // b published or discarded: its draft is gone.
    answer(0, [{_id: 'drafts.a', _rev: 'r3'}])
    expect(result.current.data).toEqual(new Map([['a', 'r3']]))
  })

  it('opens no listener with no documents', () => {
    renderHook(() => studioDataAdapter.useWatchDraftRevisions([]))
    expect(listens).toHaveLength(0)
  })
})

describe('StudioDataAdapter — concept plans', () => {
  // #293: `@sanity/client` 8 renamed the request option `uri` to `url` and warns
  // on every request that still sets `uri`. Every Studio in the peer range reads
  // `url`: the 6.9.2 floor's client 7 does too.
  it('posts the plan’s actions to the dataset’s Actions API under `url`', async () => {
    const {result} = renderHook(() => studioDataAdapter.useApplyConceptPlan())

    await result.current({
      kind: 'remove',
      scheme: {publishedId: 'scheme-1', targetId: 'drafts.scheme-1'},
      unsetPaths: ['topConcepts[_ref=="concept-1"]'],
    })

    expect(mocks.client.request).toHaveBeenCalledTimes(1)
    const [request] = mocks.client.request.mock.calls[0]
    expect(request).toEqual({
      url: '/data/actions/taxonomy',
      method: 'POST',
      body: {
        actions: [
          {
            actionType: 'sanity.action.document.edit',
            publishedId: 'scheme-1',
            draftId: 'drafts.scheme-1',
            patch: {unset: ['topConcepts[_ref=="concept-1"]']},
          },
        ],
      },
    })
    expect(request).not.toHaveProperty('uri')
  })
})

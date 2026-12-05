import {DocumentId, isVersionId} from '@sanity/id-utils'
import {useCallback, useEffect, useMemo, useState} from 'react'
import {useClient, useDocumentStore} from 'sanity'
import {useListeningQuery} from 'sanity-plugin-utils'

import type {
  ConceptPlan,
  ConceptSearchParams,
  ConceptSearchResult,
  ConceptTreeParams,
  ConceptUsageParams,
  ConceptVersionsParams,
  TaxonomyDataPort,
  WatchResult,
} from '../core/ports'
import {type ConceptEdit, conceptPlanEdits} from '../core/mutations'
import {perspectiveOption} from '../core/perspective'
import {
  conceptSearchBuilder,
  conceptUsageBuilder,
  conceptVersionsBuilder,
  inputBuilder,
  releasesBuilder,
  trunkBuilder,
} from '../core/queries'
import {type ReleaseRow, type ReleaseSummary, releasesFromRows} from '../core/releases'
import {
  type ConceptVersionRow,
  type ConceptVersions,
  conceptVersionsFromRows,
} from '../core/versionStatus'
import {useSemanticRecommendations} from '../hooks/useSemanticRecommendations'
import type {DocumentConcepts} from '../types'

/**
 * #### Studio Data Adapter
 * The default `TaxonomyDataPort` implementation: today's behavior, lifted
 * verbatim behind the interface. Tree watching stays on Studio's
 * `documentStore.listenQuery` (via `useListeningQuery`), scheme mutations replay
 * `core/mutations` plans onto `client.transaction()` while a concept move goes
 * through the Actions API (`client.action`), and recommendations run a
 * `text::semanticSimilarity()` GROQ query (`useSemanticRecommendations`). Watch
 * and mutation behavior matches the pre-port components; recommendations were
 * migrated off the deprecated Embeddings Index API in Stage 5.
 */

// Content Releases API version — must be preserved on the mutation path.
const MUTATION_API_VERSION = '2025-02-19'

// Built once. `useListeningQuery` keys its subscription effect on the query
// object's identity, so building it in the hook body would tear the listener
// down and set it up again on every render.
const CONCEPT_SEARCH_QUERY = conceptSearchBuilder()
const CONCEPT_USAGE_QUERY = conceptUsageBuilder()
const CONCEPT_VERSIONS_QUERY = conceptVersionsBuilder()
const RELEASES_QUERY = releasesBuilder()

// The tree queries, built once for the same reason. A fresh object here meant
// the listener was torn down and rebuilt on *every render* of the tree — and a
// teardown drops whatever refetch that subscription had pending. A mutation's
// own re-render could therefore race the refetch it triggered: the replacement
// subscription fetches immediately on `welcome`, before Content Lake has made
// the mutation query-visible, and the delayed refetch that would have caught it
// died with the old subscription. The tree then stays stale until something
// else mutates or the view reloads.
const TRUNK_TREE_QUERY = {
  fetch: trunkBuilder(),
  listen: `*[_type == "skosConcept" || _type == "skosConceptScheme" ]`,
}
const INPUT_TREE_QUERY = {
  fetch: inputBuilder(),
  listen: `*[_type == "skosConcept" || _id == $id]`,
}

/**
 * The last tree each query returned, so a view that mounts on a tree it has
 * already seen starts from it instead of from nothing.
 *
 * The two structure views are separate `S.view.component()`s, so Studio
 * unmounts one and mounts the other when an editor switches tabs. Without
 * this, every switch tears the subscription down and starts over: the pane
 * drops to a spinner, loses its scrollbar, and the content jumps sideways by
 * the scrollbar's width when the tree lands and it comes back. The tree is the
 * same tree; only the component rendering it changed.
 *
 * This is the one piece of memory in the data port, and it is deliberately
 * dumb. Entries are overwritten whenever a result arrives, so the only
 * staleness possible is between a mount and the refetch that follows it
 * immediately — and the alternative on display during that window is a
 * spinner, which is not more truthful, just emptier.
 *
 * Keyed by everything that changes the answer, perspective included: a release
 * and the drafts view are different trees and must never be handed each
 * other's. Capped, because a long session can visit many schemes and a tree
 * for a large one is not small.
 */
const TREE_CACHE = new Map<string, DocumentConcepts>()
const TREE_CACHE_LIMIT = 20

function treeCacheKey(params: ConceptTreeParams): string {
  const branch = params.mode === 'input' ? (params.branchId ?? '') : ''
  return [params.mode, params.documentId, branch, params.perspective ?? 'drafts'].join('|')
}

function rememberTree(key: string, tree: DocumentConcepts): void {
  // Re-inserting moves the key to the end, so the oldest is evicted first.
  TREE_CACHE.delete(key)
  TREE_CACHE.set(key, tree)
  if (TREE_CACHE.size > TREE_CACHE_LIMIT) {
    const oldest = TREE_CACHE.keys().next().value
    if (oldest !== undefined) TREE_CACHE.delete(oldest)
  }
}

function useWatchTree(params: ConceptTreeParams): WatchResult<DocumentConcepts> {
  const isInput = params.mode === 'input'
  const cacheKey = treeCacheKey(params)
  const result = useListeningQuery<DocumentConcepts>(
    isInput ? INPUT_TREE_QUERY : TRUNK_TREE_QUERY,
    {
      params: isInput
        ? // GROQ's select($branchId != null => …) needs null, not ''. ListenQueryParams
          // rejects null, so we cast past it — preserved from the original InputHierarchy.
          ({id: params.documentId, branchId: params.branchId} as any)
        : {id: params.documentId},
      options: {perspective: perspectiveOption(params.perspective)},
      // Only the value at mount is used; `useListeningQuery` seeds its state
      // with it and ignores it afterwards. That is exactly the moment that
      // matters here.
      initialValue: TREE_CACHE.get(cacheKey) ?? null,
    },
  ) as {data: DocumentConcepts | null; loading: boolean; error: unknown}

  // In an effect, not in render: this writes outside React and must not run
  // on a render that gets thrown away.
  useEffect(() => {
    if (result.data) rememberTree(cacheKey, result.data)
  }, [cacheKey, result.data])

  return {
    data: result.data ?? null,
    loading: result.loading,
    error: result.error ? (result.error as Error) : null,
  }
}

// The Sanity client rejects listener URLs above 14,800 characters. Budget
// the encoded ids conservatively and leave room for the rest of the URL.
const LISTENER_IDS_BUDGET = 12_000

function partitionListenerIds(ids: readonly string[]): string[][] {
  const chunks: string[][] = []
  let current: string[] = []
  let size = 0
  for (const id of new Set(ids)) {
    const encodedSize = new URLSearchParams({$ids: JSON.stringify(id)}).toString().length + 3
    if (current.length && size + encodedSize > LISTENER_IDS_BUDGET) {
      chunks.push(current)
      current = []
      size = 0
    }
    current.push(id)
    size += encodedSize
  }
  if (current.length) chunks.push(current)
  return chunks
}

type ListenerQuery = {fetch: string; listen: string}
type ListenerPerspective = Parameters<
  ReturnType<typeof useDocumentStore>['listenQuery']
>[2]['perspective']

function useBatchedConceptRows<Row>(
  query: ListenerQuery,
  ids: readonly string[],
  perspective: ListenerPerspective,
): WatchResult<Row[]> {
  const documentStore = useDocumentStore()
  // Callers can hand us new arrays with the same contents on each render.
  const key = JSON.stringify({ids, perspective})
  const request = useMemo(() => {
    const {ids: requestedIds, perspective: requestedPerspective} = JSON.parse(key) as {
      ids: string[]
      perspective: ListenerPerspective
    }
    return {documentStore, query, chunks: partitionListenerIds(requestedIds), requestedPerspective}
  }, [documentStore, key, query])
  const [snapshot, setSnapshot] = useState<{
    request: typeof request
    result: WatchResult<Row[]>
  } | null>(null)

  useEffect(() => {
    if (!request.chunks.length) return
    const latest = new Map<number, {rows: Row[]; serialized: string}>()
    const subscriptions: {unsubscribe(): void}[] = []
    let active = true
    let failed = false
    const onError = (reason: unknown) => {
      if (!active || failed) return
      failed = true
      const error = reason instanceof Error ? reason : new Error(String(reason))
      setSnapshot({request, result: {data: null, loading: false, error}})
      subscriptions.forEach((subscription) => subscription.unsubscribe())
    }

    try {
      for (const [index, chunk] of request.chunks.entries()) {
        const subscription = request.documentStore
          .listenQuery(request.query, {ids: chunk}, {perspective: request.requestedPerspective})
          .subscribe({
            next: (rows: Row[]) => {
              if (!active || failed) return
              // The broader version listener can refetch without changing this chunk.
              const serialized = JSON.stringify(rows)
              if (latest.get(index)?.serialized === serialized) return
              latest.set(index, {rows, serialized})
              // Do not display a partial map as a complete answer.
              if (latest.size !== request.chunks.length) return
              const data = request.chunks.flatMap((_, i) => latest.get(i)?.rows ?? [])
              setSnapshot({request, result: {data, loading: false, error: null}})
            },
            error: onError,
          })
        subscriptions.push(subscription)
        if (failed) {
          subscription.unsubscribe()
          break
        }
      }
    } catch (reason) {
      onError(reason)
    }

    return () => {
      active = false
      if (!failed) subscriptions.forEach((subscription) => subscription.unsubscribe())
    }
  }, [request])

  if (snapshot?.request === request) return snapshot.result
  return {data: null, loading: request.chunks.length > 0, error: null}
}

function useWatchConceptVersions(
  params: ConceptVersionsParams,
): WatchResult<ReadonlyMap<string, ConceptVersions>> {
  // Every version is the question, so no perspective may collapse them.
  const result = useBatchedConceptRows<ConceptVersionRow>(CONCEPT_VERSIONS_QUERY, params.ids, 'raw')

  // A new Map per result, not per render: every row reads it on every pass.
  const data = useMemo(
    () => (result.data ? conceptVersionsFromRows(result.data) : null),
    [result.data],
  )

  return {
    data,
    loading: result.loading,
    error: result.error ? (result.error as Error) : null,
  }
}

function useWatchReleases(): WatchResult<ReadonlyMap<string, ReleaseSummary>> {
  const result = useListeningQuery<ReleaseRow[]>(RELEASES_QUERY, {
    // Release documents are system documents, read as they are stored.
    options: {perspective: 'raw'},
  }) as {data: ReleaseRow[] | null; loading: boolean; error: unknown}

  const data = useMemo(() => (result.data ? releasesFromRows(result.data) : null), [result.data])

  return {
    data,
    loading: result.loading,
    error: result.error ? (result.error as Error) : null,
  }
}

/** One row of the usage rollup, as `conceptUsageBuilder` projects it. */
type ConceptUsageRow = {id: string; uses: number}

function useWatchConceptUsage(
  params: ConceptUsageParams,
): WatchResult<ReadonlyMap<string, number>> {
  // Keep the tree's perspective so each count describes the row beside it.
  const result = useBatchedConceptRows<ConceptUsageRow>(
    CONCEPT_USAGE_QUERY,
    params.ids,
    perspectiveOption(params.perspective),
  )

  // A new Map per result, not per render: every row reads it on every pass.
  const data = useMemo(
    () => (result.data ? new Map(result.data.map((row) => [row.id, row.uses])) : null),
    [result.data],
  )

  return {
    data,
    loading: result.loading,
    error: result.error ? (result.error as Error) : null,
  }
}

function useSearchConcepts(): (params: ConceptSearchParams) => Promise<ConceptSearchResult[]> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    (params: ConceptSearchParams) =>
      client.fetch<ConceptSearchResult[]>(
        CONCEPT_SEARCH_QUERY,
        {
          excludeIds: [...params.excludeIds],
          searchQuery: params.searchQuery,
          allowBroaderInScheme: params.allowBroaderInScheme ?? true,
        },
        // The perspective the tree is rendering, so the candidates and the
        // exclusion list agree. `_id` arrives normalized to published form
        // under a release as well as under drafts, so the scheme's published
        // references can be excluded without reconciling ids either way.
        {perspective: perspectiveOption(params.perspective)},
      ),
    [client],
  )
}

/**
 * One {@link ConceptEdit} as an Actions API action.
 *
 * `document.edit` takes the id of the document to patch under one of two keys,
 * and that key is the only thing separating a draft from a release version:
 * `draftId` or `versionId`. Either way the action creates that document **from
 * the published one** when it does not exist, which is both why no
 * `version.create` is needed here and why the seam never has to hold a whole
 * document. `version.create` would in fact be a trap: it is not idempotent, and
 * an action array is atomic, so a blind create-then-patch fails outright the
 * second time a concept is touched in the same release.
 *
 * `@sanity/client@7.27.0` types `EditAction` with `draftId` alone, so this goes
 * out through `client.request` rather than `client.action` — the workaround
 * Sanity's own Actions API guide gives for exactly this gap.
 */
function toAction(edit: ConceptEdit): Record<string, unknown> {
  if (edit.op === 'create') {
    return {
      actionType: 'sanity.action.document.create',
      publishedId: edit.publishedId,
      attributes: edit.attributes,
      // The id is a freshly generated uuid, so a published document under it
      // cannot exist; if one somehow does, failing is the honest outcome.
      ifExists: 'fail',
    }
  }
  const idKey = isVersionId(DocumentId(edit.targetId)) ? 'versionId' : 'draftId'
  return {
    actionType: 'sanity.action.document.edit',
    publishedId: edit.publishedId,
    [idKey]: edit.targetId,
    patch: edit.patch,
  }
}

function useApplyConceptPlan(): (plan: ConceptPlan) => Promise<void> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (plan: ConceptPlan): Promise<void> => {
      // All of the mutation logic is `conceptPlanEdits`, in the pure core. This
      // replays it: one array of actions, applied atomically, so a plan that
      // touches two documents can never half-land.
      await client.request({
        uri: `/data/actions/${client.config().dataset}`,
        method: 'POST',
        body: {actions: conceptPlanEdits(plan).map(toAction)},
      })
    },
    [client],
  )
}

export const studioDataAdapter: TaxonomyDataPort = {
  useWatchTree,
  useSearchConcepts,
  useWatchConceptVersions,
  useWatchReleases,
  useWatchConceptUsage,
  useApplyConceptPlan,
  useSemanticRecommendations,
}

import {DocumentId, getDraftId, getPublishedId, isVersionId} from '@sanity/id-utils'
import {nanoid} from 'nanoid'
import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {
  type ListenQueryOptions,
  useClient,
  useCurrentUser,
  useDocumentStore,
  useWorkspace,
} from 'sanity'
import {useListeningQuery} from 'sanity-plugin-utils'

import type {
  ConceptPlan,
  ConceptSearchParams,
  ConceptSearchResult,
  ConceptTreeParams,
  ConceptUsageParams,
  ConceptVersionsParams,
  CountDocumentsParams,
  TaxonomyDataPort,
  WatchResult,
  AutoTagRecords,
  ChunkSearchParams,
  ForwardSearchParams,
  ReleaseSupportResult,
  ReadRecordsParams,
  ReadRunDocumentsParams,
  ReadSchemeConceptsParams,
  StageResult,
  ClearReleaseResult,
  DraftRequest,
  DraftRequestsResult,
  StageToDraftsParams,
  StageToDraftsResult,
  StageToReleaseParams,
  TypeCoverageParams,
  TypeCoverage,
} from '../core/ports'
import {documentCountsFrom, documentCountsQuery} from '../core/autoTag/counts'
import {
  coverageFromResult,
  coverageQuery,
  parseEmbeddingsSettings,
  projectedFieldsFromResult,
} from '../core/autoTag/coverage'
import {
  CONCEPT_MEMBERS_QUERY,
  CONCEPT_PRESENCE_QUERY,
  conceptDrafts,
  memberParams,
  presenceParams,
  type ConceptDrafts,
  type ConceptPresence,
  type SchemeMembers,
} from '../core/autoTag/published'
import type {Coverage, EmbeddingsSettings} from '../core/autoTag/readiness'
import {fieldLimits, splitChanged} from '../core/autoTag/changedSince'
import {failureStreak, groupsOf} from '../core/autoTag/rounds'
import {parseFeatures} from '../core/autoTag/target'
import type {RecordMutation} from '../core/autoTag/recordWrites'
import {fieldMarks, recordId, type ConceptRecord, type SchemeRecord} from '../core/autoTag/records'
import {
  chunkScoresFrom,
  chunkSearch,
  forwardScoresFrom,
  forwardSearch,
  VERSIONS_QUERY,
  versionsFrom,
  type ForwardScores,
} from '../core/autoTag/search'
import type {RunConcept, RunDocument} from '../core/autoTag/run'
import {
  SCHEME_CONCEPTS_QUERY,
  WHOLE_DOCUMENTS_QUERY,
  leftOutByProjection,
  runConceptsFrom,
  runDocumentsFrom,
  runDocumentsQuery,
  type RunDocumentRow,
  type RunFieldSpec,
  type SchemeConceptsResult,
} from '../core/autoTag/runQueries'
import type {ChunkScore} from '../core/autoTag/shortlist'
import {
  draftActions,
  draftSeedFor,
  draftSeedIds,
  fieldKinds,
  liveEditTypes,
  releaseCreateAction,
  seedFor,
  seedIds,
  stagingActions,
  stagingGroupQuery,
  type StagingContext,
  type StagingGroup,
  type DocumentChange,
  taggedConcepts,
  taggedVersionsQuery,
  type SeedDocument,
  type StagingAction,
} from '../core/autoTag/stage'
import {readOnlyChecksOf, splitReadOnly} from '../core/autoTag/readOnly'
import {
  RELEASE_STATE_QUERY,
  releaseArchiveAction,
  releaseDeleteAction,
  releaseDocumentId,
  type ReleaseState,
} from '../core/autoTag/staged'
import {chunkListenerIds, mergeChunkRows} from '../core/listenerChunks'
import {type ConceptEdit, conceptPlanEdits} from '../core/mutations'
import {perspectiveOption} from '../core/perspective'
import {
  conceptSearchBuilder,
  conceptUsageBuilder,
  conceptVersionsBuilder,
  draftRevisionsBuilder,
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
import type {DocumentConcepts} from '../types'

/**
 * #### Studio Data Adapter
 * The default `TaxonomyDataPort` implementation: today's behavior, lifted
 * verbatim behind the interface. Watching stays on Studio's
 * `documentStore.listenQuery` — through `useListeningQuery` for the tree and the
 * releases, and through `useChunkedListeningQuery` for the watches that pass
 * the ids on screen, which can outgrow one listener — scheme mutations replay
 * `core/mutations` plans onto `client.transaction()` while a concept move goes
 * through the Actions API (`client.action`). Watch and mutation behavior
 * matches the pre-port components.
 */

// Content Releases API version — must be preserved on the mutation path.
const MUTATION_API_VERSION = '2025-02-19'

// Built once. `useListeningQuery` and `useChunkedListeningQuery` both key their
// subscription effect on the query object's identity, so building it in the
// hook body would tear the listener down and set it up again on every render.
const CONCEPT_SEARCH_QUERY = conceptSearchBuilder()
const CONCEPT_USAGE_QUERY = conceptUsageBuilder()
const CONCEPT_VERSIONS_QUERY = conceptVersionsBuilder()
const RELEASES_QUERY = releasesBuilder()
const DRAFT_REVISIONS_QUERY = draftRevisionsBuilder()

// Constant for the same reason, though the chunked watch keys options by JSON.
const RAW: ListenQueryOptions = {perspective: 'raw'}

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

/** What `useChunkedListeningQuery` last heard, and for which ids and options. */
type ChunkedAnswer<Row> = {key: string; data: readonly Row[] | null; error: Error | null}

const NO_ROWS: readonly never[] = []
const NOTHING_TO_ASK: WatchResult<readonly never[]> = {data: NO_ROWS, loading: false, error: null}

/**
 * #### Chunked Listening Query
 * Studio's `listenQuery` for a query scoped to `$ids`, split across as many
 * listeners as the ids need.
 *
 * Studio sends one params object to both halves of a `listenQuery`: the fetch,
 * which the client POSTs when it is long, and the listener, an EventSource,
 * whose params travel in its URL. `@sanity/client` refuses a listener URL over
 * 14,800 characters, and 323 Studio-created concept ids were enough to reach
 * it — observed, in Stats and the Tree View alike (#176). So the ids are cut
 * into chunks that each fit (`chunkListenerIds`), each chunk gets a
 * `listenQuery` of its own, and the answers are joined (`mergeChunkRows`).
 * Each listener is as narrow as the single one was; there are just more of
 * them, which the API's HTTP/2 multiplexes over one connection.
 *
 * Why not `useListeningQuery` once per chunk: a hook cannot be called a
 * varying number of times. And it had two faults this does not copy. Its error
 * handler returns the error where a stream is expected, which throws a
 * `TypeError` that Studio raises as an "Uncaught error" toast; and once it has
 * an error it never subscribes again until the view remounts.
 *
 * - **Nothing partial.** No rows are reported until every chunk has answered.
 * - **What is on screen stays while the ids change**: the last answer is
 *   reported, with `loading`, until the new chunks have all answered.
 * - **Errors are reported, not thrown**, and logged once. The last answer
 *   stays. A new set of ids starts clean.
 * - **No ids opens no listener**, and answers with no rows.
 *
 * The ids and options are keyed by their JSON, as `useListeningQuery` keys its
 * params, so a new array holding the same ids does not resubscribe. Sort the
 * ids: a new order is a new key, and new chunks.
 */
function useChunkedListeningQuery<Row>(
  query: {fetch: string; listen: string},
  ids: readonly string[],
  options: ListenQueryOptions,
): WatchResult<readonly Row[]> {
  const documentStore = useDocumentStore()
  const idsKey = JSON.stringify(ids)
  const optionsKey = JSON.stringify(options)
  const key = `${optionsKey}|${idsKey}`
  const chunks = useMemo(() => chunkListenerIds(JSON.parse(idsKey) as string[]), [idsKey])
  const [answer, setAnswer] = useState<ChunkedAnswer<Row>>({key: '', data: null, error: null})

  useEffect(() => {
    if (chunks.length === 0) return undefined
    const listenOptions = JSON.parse(optionsKey) as ListenQueryOptions
    // Each chunk's latest rows, in chunk order; `undefined` until it answers.
    const answers: (readonly Row[] | undefined)[] = chunks.map(() => undefined)
    // Once a chunk has failed its rows can no longer move, so the error stands
    // for as long as these listeners do, whatever the others go on to answer.
    let failure: Error | null = null

    const subscriptions = chunks.map((chunk, index) =>
      documentStore.listenQuery(query, {ids: chunk}, listenOptions).subscribe({
        next: (rows: Row[]) => {
          answers[index] = rows
          setAnswer((current) => {
            const data = mergeChunkRows(answers, current.data)
            if (data === undefined) return current
            if (current.key === key && current.data === data && current.error === failure) {
              return current
            }
            return {key, data, error: failure}
          })
        },
        error: (error: unknown) => {
          failure = error instanceof Error ? error : new Error(String(error))
          console.error(failure)
          setAnswer((current) => ({...current, key, error: failure}))
        },
      }),
    )
    return () => subscriptions.forEach((subscription) => subscription.unsubscribe())
  }, [documentStore, query, chunks, optionsKey, key])

  if (chunks.length === 0) return NOTHING_TO_ASK
  const answered = answer.key === key
  return {
    data: answer.data,
    loading: !answered,
    // An error belongs to the ids it was raised for; new ids start clean.
    error: answered ? answer.error : null,
  }
}

function useWatchConceptVersions(
  params: ConceptVersionsParams,
): WatchResult<ReadonlyMap<string, ConceptVersions>> {
  const result = useChunkedListeningQuery<ConceptVersionRow>(
    CONCEPT_VERSIONS_QUERY,
    params.ids,
    // Every version is the question, so no perspective may collapse them.
    RAW,
  )

  // A new Map per result, not per render: every row reads it on every pass.
  const data = useMemo(
    () => (result.data ? conceptVersionsFromRows(result.data) : null),
    [result.data],
  )

  return {data, loading: result.loading, error: result.error}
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
  const {ids, perspective} = params
  const result = useChunkedListeningQuery<ConceptUsageRow>(CONCEPT_USAGE_QUERY, ids, {
    // The tree's perspective, mapped exactly as `useWatchTree` maps it, so a
    // count never describes a different world from the row it sits beside.
    perspective: perspectiveOption(perspective),
  })

  // A new Map per result, not per render: every row reads it on every pass.
  const data = useMemo(
    () => (result.data ? new Map(result.data.map((row) => [row.id, row.uses])) : null),
    [result.data],
  )

  return {data, loading: result.loading, error: result.error}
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
        url: `/data/actions/${client.config().dataset}`,
        method: 'POST',
        body: {actions: conceptPlanEdits(plan).map(toAction)},
      })
    },
    [client],
  )
}

/**
 * The dataset's embeddings settings, from the project API, at each call (#291).
 * Measured 2026-12-07: `/datasets/<name>/settings/embeddings` on the
 * project host answers `{enabled, projection, status}` at this API version.
 * `@sanity/client` 8.10 wraps it as `datasets.getEmbeddingsSettings()`, but
 * older clients in the plugin's peer range don't, so it is called directly. A
 * refusal, for a role that may not read the project's settings, answers
 * `null`: the panel warns and lets a run go on (D17).
 */
function useReadEmbeddingsSettings(): () => Promise<EmbeddingsSettings | null> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    () =>
      client.request({url: `/datasets/${client.config().dataset}/settings/embeddings`}).then(
        (raw: unknown) => parseEmbeddingsSettings(raw),
        () => null,
      ),
    [client],
  )
}

/**
 * Whether releases are available (#270): the project's `/features` list, as
 * Studio reads it, and the workspace's `releases.enabled`, true unless it's
 * set false. One request per project; a refusal or a timeout answers `null`.
 */
function useReleaseSupport(): ReleaseSupportResult {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  const {releases} = useWorkspace()
  const releasesEnabled = releases?.enabled !== false
  const {projectId} = client.config()
  const [answer, setAnswer] = useState<{
    projectId: string | undefined
    features: string[] | null
  } | null>(null)
  useEffect(() => {
    let cancelled = false
    client
      .request({url: '/features', tag: 'features'})
      .then((raw: unknown) => {
        if (!cancelled) setAnswer({projectId, features: parseFeatures(raw)})
      })
      .catch(() => {
        if (!cancelled) setAnswer({projectId, features: null})
      })
    return () => {
      cancelled = true
    }
  }, [client, projectId])
  const current = answer?.projectId === projectId ? answer : null
  return {features: current?.features ?? null, releasesEnabled, loading: current === null}
}

const NO_COVERAGE: ReadonlyMap<string, Coverage> = new Map()
const NO_PROJECTED_FIELDS: ReadonlyMap<string, readonly string[]> = new Map()

/**
 * Which types the projection names, from one ordinary query under `raw`, so
 * any version of a type can be its sample (`core/autoTag/coverage`). No
 * projection asks nothing: every document is embedded whole. A projection
 * that isn't an object projection, or a query that fails, answers `unknown`
 * for every type rather than guess.
 */
function useReadTypeCoverage(): (params: TypeCoverageParams) => Promise<TypeCoverage> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async ({types, projection}: TypeCoverageParams): Promise<TypeCoverage> => {
      if (projection === null || types.length === 0) {
        return {coverage: NO_COVERAGE, projectedFields: NO_PROJECTED_FIELDS}
      }
      let built: ReturnType<typeof coverageQuery>
      try {
        built = coverageQuery(types, projection)
      } catch {
        return {coverage: coverageFromResult(types, null), projectedFields: NO_PROJECTED_FIELDS}
      }
      try {
        const result = await client.fetch<Record<string, unknown>>(built.query, built.params, {
          perspective: 'raw',
        })
        return {
          coverage: coverageFromResult(types, result),
          projectedFields: projectedFieldsFromResult(types, result),
        }
      } catch {
        return {coverage: coverageFromResult(types, null), projectedFields: NO_PROJECTED_FIELDS}
      }
    },
    [client],
  )
}

/**
 * The API version Auto Tag's searches run at. ADR 0002 kept the old
 * recommendations on `vX` because the minimum dated version for
 * `text::semanticSimilarity()` isn't published; this one is measured to run
 * it (#206).
 */
const SEARCH_API_VERSION = MUTATION_API_VERSION

/**
 * How long the versions a view shows are taken as read (D117): long enough for
 * the concepts searched one after another over the same documents, and far less
 * than the minute an edit waits before its document is ranked again.
 */
const VERSIONS_FOR_MS = 20_000

/**
 * One concept's forward search: one billed read per call. It goes out under
 * `raw`, over the versions the perspective shows, so the concept is always its
 * published document (`core/autoTag/search`, D117). The published view needs no
 * looking up: it shows both as they are.
 */
function useForwardSearch(): (params: ForwardSearchParams) => Promise<ForwardScores> {
  const client = useClient({apiVersion: SEARCH_API_VERSION})
  const read = useRef<{key: string; at: number; ids: string[]} | null>(null)
  return useCallback(
    async (params: ForwardSearchParams) => {
      const {scope, perspective} = params
      if (perspective !== 'published' && 'ids' in scope && scope.ids.length > 0) {
        const key = JSON.stringify([perspective ?? null, scope.ids])
        let versions = read.current
        if (versions?.key !== key || Date.now() - versions.at > VERSIONS_FOR_MS) {
          const found = await client.fetch<{_id: string; _originalId?: string | null}[]>(
            VERSIONS_QUERY,
            {ids: [...scope.ids]},
            {perspective: perspectiveOption(perspective)},
          )
          versions = {key, at: Date.now(), ids: versionsFrom(found)}
          read.current = versions
        }
        const search = forwardSearch({...params, scope: {ids: versions.ids}})
        return forwardScoresFrom(
          await client.fetch<{_id: string; _score: number; _embeddings?: unknown}[]>(
            search.query,
            search.params,
            {perspective: 'raw'},
          ),
          params.concept,
        )
      }
      const {query, params: queryParams} = forwardSearch(params)
      const rows = await client.fetch<{_id: string; _score: number; _embeddings?: unknown}[]>(
        query,
        queryParams,
        {perspective: perspectiveOption(params.perspective)},
      )
      return forwardScoresFrom(rows, params.concept)
    },
    [client],
  )
}

/** One chunk's search against the scheme's concepts: one billed read per call. */
function useChunkSearch(): (params: ChunkSearchParams) => Promise<ChunkScore[]> {
  const client = useClient({apiVersion: SEARCH_API_VERSION})
  return useCallback(
    async (params: ChunkSearchParams) => {
      const {query, params: queryParams} = chunkSearch(params)
      const rows = await client.fetch<ChunkScore[]>(query, queryParams, {
        perspective: perspectiveOption(params.perspective),
      })
      return chunkScoresFrom(rows)
    },
    [client],
  )
}

const RECORDS_QUERY = `{
  "concepts": *[_id in $conceptIds],
  "schemes": *[_id in $schemeIds]
}`

/**
 * Auto Tag's records, read under `raw`: they are plain published-form
 * documents with dotted ids, and no perspective has anything to overlay.
 */
function useReadRecords(): (params: ReadRecordsParams) => Promise<AutoTagRecords> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (params: ReadRecordsParams) => {
      const result = await client.fetch<{concepts: ConceptRecord[]; schemes: SchemeRecord[]}>(
        RECORDS_QUERY,
        {
          conceptIds: (params.concepts ?? []).map(recordId),
          schemeIds: (params.schemes ?? []).map(recordId),
        },
        {perspective: 'raw'},
      )
      return {concepts: result?.concepts ?? [], schemes: result?.schemes ?? []}
    },
    [client],
  )
}

/** Record mutations from `core/autoTag/recordWrites`, applied in one transaction. */
function useWriteRecords(): (mutations: readonly RecordMutation[]) => Promise<void> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (mutations: readonly RecordMutation[]) => {
      if (mutations.length === 0) return
      await client.mutate(mutations as Parameters<typeof client.mutate>[0])
    },
    [client],
  )
}

/**
 * What a run doesn't evaluate as it stands (#289): the scheme's members under
 * `raw`, then which of them are published, drafted or in the release.
 */
function useReadConceptDrafts(): (params: {
  scheme: string
  release: string | null
}) => Promise<ConceptDrafts> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async ({scheme, release}: {scheme: string; release: string | null}) => {
      const members = await client.fetch<SchemeMembers>(
        CONCEPT_MEMBERS_QUERY,
        memberParams(scheme, release),
        {perspective: 'raw'},
      )
      const found = {
        members: members?.members ?? [],
        drafted: members?.drafted ?? [],
        versioned: members?.versioned ?? [],
      }
      const presence = await client.fetch<ConceptPresence>(
        CONCEPT_PRESENCE_QUERY,
        presenceParams(found, release),
        {perspective: 'raw'},
      )
      return conceptDrafts({...found, ...presence}, release)
    },
    [client],
  )
}

/** A scheme's concepts with their text, read once (`core/autoTag/runQueries`). */
function useReadSchemeConcepts(): (params: ReadSchemeConceptsParams) => Promise<RunConcept[]> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (params: ReadSchemeConceptsParams) =>
      runConceptsFrom(
        await client.fetch<SchemeConceptsResult>(
          SCHEME_CONCEPTS_QUERY,
          {scheme: params.scheme},
          {perspective: perspectiveOption(params.perspective)},
        ),
      ),
    [client],
  )
}

/** The documents in a run's scope, read once, in one query (`core/autoTag/runQueries`). */
function useReadRunDocuments(): (params: ReadRunDocumentsParams) => Promise<RunDocument[]> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (params: ReadRunDocumentsParams) => {
      if (params.specs.length === 0) return []
      const {query, params: queryParams} = runDocumentsQuery(
        params.specs,
        params.projection,
        params.ids,
      )
      const options = {perspective: perspectiveOption(params.perspective)}
      const rows = (await client.fetch<RunDocumentRow[]>(query, queryParams, options)) ?? []
      // Documents the projection leaves out are embedded whole (D19), so read them again whole
      // to fingerprint them (#278).
      const ids = leftOutByProjection(rows, params.projection)
      const whole = new Map<string, unknown>()
      if (ids.length > 0) {
        const read = await client.fetch<{_id: string}[]>(WHOLE_DOCUMENTS_QUERY, {ids}, options)
        for (const document of read ?? []) whole.set(document._id, document)
      }
      return runDocumentsFrom(rows, params.specs, params.projection, whole)
    },
    [client],
  )
}

/**
 * Stage a run's tag changes into a Release (`core/autoTag/stage`, D7, D27).
 * Every decision is in the core; this sends it.
 *
 * - **A new release** is created first, in its own request: release and
 *   document actions can't share one. Whether a project can use Releases
 *   can't be asked, so a refusal here throws before any document is touched.
 * - **The documents** are read and staged a few at a time ({@link stageInGroups}),
 *   each in one atomic request.
 */
type StudioClient = ReturnType<typeof useClient>

/** Posts one request's actions to the dataset's Actions API. */
const actionsPoster =
  (client: StudioClient) =>
  (actions: readonly StagingAction[]): Promise<unknown> =>
    client.request({
      url: `/data/actions/${client.config().dataset}`,
      method: 'POST',
      body: {actions},
    })

/** How one way of staging differs: to a release, or to each document's draft. */
type StagingWay<Seed extends {seed: SeedDocument}> = {
  /** Every version a group's seeds could be. */
  ids: (group: readonly DocumentChange[]) => string[]
  seedOf: (document: string, found: ReadonlyMap<string, SeedDocument>) => Seed | null
  /** The types it can't hold a change to, whose documents are skipped (#271). */
  live?: ReadonlySet<string>
  actionsOf: (seed: Seed, change: DocumentChange, context: StagingContext) => StagingAction[]
  /** After a document's request went through. */
  written?: (edit: {
    seed: Seed
    change: DocumentChange
    found: ReadonlyMap<string, SeedDocument>
    actions: StagingAction[]
    answer: unknown
  }) => void
  /** After each group, waited for before the next is read (D116). */
  landed?: () => Promise<void>
}

/**
 * Stages a round's changes, a few documents at a time (D115).
 *
 * - **Each group is read just before it's written:** its seeds, under `raw`, and
 *   its documents' marks. A round can take minutes, and the edits aren't guarded
 *   by revision, so one read at the start would write over what authors did in
 *   the meantime. What they changed since the plan is merged, or skipped
 *   (`core/autoTag/changedSince`).
 * - **One request per document.** One that fails, or no longer exists, is named and
 *   the rest go on. The same error over and over stops the round (#273). A group
 *   that can't be read fails its documents; if it's the first, it throws, since
 *   nothing has been staged.
 */
async function stageInGroups<Seed extends {seed: SeedDocument}>(
  client: StudioClient,
  currentUser: unknown,
  params: {
    changes: readonly DocumentChange[]
    specs: readonly RunFieldSpec[]
    onProgress?: (done: number, total: number) => void
  },
  way: StagingWay<Seed>,
): Promise<StageResult> {
  const {changes, specs, onProgress} = params
  const post = actionsPoster(client)
  const raw = {perspective: 'raw' as const}
  // Which concepts being added are published decides whether their references are weak.
  const adding = [...new Set(changes.flatMap((c) => c.fields.flatMap((f) => f.add)))]
  const published = new Set(await client.fetch<string[]>('*[_id in $ids]._id', {ids: adding}, raw))
  const query = stagingGroupQuery(specs)
  const kindOf = fieldKinds(specs)
  const limitOf = fieldLimits(specs)
  const checksOf = readOnlyChecksOf(specs)
  const read = async (group: readonly DocumentChange[]) => {
    const concepts = new Set(group.flatMap((c) => c.fields.flatMap((f) => [...f.add, ...f.remove])))
    const {seeds, marked} = await client.fetch<StagingGroup>(
      query,
      {
        ids: way.ids(group),
        records: [...concepts].map(recordId),
        documents: group.map((c) => c.document),
      },
      raw,
    )
    return {found: new Map(seeds.map((seed) => [seed._id, seed])), marked}
  }

  const staged: string[] = []
  const failed: StageResult['failed'] = []
  const skipped: StageResult['skipped'] = []
  const streak = failureStreak()
  let stopped: StageResult['stopped']
  let tried = 0
  /** Whether the same error has now stopped the round. */
  const fail = (document: string, error: unknown) => {
    failed.push({document, error})
    return streak.fail(error)
  }

  /** One document; the error to stop the round with, if it's the last of a streak. */
  const stage = async (
    change: DocumentChange,
    {found, marked}: Awaited<ReturnType<typeof read>>,
  ): Promise<{error: unknown} | null> => {
    const {document} = change
    const seed = way.seedOf(document, found)
    if (!seed) {
      const error = new Error('A document was deleted before it could be staged.')
      failed.push({document, error})
      return null
    }
    if (way.live?.has(seed.seed._type)) {
      skipped.push({document, fields: change.fields.map((f) => f.field), reason: 'live-edit'})
      return null
    }
    const editable = splitReadOnly({seed: seed.seed, change, checksOf, currentUser})
    if (editable.skipped) skipped.push({document, ...editable.skipped, reason: 'read-only'})
    if (!editable.writable) return null
    const current = splitChanged({
      seed: seed.seed,
      change: editable.writable,
      kindOf,
      limitOf,
      marksOf: (id, field) => fieldMarks(marked, id, field),
    })
    if (current.skipped.length > 0) {
      skipped.push({document, fields: current.skipped, reason: 'changed'})
    }
    if (!current.writable) return null
    try {
      const actions = way.actionsOf(seed, current.writable, {published, newKey: () => nanoid(12)})
      const answer = await post(actions)
      staged.push(document)
      way.written?.({seed, change: current.writable, found, actions, answer})
      streak.succeed()
      return null
    } catch (error) {
      return fail(document, error) ? {error} : null
    }
  }

  for (const group of groupsOf(changes)) {
    let answer: Awaited<ReturnType<typeof read>> | null = null
    let unread: unknown = null
    try {
      answer = await read(group)
    } catch (error) {
      if (tried === 0) throw error
      unread = error
    }
    for (const change of group) {
      const stop = answer
        ? await stage(change, answer)
        : fail(change.document, unread)
          ? {error: unread}
          : null
      tried += 1
      onProgress?.(tried, changes.length)
      if (stop) {
        // The same error over and over: stop the round, and say what's left (#273).
        stopped = {error: stop.error, untried: changes.slice(tried).map((c) => c.document)}
        break
      }
    }
    await way.landed?.()
    if (stopped) break
  }
  return {staged, failed, skipped, ...(stopped ? {stopped} : {})}
}

function useStageToRelease(): (params: StageToReleaseParams) => Promise<StageResult> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  // Studio's rules for who may edit a field are checked with Studio's own user (D35).
  const currentUser = useCurrentUser()
  return useCallback(
    async (params: StageToReleaseParams): Promise<StageResult> => {
      const {release, create, specs} = params
      if (create) await actionsPoster(client)([releaseCreateAction(release, create.title)])
      const kindOf = fieldKinds(specs)
      return stageInGroups(client, currentUser, params, {
        ids: (group) => seedIds(group, release),
        seedOf: (document, found) => seedFor(document, release, found),
        actionsOf: (seed, change, context) =>
          stagingActions({release, ...seed, change, kindOf, ...context}),
      })
    },
    [client, currentUser],
  )
}

/**
 * Where releases aren't available (#271, D53): each document's draft edited
 * in a request of its own, from its draft's fields, or its published ones
 * when it has none. A type that publishes on edit is skipped, since a draft
 * can't hold its changes; read-only fields are skipped as they are for a
 * release (D35).
 */
function useStageToDrafts(): (params: StageToDraftsParams) => Promise<StageToDraftsResult> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  const currentUser = useCurrentUser()
  return useCallback(
    async (params: StageToDraftsParams): Promise<StageToDraftsResult> => {
      const {specs} = params
      const kindOf = fieldKinds(specs)
      const drafted: StageToDraftsResult['drafted'] = []
      let reported = 0
      const result = await stageInGroups(client, currentUser, params, {
        ids: draftSeedIds,
        seedOf: draftSeedFor,
        live: liveEditTypes(specs),
        actionsOf: ({seed}, change, context) => draftActions({seed, change, kindOf, ...context}),
        written: ({seed: {seed, hasDraft}, change, found, actions, answer}) => {
          const {set} = actions[0].patch as {set?: Record<string, unknown>}
          // The draft's revision after the edit is the request's transaction (#272).
          const {transactionId} = (answer ?? {}) as {transactionId?: unknown}
          drafted.push({
            document: change.document,
            hadDraft: hasDraft,
            rev: typeof transactionId === 'string' ? transactionId : null,
            publishedRev: found.get(change.document)?._rev ?? null,
            before: Object.fromEntries(change.fields.map((f) => [f.field, seed[f.field] ?? null])),
            after: Object.fromEntries(
              change.fields.map((f) => [f.field, taggedConcepts(set?.[f.field])]),
            ),
          })
        },
        landed: async () => {
          const edits = drafted.slice(reported)
          reported = drafted.length
          if (edits.length > 0) await params.onDrafted?.(edits)
        },
      })
      return {...result, drafted}
    },
    [client, currentUser],
  )
}

/** Each document's draft revision, under `raw` (#272); a document with no draft is left out. */
function useWatchDraftRevisions(
  documents: readonly string[],
): WatchResult<ReadonlyMap<string, string>> {
  // The chunked watch keys its ids by JSON, so a fresh array each render costs nothing.
  const ids = documents.map((document) => getDraftId(DocumentId(document)))
  const result = useChunkedListeningQuery<{_id: string; _rev: string}>(
    DRAFT_REVISIONS_QUERY,
    ids,
    RAW,
  )
  const data = useMemo(
    () =>
      result.data
        ? new Map(result.data.map((row) => [getPublishedId(DocumentId(row._id)), row._rev]))
        : null,
    [result.data],
  )
  return {data, loading: result.loading, error: result.error}
}

function useReadDraftRevisions(): (documents: readonly string[]) => Promise<Map<string, string>> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (documents: readonly string[]) => {
      const rows = await client.fetch<{_id: string; _rev: string}[]>(
        '*[_id in $ids]{_id, _rev}',
        {ids: documents.map((d) => getDraftId(DocumentId(d)))},
        {perspective: 'raw'},
      )
      return new Map(rows.map((row) => [getPublishedId(DocumentId(row._id)), row._rev]))
    },
    [client],
  )
}

/** Each document's draft and published tag fields, by id, under `raw` (#299, D91). */
function useReadTaggedVersions(): (
  documents: readonly string[],
  fields: readonly string[],
) => Promise<Map<string, SeedDocument>> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (documents: readonly string[], fields: readonly string[]) => {
      const rows = await client.fetch<SeedDocument[]>(
        taggedVersionsQuery(fields),
        {ids: documents.flatMap((d) => [d, getDraftId(DocumentId(d))])},
        {perspective: 'raw'},
      )
      return new Map(rows.map((row) => [row._id, row]))
    },
    [client],
  )
}

/** Undo's or publish's actions, one request per document, going on past one that fails (#272). */
function useSendDraftActions(): (
  requests: readonly DraftRequest[],
  onProgress?: (done: number) => void,
) => Promise<DraftRequestsResult> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (requests: readonly DraftRequest[], onProgress?: (done: number) => void) => {
      const post = actionsPoster(client)
      const done: string[] = []
      const failed: DraftRequestsResult['failed'] = []
      for (const {document, actions} of requests) {
        try {
          await post(actions)
          done.push(document)
        } catch (error) {
          failed.push({document, error})
        }
        onProgress?.(done.length + failed.length)
      }
      return {done, failed}
    },
    [client],
  )
}

/** A release's document, read once under `raw` (`core/autoTag/staged`), or `null` when it's gone. */
function useReadRelease(): (name: string) => Promise<ReleaseState | null> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (name: string) =>
      (await client.fetch<ReleaseState | null>(
        RELEASE_STATE_QUERY,
        {id: releaseDocumentId(name)},
        {perspective: 'raw'},
      )) ?? null,
    [client],
  )
}

/** Archive a release, then delete it, each in a request of its own (D36). */
function useClearRelease(): (name: string) => Promise<ClearReleaseResult> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (name: string): Promise<ClearReleaseResult> => {
      const post = (action: StagingAction) =>
        client.request({
          url: `/data/actions/${client.config().dataset}`,
          method: 'POST',
          body: {actions: [action]},
        })
      try {
        await post(releaseArchiveAction(name))
      } catch (error) {
        return {archived: false, deleted: false, error}
      }
      try {
        await post(releaseDeleteAction(name))
      } catch (error) {
        return {archived: true, deleted: false, error}
      }
      return {archived: true, deleted: true, error: null}
    },
    [client],
  )
}

/** Documents of each type, under a perspective, in one ordinary query (`core/autoTag/counts`). */
function useCountDocuments(): (
  params: CountDocumentsParams,
) => Promise<ReadonlyMap<string, number>> {
  const client = useClient({apiVersion: MUTATION_API_VERSION})
  return useCallback(
    async (params: CountDocumentsParams) => {
      if (params.types.length === 0) return new Map()
      const {query, params: queryParams} = documentCountsQuery(params.types)
      const result = await client.fetch<Record<string, number | null> | null>(query, queryParams, {
        perspective: perspectiveOption(params.perspective),
      })
      return documentCountsFrom(result, params.types)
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
  useReadEmbeddingsSettings,
  useReleaseSupport,
  useReadTypeCoverage,
  useForwardSearch,
  useChunkSearch,
  useReadRecords,
  useWriteRecords,
  useReadSchemeConcepts,
  useReadConceptDrafts,
  useReadRunDocuments,
  useStageToRelease,
  useStageToDrafts,
  useReadDraftRevisions,
  useReadTaggedVersions,
  useWatchDraftRevisions,
  useSendDraftActions,
  useReadRelease,
  useClearRelease,
  useCountDocuments,
}

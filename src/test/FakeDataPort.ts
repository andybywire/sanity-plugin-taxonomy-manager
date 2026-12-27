import {useMemo, useSyncExternalStore} from 'react'

import {NO_DRAFTS, type ConceptDrafts} from '../core/autoTag/published'
import type {DraftedRecord} from '../core/autoTag/drafted'
import type {SeedDocument} from '../core/autoTag/stage'
import type {Coverage, EmbeddingsSettings} from '../core/autoTag/readiness'
import type {EmbeddedText} from '../core/autoTag/embeddedText'
import type {RecordMutation} from '../core/autoTag/recordWrites'
import {recordId, type ConceptRecord, type SchemeRecord} from '../core/autoTag/records'
import type {RunConcept, RunDocument} from '../core/autoTag/run'
import type {ForwardScores} from '../core/autoTag/search'
import type {ChunkScore} from '../core/autoTag/shortlist'
import type {ReleaseState} from '../core/autoTag/staged'
import type {ReleaseSupport} from '../core/autoTag/target'
import type {
  ConceptPlan,
  ConceptSearchParams,
  ConceptSearchResult,
  ConceptTreeParams,
  ConceptUsageParams,
  AutoTagRecords,
  ChunkSearchParams,
  ConceptVersionsParams,
  CountDocumentsParams,
  ReleaseSupportResult,
  ForwardSearchParams,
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
  TaxonomyDataPort,
  TypeCoverageParams,
  TypeCoverage,
  WatchResult,
} from '../core/ports'
import type {ReleaseSummary} from '../core/releases'
import type {ConceptVersions} from '../core/versionStatus'
import type {DocumentConcepts} from '../types'

/** Fixtures + canned responses for a {@link createFakeDataPort}. */
export interface FakeDataPortConfig {
  tree?: DocumentConcepts | null
  loading?: boolean
  error?: Error | null
  /** Candidates the insert picker's search returns, before the fake applies `excludeIds`. */
  searchResults?: ConceptSearchResult[]
  /**
   * Tagged-resource counts, keyed by concept id. `undefined` stands for "not
   * loaded yet"; an explicit `{}` is a loaded, wholly untagged scheme — the
   * distinction the governance view draws between a spinner and a run of zeros.
   */
  usage?: Record<string, number>
  /**
   * Every version of each concept, keyed by published id. `undefined` stands
   * for "not loaded yet"; a concept missing from a loaded record has none.
   */
  conceptVersions?: Record<string, ConceptVersions>
  /** The active releases. `undefined` stands for "not loaded yet". */
  releases?: ReleaseSummary[]
  /**
   * The dataset's embeddings settings, read as they stand at each read, so a
   * test can change them between reads (#291). `undefined` stands for "not
   * answered yet": a read that never settles. `null` for settings that
   * couldn't be read.
   */
  embeddingsSettings?: EmbeddingsSettings | null
  /**
   * Whether releases are available (#270). Left out, they are, as the staging
   * tests assume; `null` stands for "not loaded yet".
   */
  releaseSupport?: ReleaseSupport | null
  /**
   * Each document's draft revision, by published id (#272). Staging to drafts
   * sets its documents'; a discard or publish takes one away.
   */
  draftRevisions?: Record<string, string>
  /** The draft and published tag fields undo reads (#299), none by default. */
  taggedVersions?: SeedDocument[]
  /** Each type's coverage, read as it stands at each read (#291). None known by default. */
  coverage?: Record<string, Coverage>
  /** The fields the projection outputs, by type (#277). None by default. */
  projectedFields?: Record<string, string[]>
  /**
   * What each concept's forward search answers, by concept id: its self-match
   * and documents' raw scores. A concept missing answers no self-match and no
   * scores, as one not yet embedded would.
   */
  forwardScores?: Record<
    string,
    {
      self: number | null
      scores: Record<string, number>
      /** The text each document was embedded with, answered only when asked for (D96). */
      embedded?: Record<string, EmbeddedText[]>
    }
  >
  /** What every chunk search answers. */
  chunkScores?: ChunkScore[]
  /** The records a read finds. */
  records?: {concepts?: ConceptRecord[]; schemes?: SchemeRecord[]}
  /** The scheme's concepts a run reads. */
  schemeConcepts?: RunConcept[]
  /** What a run doesn't evaluate as it stands (#289); nothing, when absent. */
  conceptDrafts?: ConceptDrafts
  /** The documents in a run's scope. */
  runDocuments?: RunDocument[]
  /** Documents by type; a type missing has none. */
  documentCounts?: Record<string, number>
  /**
   * Release documents by name, for `useReadRelease`. Staging that creates a
   * release adds it, active; clearing one removes it.
   */
  releaseStates?: Record<string, ReleaseState>
}

/** A {@link TaxonomyDataPort} that also exposes recorded interactions for assertions. */
export interface FakeDataPort extends TaxonomyDataPort {
  /** Plans passed to the applyConceptPlan function, in call order. */
  readonly appliedPlans: ConceptPlan[]
  /** Params from the most recent `useWatchTree` call. */
  lastWatchParams: ConceptTreeParams | null
  /** How many times `useWatchReleases` was called — renders, not subscriptions. */
  releasesWatched: number
  /** Params from the most recent `useWatchConceptVersions` call. */
  lastVersionsParams: ConceptVersionsParams | null
  /** Params from the most recent `useWatchConceptUsage` call. */
  lastUsageParams: ConceptUsageParams | null
  /** Params from the most recent `useSearchConcepts` call. */
  lastSearchParams: ConceptSearchParams | null
  /** How many times the embeddings settings were read (#291). */
  settingsReads: number
  /** Every coverage read, in call order (#291). */
  readonly coverageReads: TypeCoverageParams[]
  /** Every forward search, in call order: what a run would have spent. */
  readonly forwardSearches: ForwardSearchParams[]
  /** Every chunk search, in call order. */
  readonly chunkSearches: ChunkSearchParams[]
  /** Every record write, in call order. */
  readonly recordWrites: (readonly RecordMutation[])[]
  /** Params from the most recent `useReadRunDocuments` call. */
  lastRunDocumentsParams: ReadRunDocumentsParams | null
  /** Every read of a scheme's concepts, with its perspective (#289). */
  schemeConceptsReads: ReadSchemeConceptsParams[]
  /** Every read of what a run doesn't evaluate (#289). */
  conceptDraftsReads: {scheme: string; release: string | null}[]
  /** Every staging, in call order. */
  readonly stagings: StageToReleaseParams[]
  /** Every staging to drafts asked for (#271), in order. */
  readonly draftStagings: StageToDraftsParams[]
  /** How many times a run's documents were read: once a plan (#299). */
  runDocumentsReads: number
  /** Every undo or publish request sent (#272), in order. */
  readonly draftActionsSent: DraftRequest[]
  /**
   * Edit a draft, as someone in the next pane would (#299): its revision changes, and the
   * live watch of draft revisions answers again.
   */
  editDraft: (document: string, rev: string) => void
  /** Take a draft away, as Studio's "Discard changes" or Publish would (#299, D92). */
  discardDraft: (document: string) => void
  /** Every release cleared, in call order. */
  readonly clears: string[]
  /** Params from the most recent `useCountDocuments` call. */
  lastCountParams: CountDocumentsParams | null
}

/**
 * In-memory `TaxonomyDataPort` for component/tree tests. Returns the configured
 * fixtures synchronously (no Studio, no network) and records mutations and
 * the params each watch and search was called with, for assertions. The hook members call no React hooks, so they
 * return stable references and never suspend. Provide via:
 * `<TaxonomyPortProvider port={createFakeDataPort({tree})}>`.
 */
export function createFakeDataPort(config: FakeDataPortConfig = {}): FakeDataPort {
  const watchResult: WatchResult<DocumentConcepts> = {
    data: config.tree ?? null,
    loading: config.loading ?? false,
    error: config.error ?? null,
  }
  const usageResult: WatchResult<ReadonlyMap<string, number>> = {
    data: config.usage ? new Map(Object.entries(config.usage)) : null,
    loading: config.loading ?? false,
    error: config.error ?? null,
  }
  const versionsResult: WatchResult<ReadonlyMap<string, ConceptVersions>> = {
    data: config.conceptVersions ? new Map(Object.entries(config.conceptVersions)) : null,
    loading: config.loading ?? false,
    error: config.error ?? null,
  }
  const releasesResult: WatchResult<ReadonlyMap<string, ReleaseSummary>> = {
    data: config.releases
      ? new Map(config.releases.map((release) => [release.name, release]))
      : null,
    loading: config.loading ?? false,
    error: config.error ?? null,
  }
  // Read at each call, so a test can change the fixtures between reads (#291).
  const readSettings = (): Promise<EmbeddingsSettings | null> => {
    fake.settingsReads += 1
    const settings = config.embeddingsSettings
    return settings === undefined ? new Promise(() => {}) : Promise.resolve(settings)
  }
  const releaseSupportResult: ReleaseSupportResult =
    config.releaseSupport === null
      ? {features: null, releasesEnabled: true, loading: true}
      : {
          ...(config.releaseSupport ?? {features: ['contentReleases'], releasesEnabled: true}),
          loading: false,
        }
  const readCoverage = (params: TypeCoverageParams): Promise<TypeCoverage> => {
    fake.coverageReads.push(params)
    return Promise.resolve({
      coverage: new Map(Object.entries(config.coverage ?? {})),
      projectedFields: new Map(Object.entries(config.projectedFields ?? {})),
    })
  }
  const forward = (params: ForwardSearchParams): Promise<ForwardScores> => {
    fake.forwardSearches.push(params)
    const answer = config.forwardScores?.[params.concept]
    const scope = 'ids' in params.scope ? new Set(params.scope.ids) : null
    const scores = new Map(
      Object.entries(answer?.scores ?? {}).filter(([doc]) => !scope || scope.has(doc)),
    )
    const embedded = params.embeddedText && answer?.embedded
    return Promise.resolve({
      self: answer?.self ?? null,
      scores,
      ...(embedded ? {embedded: new Map(Object.entries(embedded))} : {}),
    })
  }
  const chunk = (params: ChunkSearchParams): Promise<ChunkScore[]> => {
    fake.chunkSearches.push(params)
    const inPlay = new Set(params.concepts)
    return Promise.resolve((config.chunkScores ?? []).filter((s) => inPlay.has(s.concept)))
  }
  const readRecords = (params: ReadRecordsParams): Promise<AutoTagRecords> => {
    const concepts = new Set(params.concepts ?? [])
    const schemes = new Set(params.schemes ?? [])
    return Promise.resolve({
      concepts: (config.records?.concepts ?? []).filter((r) => concepts.has(r.concept)),
      schemes: (config.records?.schemes ?? []).filter((r) => schemes.has(r.scheme)),
    })
  }
  const readSchemeConcepts = (params: ReadSchemeConceptsParams): Promise<RunConcept[]> => {
    fake.schemeConceptsReads.push(params)
    return Promise.resolve(config.schemeConcepts ?? [])
  }
  const readConceptDrafts = (params: {scheme: string; release: string | null}) => {
    fake.conceptDraftsReads.push(params)
    return Promise.resolve(config.conceptDrafts ?? NO_DRAFTS)
  }
  const readRunDocuments = (params: ReadRunDocumentsParams): Promise<RunDocument[]> => {
    fake.lastRunDocumentsParams = params
    fake.runDocumentsReads += 1
    const {ids} = params
    return Promise.resolve(
      (config.runDocuments ?? []).filter((document) => !ids || ids.includes(document.id)),
    )
  }
  const countDocuments = (params: CountDocumentsParams): Promise<ReadonlyMap<string, number>> => {
    fake.lastCountParams = params
    return Promise.resolve(
      new Map(params.types.map((type) => [type, config.documentCounts?.[type] ?? 0])),
    )
  }
  // Every changed document is staged; a test that needs failures overrides the member.
  const stage = (params: StageToReleaseParams): Promise<StageResult> => {
    fake.stagings.push(params)
    if (params.create) {
      config.releaseStates = {
        ...config.releaseStates,
        [params.release]: {
          name: params.release,
          state: 'active',
          title: params.create.title,
          releaseType: 'undecided',
        },
      }
    }
    return Promise.resolve({staged: params.changes.map((c) => c.document), failed: [], skipped: []})
  }
  const stageToDrafts = (params: StageToDraftsParams): Promise<StageToDraftsResult> => {
    fake.draftStagings.push(params)
    // Each staged document as the writer reports it: no draft before, revision `t-<id>` after.
    const drafted = params.changes.map((c) => ({
      document: c.document,
      hadDraft: false,
      rev: `t-${c.document}`,
      before: Object.fromEntries(c.fields.map((f) => [f.field, null])),
    }))
    for (const d of drafted) config.draftRevisions = {...config.draftRevisions, [d.document]: d.rev}
    draftsChanged()
    return Promise.resolve({
      staged: params.changes.map((c) => c.document),
      failed: [],
      skipped: [],
      drafted,
    })
  }
  const readDraftRevisions = (documents: readonly string[]): Promise<Map<string, string>> =>
    Promise.resolve(
      new Map(
        documents.flatMap((d) => {
          const rev = config.draftRevisions?.[d]
          return rev ? [[d, rev] as [string, string]] : []
        }),
      ),
    )
  // The versions given, and a bare one for each draft that stands, which the real read finds too.
  const readTaggedVersions = (documents: readonly string[]): Promise<Map<string, SeedDocument>> => {
    const versions = new Map<string, SeedDocument>()
    for (const document of documents) {
      const rev = config.draftRevisions?.[document]
      const _id = `drafts.${document}`
      if (rev) versions.set(_id, {_id, _rev: rev, _type: ''})
    }
    for (const version of config.taggedVersions ?? []) {
      if (documents.includes(version._id.replace(/^drafts\./, '')))
        versions.set(version._id, version)
    }
    return Promise.resolve(versions)
  }
  // Every request goes through, and a discard or publish takes the draft away.
  const sendDraftActions = (
    requests: readonly DraftRequest[],
    onProgress?: (done: number) => void,
  ): Promise<DraftRequestsResult> => {
    fake.draftActionsSent.push(...requests)
    for (const {document, actions} of requests) {
      if (actions.some((a) => /discard|publish/.test(a.actionType))) {
        const {[document]: _gone, ...rest} = config.draftRevisions ?? {}
        config.draftRevisions = rest
      }
    }
    draftsChanged()
    requests.forEach((_, i) => onProgress?.(i + 1))
    return Promise.resolve({done: requests.map((r) => r.document), failed: []})
  }
  // The live watch of draft revisions (#299): it answers again whenever the drafts change.
  const draftListeners = new Set<() => void>()
  let draftsVersion = 0
  const draftsChanged = () => {
    draftsVersion += 1
    draftListeners.forEach((listener) => listener())
  }
  const subscribeDrafts = (listener: () => void) => {
    draftListeners.add(listener)
    return () => draftListeners.delete(listener)
  }
  const useWatchDraftRevisions = (documents: readonly string[]) => {
    const version = useSyncExternalStore(subscribeDrafts, () => draftsVersion)
    const key = JSON.stringify(documents)
    const data = useMemo(
      () =>
        new Map(
          (JSON.parse(key) as string[]).flatMap((document): [string, string][] => {
            const rev = config.draftRevisions?.[document]
            return rev ? [[document, rev]] : []
          }),
        ),
      // `version` stands for the drafts the config holds, which change in place.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [key, version],
    )
    return {data, loading: false, error: null}
  }
  const readRelease = (name: string): Promise<ReleaseState | null> =>
    Promise.resolve(config.releaseStates?.[name] ?? null)
  // Every clear archives and deletes; a test that needs a failure overrides the member.
  const clearRelease = (name: string): Promise<ClearReleaseResult> => {
    fake.clears.push(name)
    const {[name]: _cleared, ...rest} = config.releaseStates ?? {}
    config.releaseStates = rest
    return Promise.resolve({archived: true, deleted: true, error: null})
  }
  const writeRecords = (mutations: readonly RecordMutation[]): Promise<void> => {
    fake.recordWrites.push(mutations)
    // A scheme record's drafts record and staged release are kept (#299, #300), so the status
    // reads back what staging, publishing, discarding and clearing left; and its model change, so
    // it reads one answered (#303). Nothing else written is.
    for (const mutation of mutations) {
      // Drafts added to the record as staging goes (D116).
      if ('patch' in mutation && mutation.patch.insert?.after === 'drafted.documents[-1]') {
        const {id, insert} = mutation.patch
        const more = insert.items as DraftedRecord['documents']
        config.records = {
          ...config.records,
          schemes: (config.records?.schemes ?? []).map((record) =>
            recordId(record.scheme) === id && record.drafted
              ? {
                  ...record,
                  drafted: {
                    ...record.drafted,
                    documents: [...record.drafted.documents, ...more],
                  },
                }
              : record,
          ),
        }
      }
      if (!('patch' in mutation) || !mutation.patch.set) continue
      const {id, set} = mutation.patch
      const kept = Object.fromEntries(
        Object.entries(set).filter(([key]) => ['drafted', 'staged', 'modelShift'].includes(key)),
      ) as Partial<SchemeRecord>
      if (Object.keys(kept).length === 0) continue
      const schemes = config.records?.schemes ?? []
      config.records = {
        ...config.records,
        schemes: schemes.map((record) =>
          recordId(record.scheme) === id ? {...record, ...kept} : record,
        ),
      }
    }
    return Promise.resolve()
  }
  // The real query excludes the scheme's members in GROQ; the fake applies the
  // same exclusion here, so a test can assert the picker never offers one.
  const search = (params: ConceptSearchParams): Promise<ConceptSearchResult[]> => {
    fake.lastSearchParams = params
    const matches = (config.searchResults ?? []).filter(
      (result) => !params.excludeIds.includes(result.id),
    )
    return Promise.resolve(matches)
  }
  const apply = (plan: ConceptPlan): Promise<void> => {
    fake.appliedPlans.push(plan)
    return Promise.resolve()
  }
  const fake: FakeDataPort = {
    appliedPlans: [],
    lastWatchParams: null,
    lastVersionsParams: null,
    releasesWatched: 0,
    lastUsageParams: null,
    lastSearchParams: null,
    settingsReads: 0,
    coverageReads: [],
    forwardSearches: [],
    chunkSearches: [],
    recordWrites: [],
    stagings: [],
    draftStagings: [],
    runDocumentsReads: 0,
    editDraft: (document, rev) => {
      config.draftRevisions = {...config.draftRevisions, [document]: rev}
      draftsChanged()
    },
    discardDraft: (document) => {
      const {[document]: _gone, ...rest} = config.draftRevisions ?? {}
      config.draftRevisions = rest
      draftsChanged()
    },
    draftActionsSent: [],
    clears: [],
    lastCountParams: null,
    lastRunDocumentsParams: null,
    schemeConceptsReads: [],
    conceptDraftsReads: [],
    useWatchTree: (params: ConceptTreeParams) => {
      fake.lastWatchParams = params
      return watchResult
    },
    useWatchConceptVersions: (params: ConceptVersionsParams) => {
      fake.lastVersionsParams = params
      return versionsResult
    },
    useWatchDraftRevisions,
    useWatchReleases: () => {
      fake.releasesWatched += 1
      return releasesResult
    },
    useWatchConceptUsage: (params: ConceptUsageParams) => {
      fake.lastUsageParams = params
      return usageResult
    },
    useSearchConcepts: () => search,
    useApplyConceptPlan: () => apply,
    useReadEmbeddingsSettings: () => readSettings,
    useReleaseSupport: () => releaseSupportResult,
    useReadTypeCoverage: () => readCoverage,
    useForwardSearch: () => forward,
    useChunkSearch: () => chunk,
    useReadRecords: () => readRecords,
    useWriteRecords: () => writeRecords,
    useStageToRelease: () => stage,
    useStageToDrafts: () => stageToDrafts,
    useReadDraftRevisions: () => readDraftRevisions,
    useReadTaggedVersions: () => readTaggedVersions,
    useSendDraftActions: () => sendDraftActions,
    useReadRelease: () => readRelease,
    useClearRelease: () => clearRelease,
    useCountDocuments: () => countDocuments,
    useReadSchemeConcepts: () => readSchemeConcepts,
    useReadConceptDrafts: () => readConceptDrafts,
    useReadRunDocuments: () => readRunDocuments,
  }
  return fake
}

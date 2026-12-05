import type {
  ConceptPlan,
  ConceptSearchParams,
  ConceptSearchResult,
  ConceptTreeParams,
  ConceptUsageParams,
  ConceptVersionsParams,
  SemanticRecommendationsResult,
  TaxonomyDataPort,
  WatchResult,
} from '../core/ports'
import type {ReleaseSummary} from '../core/releases'
import type {ConceptVersions} from '../core/versionStatus'
import type {ConceptRecommendation, DocumentConcepts} from '../types'

/** Fixtures + canned responses for a {@link createFakeDataPort}. */
export interface FakeDataPortConfig {
  tree?: DocumentConcepts | null
  loading?: boolean
  error?: Error | null
  recommendations?: ConceptRecommendation[]
  recsError?: string | null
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
}

/** A {@link TaxonomyDataPort} that also exposes recorded interactions for assertions. */
export interface FakeDataPort extends TaxonomyDataPort {
  /** Plans passed to the applyConceptPlan function, in call order. */
  readonly appliedPlans: ConceptPlan[]
  /** Number of `triggerSearch()` calls. */
  triggeredSearches: number
  /** The `schemeId` passed to the most recent `triggerSearch()` call. */
  lastSearchSchemeId: string | undefined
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
}

/**
 * In-memory `TaxonomyDataPort` for component/tree tests. Returns the configured
 * fixtures synchronously (no Studio, no network) and records mutations and
 * search triggers for assertions. The hook members call no React hooks, so they
 * return stable references and never suspend. Provide via:
 * `<TaxonomyPortProvider port={createFakeDataPort({tree})}>`.
 */
export function createFakeDataPort(config: FakeDataPortConfig = {}): FakeDataPort {
  const watchResult: WatchResult<DocumentConcepts> = {
    data: config.tree ?? null,
    loading: config.loading ?? false,
    error: config.error ?? null,
  }
  const recsResult: SemanticRecommendationsResult = {
    conceptRecs: config.recommendations ?? [],
    recsError: config.recsError ?? null,
    triggerSearch: (schemeId?: string) => {
      fake.triggeredSearches += 1
      fake.lastSearchSchemeId = schemeId
    },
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
    triggeredSearches: 0,
    lastSearchSchemeId: undefined,
    lastWatchParams: null,
    lastVersionsParams: null,
    releasesWatched: 0,
    lastUsageParams: null,
    lastSearchParams: null,
    useWatchTree: (params: ConceptTreeParams) => {
      fake.lastWatchParams = params
      return watchResult
    },
    useWatchConceptVersions: (params: ConceptVersionsParams) => {
      fake.lastVersionsParams = params
      return versionsResult
    },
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
    useSemanticRecommendations: () => recsResult,
  }
  return fake
}

import type {Coverage, EmbeddingsSettings} from './autoTag/readiness'
import type {RecordMutation} from './autoTag/recordWrites'
import type {ConceptRecord, SchemeRecord} from './autoTag/records'
import type {ReleaseState} from './autoTag/staged'
import type {ReleaseSupport} from './autoTag/target'
import type {RunConcept, RunDocument} from './autoTag/run'
import type {RunFieldSpec} from './autoTag/runQueries'
import type {DocumentChange, SeedDocument, StagingAction} from './autoTag/stage'
import type {DraftedEdit} from './autoTag/drafted'
import type {ForwardScope, ForwardScores} from './autoTag/search'
import type {ChunkScore} from './autoTag/shortlist'
import type {ConceptDrafts} from './autoTag/published'
import type {ConceptPlan} from './mutations'
import type {ReleaseSummary} from './releases'
import type {ConceptVersions} from './versionStatus'
import type {DocumentConcepts} from '../types'

/**
 * A create, remove, move or top-concept plan, discriminated by `kind`. Defined
 * with the planners in `core/mutations`, and re-exported here because the port
 * is where callers meet it.
 */
export type {ConceptPlan}

/**
 * #### Taxonomy Data Port
 * The single internal seam for everything that touches Sanity Studio or the
 * network: the live concept-tree query and the watches beside it, the insert
 * picker's search, and concept-mutation transactions. Components and mutation
 * hooks talk to this
 * interface instead of `useListeningQuery`/`useClient` directly, so the render
 * tree can be exercised against an in-memory fake (`test/FakeDataPort`) and the
 * implementation can be swapped later (e.g. the App SDK) without touching
 * components.
 *
 * Members are hooks (`use*`): the tree seam wraps Studio's
 * `documentStore.listenQuery` and the mutation and search seams read the Studio
 * client from React context, so they obey the rules of hooks. They are reached
 * via `useTaxonomyDataPort()` — default is the real `StudioDataAdapter`, and
 * tests inject a fake through `TaxonomyPortProvider`.
 */
export interface TaxonomyDataPort {
  /** Live concept tree for a scheme document (`trunk`) or a branch within it (`input`). */
  useWatchTree(params: ConceptTreeParams): WatchResult<DocumentConcepts>
  /**
   * Every version of each of the given concepts — published, draft, and in
   * each release — with their timestamps, read under `raw` whatever the tree
   * is rendering. What the Tree View's markers and tooltip describe.
   */
  useWatchConceptVersions(
    params: ConceptVersionsParams,
  ): WatchResult<ReadonlyMap<string, ConceptVersions>>
  /** The active Content Releases, by name: what a release version is titled, ordered and drawn by. */
  useWatchReleases(): WatchResult<ReadonlyMap<string, ReleaseSummary>>
  /** How many resources are tagged with each of the given concepts (governance view). */
  useWatchConceptUsage(params: ConceptUsageParams): WatchResult<ReadonlyMap<string, number>>
  /** Replay a pure create/remove/move plan (`core/mutations`) onto the Studio client. */
  useApplyConceptPlan(): (plan: ConceptPlan) => Promise<void>
  /** One-shot search for concepts outside a scheme, for the insert picker. */
  useSearchConcepts(): (params: ConceptSearchParams) => Promise<ConceptSearchResult[]>
  /**
   * The dataset's embeddings settings, read at each call with one ordinary
   * request: what Auto Tag's readiness check starts from
   * (`core/autoTag/readiness`). Read again with the panel's status (#291),
   * since they're changed outside Studio. Never throws: `null` when they
   * can't be read, for a role that may not read the project's settings (D17).
   */
  useReadEmbeddingsSettings(): () => Promise<EmbeddingsSettings | null>
  /**
   * Whether the project and workspace allow releases, read once: the
   * project's `/features` list and the workspace's `releases` option (#270).
   * Staging goes to a release where they do, and to drafts otherwise
   * (`core/autoTag/target`). Never throws: a list that can't be read is
   * `null`.
   */
  useReleaseSupport(): ReleaseSupportResult
  /**
   * Which of the given document types the embeddings projection names, and
   * the fields it outputs for each, read at each call with one ordinary query
   * and no semantic search (`core/autoTag/coverage`). Never throws: a query
   * that fails answers `unknown` for every type.
   */
  useReadTypeCoverage(): (params: TypeCoverageParams) => Promise<TypeCoverage>
  /**
   * One concept's forward search (`core/autoTag/search`): its text against the
   * scope and its own document. **One billed read per call.**
   */
  useForwardSearch(): (params: ForwardSearchParams) => Promise<ForwardScores>
  /**
   * One chunk's search against the scheme's concepts
   * (`core/autoTag/search`). **One billed read per call.**
   */
  useChunkSearch(): (params: ChunkSearchParams) => Promise<ChunkScore[]>
  /** Auto Tag's records, by their owners' published ids, read once under `raw`. */
  useReadRecords(): (params: ReadRecordsParams) => Promise<AutoTagRecords>
  /** Apply record mutations planned in `core/autoTag/recordWrites`, in one transaction. */
  useWriteRecords(): (mutations: readonly RecordMutation[]) => Promise<void>
  /** A scheme's concepts with their text, read once, as a run plans with them (`core/autoTag/runQueries`). */
  useReadSchemeConcepts(): (params: ReadSchemeConceptsParams) => Promise<RunConcept[]>
  /**
   * What a run doesn't evaluate as it stands (#289): the scheme's members with
   * unpublished changes, those not published, and, in a release's view, those
   * changed or added in it. Two one-shot reads under `raw`
   * (`core/autoTag/published`).
   */
  useReadConceptDrafts(): (params: {
    scheme: string
    release: string | null
  }) => Promise<ConceptDrafts>
  /** The documents in a run's scope, read once, with their fields, text and fingerprints. */
  useReadRunDocuments(): (params: ReadRunDocumentsParams) => Promise<RunDocument[]>
  /**
   * Stage a run's tag changes into a Release (`core/autoTag/stage`, D7, D27):
   * creating it first when asked, then one atomic request per document. A
   * document that fails is named and the rest go on; a release that can't be
   * created throws before any document is touched.
   */
  useStageToRelease(): (params: StageToReleaseParams) => Promise<StageResult>
  /**
   * Stage a run's changes to each document's draft, where releases aren't
   * available (#271, D53): one request per document, skipping read-only
   * fields (D35) and types that publish on edit.
   */
  useStageToDrafts(): (params: StageToDraftsParams) => Promise<StageToDraftsResult>
  /**
   * Each document's draft revision now, read once under `raw` (#272): what
   * undo and publish check a recorded draft against. A document with no
   * draft is left out.
   */
  useReadDraftRevisions(): (documents: readonly string[]) => Promise<Map<string, string>>
  /**
   * Each document's draft revision, live, read under `raw` (#299, D89): Tagged
   * drafts follows an edit made in the next pane as it happens. A document with
   * no draft is left out; `data` is `null` until the first answer.
   */
  useWatchDraftRevisions(documents: readonly string[]): WatchResult<ReadonlyMap<string, string>>
  /**
   * The named tag fields of each document's draft and published version, by
   * id, read once under `raw` (#299, D91): what undo compares with what AutoTag
   * wrote. A version that doesn't exist is left out.
   */
  useReadTaggedVersions(): (
    documents: readonly string[],
    fields: readonly string[],
  ) => Promise<Map<string, SeedDocument>>
  /**
   * Undo's or publish's actions (`core/autoTag/drafted`), one request per
   * document, going on past one that fails (#272). `onProgress` hears how many
   * have been through after each, failed or not.
   */
  useSendDraftActions(): (
    requests: readonly DraftRequest[],
    onProgress?: (done: number) => void,
  ) => Promise<DraftRequestsResult>
  /**
   * A release's document, read once under `raw` (`core/autoTag/staged`, D36):
   * its state and metadata, or `null` when it's gone. The scheme panel checks
   * the release it staged into with it.
   */
  useReadRelease(): (name: string) => Promise<ReleaseState | null>
  /**
   * Clear a release the panel staged into: archive it, then delete it, each in
   * a request of its own (D36). Never throws: says how far it got, with the
   * error that stopped it.
   */
  useClearRelease(): (name: string) => Promise<ClearReleaseResult>
  /**
   * How many documents of each type there are, under a perspective, in one
   * ordinary query (`core/autoTag/counts`): the scheme panel's fields list.
   */
  useCountDocuments(): (params: CountDocumentsParams) => Promise<ReadonlyMap<string, number>>
}

/**
 * Perspective intent, mirroring `ReleaseContext` (`selectedPerspectiveName` from
 * `usePerspective()`): `undefined` ⇒ drafts, otherwise the named perspective.
 */
export type TaxonomyPerspective = string | undefined

/**
 * Which tree to watch. `trunk` is the full scheme hierarchy (the structure Tree
 * View); `input` is a (possibly branch-scoped) tree for the field input dialog.
 */
export type ConceptTreeParams =
  | {mode: 'trunk'; documentId: string; perspective: TaxonomyPerspective}
  | {mode: 'input'; documentId: string; branchId: string | null; perspective: TaxonomyPerspective}

/**
 * Which concepts to read every version of.
 *
 * The caller passes the published ids the tree is showing, so the query and
 * its listener are scoped to what is on screen. An empty list is the off
 * switch: the Studio adapter opens no listener for it, and the query matches
 * nothing besides — made so by a guard in the query, since this one also
 * matches drafts and versions by path (see `conceptVersionsBuilder`). There is
 * no `enabled` flag because a hook cannot be called conditionally; a tree that
 * draws no markers does not mount the watch at all (`VersionStatusProvider`).
 *
 * Pass the whole list, however long: the adapter splits it across as many
 * listeners as it needs (#176). Sort it first. The list is a query parameter,
 * so an unstable order would resubscribe the listeners on every tree update.
 *
 * No perspective: the versions are read under `raw`, because every version is
 * the question, and the tooltip lists all of them wherever it is opened. Which
 * of them a row *marks* is the perspective's business, decided in
 * `core/publicationStatus.markersForPerspective`.
 */
export type ConceptVersionsParams = {
  /** Published concept ids, sorted. Empty means "ask nothing". */
  ids: readonly string[]
}

/**
 * Which concepts to count tagged resources for, and under which perspective.
 *
 * The ids are the ones the tree is showing, exactly as
 * {@link ConceptVersionsParams} works: an empty list is the same off switch,
 * a long one is split across listeners the same way, and they are sorted for
 * the same reason.
 *
 * Unlike the version watch, which reads under `raw` because every version is
 * the question it asks, usage takes the perspective it is given. It is the
 * one the tree is rendering, which is the rule ADR 0005 drew from the insert
 * picker: any query the plugin adds takes its perspective from the same place
 * the tree does rather than choosing one. A count shown beside a tree row has
 * to be counting the same world that row came from.
 */
export type ConceptUsageParams = {
  /** Concept ids, sorted. Empty means "ask nothing". */
  ids: readonly string[]
  /** The perspective the tree is rendering. */
  perspective: TaxonomyPerspective
}

/** Result shape of a live query: mirrors `useListeningQuery`, with `error` normalized to `Error | null`. */
export interface WatchResult<T> {
  data: T | null
  loading: boolean
  error: Error | null
}

/**
 * What the insert picker asks for. A one-shot fetch rather than a live query:
 * a picker wants the answer to what has been typed, not a subscription.
 */
export type ConceptSearchParams = {
  /** Published ids already in the scheme, which the search excludes. */
  excludeIds: readonly string[]
  /** The typed text, passed to GROQ `match`. */
  searchQuery: string
  /**
   * The perspective to search under — the same one the tree is rendering.
   *
   * Both halves of the picker's question have to be asked in one perspective.
   * The exclusion list comes from the tree, so pinning the candidate list to
   * `drafts` while the tree renders a release asks them in two: inside a
   * release the picker then offered concepts that exist only as drafts and are
   * invisible in that release, and filing one pulled it in, seeded from the
   * draft, for the release to publish.
   *
   * Ids come back normalized to published form under a release just as they do
   * under drafts, so the exclusion list needs no reconciling either way.
   */
  perspective: TaxonomyPerspective
  /**
   * False only when picking a top concept, which SKOS says may not hold a
   * broader term inside its own scheme. A broader term in another scheme is no
   * bar. Defaults to true wherever it is left out.
   */
  allowBroaderInScheme?: boolean
}

/** One candidate in the insert picker. */
export type ConceptSearchResult = {
  id: string
  _originalId?: string
  prefLabel: string
  /**
   * The concept's broader references, so the caller can work out where it will
   * land before the listener says (see `inSchemeBroaderRef`).
   */
  broaderRefs?: string[]
}

/** What {@link TaxonomyDataPort.useReleaseSupport} answers. */
export type ReleaseSupportResult = ReleaseSupport & {loading: boolean}

/** Which types to test, against which projection. */
export type TypeCoverageParams = {
  /** Document type names, `skosConcept` included when the concepts are to be tested. */
  types: readonly string[]
  /**
   * The dataset's projection. `null` means none: every document is embedded
   * whole, so nothing is asked and the answer is an empty map.
   */
  projection: string | null
}

/** What {@link TaxonomyDataPort.useReadTypeCoverage} answers. */
export type TypeCoverage = {
  /** By type. A query that fails answers `unknown` for every type. */
  coverage: ReadonlyMap<string, Coverage>
  /**
   * The names of the fields the projection outputs, for each type it names,
   * from the same samples (#277, `projectedFieldsFromResult`). Empty with no
   * projection, or when the query fails.
   */
  projectedFields: ReadonlyMap<string, readonly string[]>
}

/** One concept's forward search. */
export type ForwardSearchParams = {
  /** The concept's published id, whose own document is the self-match. */
  concept: string
  /** Its query text (`core/autoTag/query`). */
  text: string
  scope: ForwardScope
  /** Which version of each document is scored. The concept is always the published one (D117). */
  perspective: TaxonomyPerspective
  /** Also answer the text each document was embedded with (`core/autoTag/embeddedText`). */
  embeddedText?: boolean
}

/** One chunk's search. */
export type ChunkSearchParams = {
  text: string
  /** The scheme's concepts in play, by published id. */
  concepts: readonly string[]
  perspective: TaxonomyPerspective
}

/** Which records to read, by their owners' published ids. */
export type ReadRecordsParams = {
  concepts?: readonly string[]
  schemes?: readonly string[]
}

/** The records read. An owner with no record yet is simply missing. */
export type AutoTagRecords = {
  concepts: ConceptRecord[]
  schemes: SchemeRecord[]
}

/** Which scheme's concepts to read. */
export type ReadSchemeConceptsParams = {
  /** The scheme document's published id. */
  scheme: string
  perspective: TaxonomyPerspective
}

/** Which documents a run reads, and how. */
export type ReadRunDocumentsParams = {
  /** The fields being tagged, by document type. */
  specs: readonly RunFieldSpec[]
  /** The dataset's embeddings projection, for the fingerprints; `null` when there is none. */
  projection: string | null
  /** Which version of each document is read: the one the run plans against. */
  perspective: TaxonomyPerspective
  /** Only these documents, by published id: one scored from its input (D96). Omitted, every one. */
  ids?: readonly string[]
}

/** What to stage, and where. */
export type StageToReleaseParams = {
  /** The release's id. */
  release: string
  /** Create the release first, with this title, when it's new. */
  create?: {title: string}
  /** What applying the chosen outcome changes, per document (`tagChanges`). */
  changes: readonly DocumentChange[]
  /** The fields being tagged, for their kinds. */
  specs: readonly RunFieldSpec[]
  /** After each document, staged or not. */
  onProgress?: (done: number, total: number) => void
}

/** What staging to drafts takes (#271): the changes, and the fields' specs. */
export type StageToDraftsParams = {
  /** What applying the chosen outcome changes, per document (`tagChanges`). */
  changes: readonly DocumentChange[]
  /** The fields being tagged, for their kinds, `readOnly` checks and `liveEdit`. */
  specs: readonly RunFieldSpec[]
  /** After each document, staged or not. */
  onProgress?: (done: number, total: number) => void
  /**
   * The drafts just written, a few at a time and waited for before the next
   * are (D116), so they can be recorded as staging goes. It shouldn't throw.
   */
  onDrafted?: (edits: readonly DraftedEdit[]) => Promise<void>
}

/**
 * What staging to drafts reports (#272): beside what was staged, each staged
 * document's edit, whether it had a draft, its fields before, and the
 * revision its edit left, for undo and publish.
 */
export type StageToDraftsResult = StageResult & {drafted: DraftedEdit[]}

/** One document's request, for undo or publish. */
export type DraftRequest = {document: string; actions: StagingAction[]}

/** Which documents' requests went through, and which failed, with why. */
export type DraftRequestsResult = {done: string[]; failed: {document: string; error: unknown}[]}

/**
 * Which documents were staged, which failed, with why, and the fields skipped,
 * with why: `read-only`, the current user can't edit them (D35); `live-edit`,
 * their type publishes on edit, so a draft can't hold them (#271); or
 * `changed`, their tags or marks have changed since the plan in a way it would
 * undo (D115). A document can be staged and have a field skipped; one whose every
 * changed field was skipped isn't staged. `error` is the first error a
 * `readOnly` function threw.
 */
export type StageResult = {
  staged: string[]
  failed: {document: string; error: unknown}[]
  /**
   * Set when the round stopped because the same error repeated for several
   * documents in a row (#273): the error, and the documents not tried.
   */
  stopped?: {error: unknown; untried: string[]}
  skipped: {
    document: string
    fields: string[]
    reason: 'read-only' | 'live-edit' | 'changed'
    error?: unknown
  }[]
}

/** How far clearing a release got. A release that wasn't archived isn't deleted. */
export type ClearReleaseResult = {archived: boolean; deleted: boolean; error: unknown}

/** Which types to count, and under which perspective. */
export type CountDocumentsParams = {
  types: readonly string[]
  perspective: TaxonomyPerspective
}

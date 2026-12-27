import {useToast} from '@sanity/ui/toast'
import {customAlphabet} from 'nanoid'
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import {planStaging, type BatchOptions} from '../core/autoTag/batch'
import {mergeRules, type AutoTagConfig} from '../core/autoTag/config'
import {driveRun, type DriveProgress} from '../core/autoTag/drive'
import {sameEmbeddingsSettings, type EmbeddingsSettings} from '../core/autoTag/readiness'
import {
  discardedSince,
  draftedEntries,
  editedSince,
  publishSteps,
  undoSteps,
  type DraftedDocument,
  type DraftedEdit,
} from '../core/autoTag/drafted'
import {
  draftsWaiting,
  groupsOf,
  nextRound,
  publishedLine,
  unsavedDraftsNote,
} from '../core/autoTag/rounds'
import {countOf, formatCount, searchCount} from '../core/autoTag/count'
import {messageOf, sentenceOf} from '../core/autoTag/errorText'
import {heldFloors, heldMatching, heldModelShift, recordedDrafts} from '../core/autoTag/records'
import {
  draftedAppend,
  draftedWrite,
  lastRunWrite,
  recordBatches,
  matchingWrite,
  stagedClear,
  stagedWrite,
} from '../core/autoTag/recordWrites'
import {
  assembleRun,
  costsNothing,
  planRun,
  roundsWrite,
  SAVE_EVERY_SEARCHES,
  searchRounds,
  storedOutcome,
  withText,
  type FieldRef,
  type RunInput,
  type RunOutcome,
  type RunPlan,
  type RunResults,
} from '../core/autoTag/run'
import {CONCEPTS_PERSPECTIVE} from '../core/autoTag/published'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import type {AutoTagRules, ExistingTags, Matches} from '../core/autoTag/selection'
import {
  thresholdsFor,
  type Precision,
  type SelectionSettings,
  type Thresholds,
} from '../core/autoTag/settings'
import type {DocumentChange, StagingAction} from '../core/autoTag/stage'
import {stagedStatus, type OpenStaged} from '../core/autoTag/staged'
import {stagingTarget, type StagingTarget} from '../core/autoTag/target'
import type {StageResult, TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

export type {ExistingTags, Matches, Precision, SelectionSettings, Thresholds}

/**
 * What the user chooses before a run. The matching settings are chosen after
 * it, and each selects from the same outcome on demand (D46, #260).
 */
export type SchemeRunChoices = {
  /** The fields being tagged, by document type. */
  specs: readonly RunFieldSpec[]
  /** Re-derive the floor and bands from this pass, rather than hold them (D12). */
  recalibrate: boolean
}

/**
 * What to apply: the panel's matching settings and thresholds (D46, #260), and
 * the title of the new release to stage into. The panel stages into one
 * release at a time (D36), so there is no staging into an existing one.
 */
export type ApplyRequest = {
  settings: SelectionSettings
  /**
   * The strong and good thresholds. Omitted, the settings' precision level's
   * over the run (`thresholdsFor`, #264).
   */
  thresholds?: Thresholds
  /**
   * The fields to stage, by document type and name (#253, D41). A run covers
   * every field AutoTag can tag; these decide what's staged. Omitted, every
   * field the run covered is.
   */
  fields?: readonly FieldRef[]
  /**
   * Filter and sort (#298, D85): the order, "Untagged documents only", and the
   * batch size. Omitted, every document the settings change, in the order the
   * run read them, as many as a round takes.
   */
  batch?: BatchOptions
  release: {title: string}
}

/**
 * How applying went. `release` is `null` when nothing changed, so none was
 * created. `skipped` lists the fields the current user couldn't edit (D35), and
 * those changed since in a way staging would undo (D115).
 * `error` is set when staging stopped before any document, as a refused
 * release does.
 */
export type AppliedResult = {
  settings: SelectionSettings
  /** The thresholds it was staged under. */
  thresholds: Thresholds
  /** Where it staged (#271): `null` when that wasn't known yet, and nothing was staged. */
  target: StagingTarget | null
  /** The release staged into; `null` for drafts, or when nothing was staged. */
  release: string | null
  /**
   * Set when a drafts staging's record couldn't all be saved (#272): the drafts
   * stand, but undo and publish may not cover every one.
   */
  recordError?: unknown
  /**
   * Documents left for later rounds (#273): past this round's 1,000
   * (`ROUND_SIZE`), and any not tried when it stopped. Every document the
   * settings would change, when a round was refused.
   */
  remaining: number
  /** Set when the round stopped because the same error repeated (#273). */
  stopped?: StageResult['stopped']
  staged: string[]
  failed: StageResult['failed']
  skipped: StageResult['skipped']
  error: unknown
}

/**
 * What undo or publish did to the recorded drafts (#272): the documents
 * undone or published, the ones whose request failed, the ones left to their
 * editors (edited since, or, for publish, with a draft from before), the ones
 * publish left because their published document has changed since (D113), and
 * the ones whose draft was gone.
 */
export type DraftsSettled = {
  mode: 'undo' | 'publish' | 'clear'
  done: string[]
  failed: {document: string; error: unknown}[]
  left: string[]
  outdated?: string[]
  gone: string[]
}

/**
 * What a finished run holds: searched, with what every field needs to be
 * selected on demand, under whatever the panel's settings are (D46, #260).
 * `recordsError` is set when the records couldn't be written: the outcome
 * still stands, but the next run pays again for what wasn't saved.
 */
type Finished = {
  plan: RunPlan
  spent: number
  /**
   * How many of the searches' scores are saved (#284): every one, once the
   * records are in; otherwise those its saves kept as it went.
   */
  saved: number
  outcome: RunOutcome
  /**
   * The run's rules: the project's, with the scheme's overrides. Selecting
   * under the panel's settings starts from them (`selectWithSettings`).
   */
  rules: AutoTagRules
  recordsError: unknown
}

/**
 * What a plan waiting to search holds besides itself (#288): what's stored,
 * assembled for free, so the panel can tune from it, and stage from it
 * (D94), while a refresh is pending. `null` before a first run. `applied` is
 * the last time it was applied, or `null`.
 */
type Pending = {
  stored: {outcome: RunOutcome; rules: AutoTagRules} | null
  applied: AppliedResult | null
}

/** A plan waiting to search: within the cap, or over it, which won't start (D22). */
type Waiting = (
  | ({status: 'ready'; plan: RunPlan} & Pending)
  | ({status: 'refused'; plan: RunPlan; cap: number} & Pending)
) & {
  /**
   * What it would have cost by the plan the user pressed Refresh on, where it
   * costs more now (D123): it waits to be pressed again.
   */
  raisedFrom?: number
}

/**
 * Where a scheme run stands. `spent` counts every search sent, a failed one
 * included, since it may have been billed.
 */
export type SchemeRunState =
  | {status: 'idle'}
  | {status: 'preparing'}
  /** Planned, not yet run: the estimate is the most it can spend. */
  | Waiting
  | {status: 'running'; plan: RunPlan; progress: DriveProgress}
  /**
   * Finished. `applied` is the last time it was applied, or `null`; it can be
   * applied again, since the outcomes stay.
   */
  | ({status: 'done'; applied: AppliedResult | null} & Finished)
  /** Applying: documents staged so far, out of the total. */
  | ({
      status: 'staging'
      /** The plan still waiting to search, when what's staged is from stored scores (D94). */
      waiting: Waiting | null
      settings: SelectionSettings
      thresholds: Thresholds
      target: StagingTarget
      /** The release being staged into; `null` for drafts. */
      release: string | null
      progress: {done: number; total: number}
    } & Finished)
  /**
   * Stopped by the user between searches. The rounds it finished are saved
   * (#284): `saved` counts the searches whose scores were kept.
   */
  | {status: 'canceled'; spent: number; saved: number}
  /** A read, a search or the assembly failed. The rounds it finished are saved, as on a cancel. */
  | {status: 'failed'; spent: number; error: unknown; saved: number}

/** A scheme's run as the holder has it: whose it is, and where it stands. */
export type HeldRun = {scheme: string; perspective: TaxonomyPerspective; state: SchemeRunState}

/** How far publishing or discarding a scheme's drafts has got (D129): those gone through, of all. */
export type SettlingDrafts = {
  scheme: string
  mode: 'undo' | 'publish'
  done: number
  total: number
}

/** What `SchemeRunProvider` gives `useSchemeRun`. */
export type SchemeRunHolder = {
  /** Each scheme's latest run, by scheme (D33). */
  runs: ReadonlyMap<string, HeldRun>
  /**
   * The scheme searching, staging, or changing what it staged, if any: only one
   * may at a time (D33, D125).
   */
  spending: string | null
  /** Drafts being published or discarded, and how far it's got; `null` when none are (D129). */
  settlingDrafts: SettlingDrafts | null
  /** Auto Tag's resolved option: the project's rules and the search cap. */
  autoTag: AutoTagConfig
  /**
   * The dataset's embeddings settings, read when the Studio loads and shared,
   * and replaced by {@link SchemeRunHolder.recheckSettings} only when they
   * differ. `null` when they can't be read.
   */
  settings: EmbeddingsSettings | null
  settingsLoading: boolean
  /**
   * Read the settings again (#291), as the panel's status does: they're changed
   * outside Studio, with the CLI. Answers what it read, and holds it if it
   * differs, so a changed projection plans again. Never throws.
   */
  recheckSettings: () => Promise<EmbeddingsSettings | null>
  /**
   * Where runs are staged (#270): a release where the project has Content
   * Releases and the workspace allows them, drafts otherwise. `null` while
   * that's being read.
   */
  staging: StagingTarget | null
  /** Auto Tag is on and the embeddings settings have been read. */
  canPrepare: boolean
  prepare: (
    scheme: string,
    perspective: TaxonomyPerspective,
    choices: SchemeRunChoices,
  ) => Promise<void>
  start: (scheme: string) => Promise<void>
  cancel: (scheme: string) => void
  apply: (scheme: string, request: ApplyRequest) => Promise<void>
  /** Archive and delete the open release a scheme staged into, then clear its record (D36). */
  clear: (scheme: string) => Promise<void>
  /**
   * Undo what staging to drafts changed (#272): a draft AutoTag created is
   * discarded, and one that existed has its tag fields put back, where nobody
   * has edited it since. A draft edited since keeps its edits, and loses only
   * the tags still as AutoTag wrote them (#299, D91). The record keeps only
   * documents whose request failed. `null` while another scheme is spending.
   */
  undoDrafts: (scheme: string) => Promise<DraftsSettled | null>
  /**
   * Publish the drafts AutoTag created that nobody has edited since (#272).
   * Drafts that existed before, or were edited since, are left to their
   * editors, and stay in the record until they're published or cleared (D92).
   */
  publishDrafts: (scheme: string) => Promise<DraftsSettled | null>
  /** End the batch (#299, D92): the record goes, and its drafts stay as they are. */
  clearDrafts: (scheme: string) => Promise<DraftsSettled | null>
  /**
   * Look into recorded drafts that are gone (#299, D92). One discarded in Studio
   * took AutoTag's tags with it, so they're staged again from the published
   * document; one published drops out of the record. Whether the record
   * changed, or `null` while something is spending.
   */
  restoreDrafts: (scheme: string, specs: readonly RunFieldSpec[]) => Promise<boolean | null>
  /**
   * How many times each scheme's staged release has been cleared, or its records
   * found changed by someone else (D123): the status reads again on each.
   */
  cleared: ReadonlyMap<string, number>
  /**
   * Each scheme's last run that failed after searching, until its next run
   * starts (#290): planning again replaces the failed state, and a panel that
   * goes away loses its own, so the holder keeps the reason.
   */
  failures: ReadonlyMap<string, {error: unknown}>
}

export const SchemeRunContext = createContext<SchemeRunHolder | null>(null)

/**
 * Searching or staging: one scheme at a time, and while it does, no other may
 * start or stage (D33). Preparing reads and spends nothing, so any scheme may.
 */
export const isSpending = (state: SchemeRunState): boolean =>
  state.status === 'running' || state.status === 'staging'

type Prepared = {
  perspective: TaxonomyPerspective
  input: RunInput
  plan: RunPlan
  specs: readonly RunFieldSpec[]
  /** When it was read, in ms. */
  at: number
}

/**
 * How long a plan is taken as read once it's made (D123). A user who presses
 * Refresh later has it made again first, which is free: someone else may have
 * refreshed the scheme since, and the searches are billed.
 */
export const PLAN_FRESH_MS = 10_000

const searches = (n: number) => `${searchCount(n)} spent.`
/** What a stopped run kept, after what it spent (#284). */
const kept = (saved: number) =>
  saved > 0
    ? ` The scores from ${formatCount(saved)} of them were saved; the next refresh picks up the rest.`
    : ' Nothing was saved.'
const documents = (n: number) => countOf(n, 'document', 'documents')

/** A release id in Studio's form: `r`, then eight letters and digits. */
const releaseSuffix = customAlphabet(
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  8,
)
export const newReleaseId = (): string => `r${releaseSuffix()}`

/**
 * #### Scheme Run Provider
 * Holds Auto Tag's scheme run above the panel, so moving around Studio doesn't
 * cancel it (D25). The plugin mounts it around the Studio's layout when Auto
 * Tag is on; `useSchemeRun` reads it for one scheme.
 *
 * - **Each scheme's latest run is kept** (D33), so a panel shows its own
 *   matches whatever another scheme is doing.
 * - **One scheme searches or stages at a time.** While one does, another may
 *   prepare, and rebuild for free, but not start or stage. A scheme that is
 *   searching or staging can't be prepared again until it's done.
 * - **Preparing is free; starting spends.** A plan that costs nothing finishes
 *   when it's prepared, from stored scores, with no toast and nothing written
 *   (D30, D33). The newest prepare of a scheme wins over one still reading.
 *   Otherwise searches go one at a time, and when they finish the run
 *   assembles and writes its records before anything is staged (D24), with
 *   itself as the scheme's most recent run (D30).
 * - **A run saves as it goes** (#284): its finished rounds at the end of the
 *   first round after every {@link SAVE_EVERY_SEARCHES} searches, waited for
 *   before the next search, with itself as the most recent run and what it has
 *   spent so far. A cancel or a failure saves the rounds it finished, so only a
 *   closed tab loses anything, up to the last save. A failed save doesn't stop
 *   the run: the next one sends what it missed. A run that saved as it went
 *   saves its last rounds first when it completes, and sends its whole write
 *   only once that has landed, so every record is complete first.
 * - **A plan is checked again when it's started** (D123), unless it was only just
 *   made. With nothing left to search, nothing is spent. If it costs more than
 *   the user was told, it waits for them.
 * - **Leaving the page asks first,** with the browser's own dialog, while a run
 *   is searching or staging, or drafts are being published or discarded (D125). Studio's own navigation can't be stopped, which is why the
 *   run is held here (D25).
 * - **A plan waiting to search can be applied too** (D94), from the scores
 *   already stored, and goes on waiting afterward.
 * - **A finished run can be applied** under any of the panel's settings, into
 *   a new release (D7, D27, D46). The outcome stays, so it can be applied
 *   again. Settings that change nothing create no release.
 * - **One release at a time** (D36). The release is recorded on the scheme
 *   before anything is staged, and its record cleared again if it was never
 *   made. Applying re-reads the record first and refuses while that release is
 *   open, so a staging made in another Studio counts. `clear` archives and
 *   deletes an active release, then clears its record. Clearing counts as
 *   staging: one at a time.
 * - **A toast says when a run ends,** and what it spent, and when applying
 *   ends. Its wording is a draft until it's approved with the panel's copy in
 *   Figma.
 * - **Unmounting cancels,** as leaving the workspace or the Studio does.
 */
export function SchemeRunProvider({
  autoTag,
  children,
}: {
  autoTag: AutoTagConfig
  children?: ReactNode
}) {
  const port = useTaxonomyDataPort()
  const toast = useToast()
  // The embeddings settings, read when the Studio loads, and again with the panel's status
  // (#291): they're changed outside Studio, with the CLI. A read that answers the same keeps
  // what's held, so nothing re-renders or plans again for it.
  const readSettings = port.useReadEmbeddingsSettings()
  const [heldSettings, setHeldSettings] = useState<{
    read: typeof readSettings
    settings: EmbeddingsSettings | null
  } | null>(null)
  const keepSettings = useCallback(
    (read: typeof readSettings, next: EmbeddingsSettings | null) =>
      setHeldSettings((held) =>
        held?.read === read && sameEmbeddingsSettings(held.settings, next)
          ? held
          : {read, settings: next},
      ),
    [],
  )
  useEffect(() => {
    let cancelled = false
    void readSettings().then((next) => {
      if (!cancelled) keepSettings(readSettings, next)
    })
    return () => {
      cancelled = true
    }
  }, [readSettings, keepSettings])
  const recheckSettings = useCallback(async () => {
    const next = await readSettings()
    keepSettings(readSettings, next)
    return next
  }, [readSettings, keepSettings])
  // A held answer from another dataset's read isn't this one's.
  const loading = heldSettings === null || heldSettings.read !== readSettings
  const settings = loading ? null : heldSettings.settings
  const releaseSupport = port.useReleaseSupport()
  const staging = releaseSupport.loading ? null : stagingTarget(releaseSupport)
  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readRunDocuments = port.useReadRunDocuments()
  const readRecords = port.useReadRecords()
  const forwardSearch = port.useForwardSearch()
  const chunkSearch = port.useChunkSearch()
  const writeRecords = port.useWriteRecords()
  const stageToRelease = port.useStageToRelease()
  const stageToDrafts = port.useStageToDrafts()
  const readRelease = port.useReadRelease()
  const clearRelease = port.useClearRelease()
  const readDraftRevisions = port.useReadDraftRevisions()
  const readTaggedVersions = port.useReadTaggedVersions()
  const sendDraftActions = port.useSendDraftActions()

  const [runs, setRuns] = useState<ReadonlyMap<string, HeldRun>>(() => new Map())
  const [cleared, setCleared] = useState<ReadonlyMap<string, number>>(() => new Map())
  const [failures, setFailures] = useState<ReadonlyMap<string, {error: unknown}>>(() => new Map())
  const setFailure = useCallback((scheme: string, failure: {error: unknown} | null) => {
    setFailures((current) => {
      if (!failure && !current.has(scheme)) return current
      const next = new Map(current)
      if (failure) next.set(scheme, failure)
      else next.delete(scheme)
      return next
    })
  }, [])
  // The runs as callbacks need them, ahead of the next render.
  const current = useRef<Map<string, HeldRun>>(new Map())
  const prepared = useRef(new Map<string, Prepared>())
  // Each scheme's newest prepare: an older one still reading is dropped when it finishes.
  const preparing = useRef(new Map<string, object>())
  // The scheme searching or staging, and the controller that stops a search.
  const spending = useRef<{scheme: string; controller: AbortController | null} | null>(null)
  // Each finished run's fields, which staging needs for their kinds.
  const finishedSpecs = useRef(new Map<string, readonly RunFieldSpec[]>())
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      spending.current?.controller?.abort()
    }
  }, [])

  const update = useCallback((next: HeldRun) => {
    current.current = new Map(current.current).set(next.scheme, next)
    if (mounted.current) setRuns(current.current)
  }, [])

  // Holding the turn for something `runs` doesn't show (D125): publishing, discarding or putting
  // back drafts, clearing a release, checking a plan. Said, so nothing else is offered meanwhile.
  const [holding, setHolding] = useState<string | null>(null)
  const [settlingDrafts, setSettlingDrafts] = useState<SettlingDrafts | null>(null)
  const hold = useCallback((scheme: string) => {
    spending.current = {scheme, controller: null}
    setHolding(scheme)
  }, [])
  const letGo = useCallback(() => {
    spending.current = null
    if (!mounted.current) return
    setHolding(null)
    setSettlingDrafts(null)
  }, [])

  const config = autoTag.enabled ? autoTag : null
  const canPrepare = config !== null && !loading

  // A run assembled from its answers, ready to select from under any settings, at no cost
  // (#260). The fields are kept for staging.
  const assemble = useCallback(
    (
      scheme: string,
      ready: Pick<Prepared, 'input' | 'plan' | 'specs'>,
      results: RunResults,
      now: string = new Date().toISOString(),
    ) => {
      try {
        const outcome = assembleRun({...ready.input, now}, ready.plan, results)
        finishedSpecs.current.set(scheme, ready.specs)
        return {plan: ready.plan, outcome, rules: ready.input.rules}
      } catch (error) {
        return {error}
      }
    },
    [],
  )

  /**
   * Reads and plans, and says where that leaves the scheme. Answers the plan
   * still to be searched, or `null`: there's nothing to search, it couldn't be
   * read, or a newer one is on its way.
   *
   * @param was - what the plan this one replaces would have cost (D123)
   */
  const makePlan = useCallback(
    async (
      scheme: string,
      perspective: TaxonomyPerspective,
      choices: SchemeRunChoices,
      was?: number,
    ): Promise<Prepared | null> => {
      if (!config || loading) return null
      const at = Date.now()
      const token = {}
      preparing.current.set(scheme, token)
      const newest = () => preparing.current.get(scheme) === token
      prepared.current.delete(scheme)
      update({scheme, perspective, state: {status: 'preparing'}})
      try {
        // Only published concepts are evaluated (#289), whatever the panel's perspective.
        const concepts = await readSchemeConcepts({scheme, perspective: CONCEPTS_PERSPECTIVE})
        const [documents, records] = await Promise.all([
          readRunDocuments({
            specs: choices.specs,
            projection: settings?.projection ?? null,
            perspective,
          }),
          readRecords({concepts: concepts.map((c) => c.id), schemes: [scheme]}),
        ])
        const schemeRecord = records.schemes.find((r) => r.scheme === scheme) ?? null
        const input: RunInput = {
          scheme,
          concepts,
          // One with no text can't be scored, so it's never searched for (D118).
          ...withText(documents),
          records: records.concepts,
          calibration: schemeRecord?.calibration ?? null,
          floors: heldFloors(schemeRecord),
          held: heldMatching(schemeRecord),
          modelShift: heldModelShift(schemeRecord),
          rules: mergeRules(config.rules, schemeRecord?.rules),
          recalibrate: choices.recalibrate,
          cap: config.searchCap,
        }
        const plan = planRun(input)
        if (!newest()) return null
        if (costsNothing(plan)) {
          // Rebuilt from stored scores, without a click: nothing to write or announce (D33).
          const finished = assemble(
            scheme,
            {input, plan, specs: choices.specs},
            {forward: new Map()},
          )
          update({
            scheme,
            perspective,
            state:
              'error' in finished
                ? {status: 'failed', spent: 0, error: finished.error, saved: 0}
                : {
                    status: 'done',
                    ...finished,
                    spent: 0,
                    saved: 0,
                    recordsError: null,
                    applied: null,
                  },
          })
          return null
        }
        const ready = {perspective, input, plan, specs: choices.specs, at}
        prepared.current.set(scheme, ready)
        // What's stored, to tune from while the refresh waits (#288): free, and never in the way.
        let stored: Pending['stored'] = null
        try {
          const outcome = storedOutcome({...input, now: new Date().toISOString()})
          stored = outcome ? {outcome, rules: input.rules} : null
        } catch {
          stored = null
        }
        const raised = was !== undefined && plan.estimate > was ? {raisedFrom: was} : {}
        update({
          scheme,
          perspective,
          state: plan.overCap
            ? {status: 'refused', plan, cap: config.searchCap, stored, applied: null, ...raised}
            : {status: 'ready', plan, stored, applied: null, ...raised},
        })
        return ready
      } catch (error) {
        if (newest()) {
          update({scheme, perspective, state: {status: 'failed', spent: 0, error, saved: 0}})
        }
        return null
      } finally {
        if (newest()) preparing.current.delete(scheme)
      }
    },
    [
      assemble,
      config,
      loading,
      readRecords,
      readRunDocuments,
      readSchemeConcepts,
      settings,
      update,
    ],
  )

  const prepare = useCallback(
    async (
      scheme: string,
      perspective: TaxonomyPerspective,
      choices: SchemeRunChoices,
    ): Promise<void> => {
      if (spending.current?.scheme === scheme) return
      await makePlan(scheme, perspective, choices)
    },
    [makePlan],
  )

  /**
   * The plan to start: the one the user saw, made again unless it's only just
   * been made (D123). `null` when there's nothing to start, and the scheme's
   * state says why.
   */
  const checkPlan = useCallback(
    async (scheme: string, seen: Prepared): Promise<Prepared | null> => {
      if (Date.now() - seen.at <= PLAN_FRESH_MS) return seen
      hold(scheme)
      try {
        const choices = {specs: seen.specs, recalibrate: seen.input.recalibrate}
        const now = await makePlan(scheme, seen.perspective, choices, seen.plan.estimate)
        if (now) return now.plan.overCap || now.plan.estimate > seen.plan.estimate ? null : now
        if (current.current.get(scheme)?.state.status === 'done' && mounted.current) {
          toast.push({
            status: 'info',
            title: 'Nothing left to refresh',
            description:
              'These matches have been refreshed since you opened them. No searches were used.',
            closable: true,
          })
          // Whoever refreshed them left the scheme a new date, or its first calibration.
          setCleared((counts) => new Map(counts).set(scheme, (counts.get(scheme) ?? 0) + 1))
        }
        return null
      } finally {
        letGo()
      }
    },
    [hold, letGo, makePlan, toast],
  )

  const announce = useCallback(
    (state: SchemeRunState) => {
      if (!mounted.current) return
      if (state.status === 'done') {
        toast.push(
          !state.recordsError
            ? {
                status: 'success',
                title: 'AutoTag run finished',
                description: searches(state.spent),
                closable: true,
              }
            : state.saved > 0
              ? {
                  status: 'warning',
                  title: 'AutoTag run finished, but not all its scores were saved',
                  description: `${searches(state.spent)}${kept(state.saved)}`,
                  closable: true,
                }
              : {
                  status: 'warning',
                  title: 'AutoTag run finished, but its scores weren’t saved',
                  description: `${searches(state.spent)} The next run will search again.`,
                  closable: true,
                },
        )
      } else if (state.status === 'canceled' || state.status === 'failed') {
        toast.push({
          status: state.status === 'canceled' ? 'info' : 'error',
          title: state.status === 'canceled' ? 'AutoTag run canceled' : 'AutoTag run failed',
          description: `${searches(state.spent)}${kept(state.saved)}`,
          closable: true,
        })
      }
    },
    [toast],
  )

  const start = useCallback(
    async (scheme: string): Promise<void> => {
      const seen = prepared.current.get(scheme)
      if (!seen || seen.plan.overCap || spending.current) return
      const ready = await checkPlan(scheme, seen)
      if (!ready || spending.current) return
      prepared.current.delete(scheme)
      const {perspective, input, plan, specs} = ready
      const controller = new AbortController()
      spending.current = {scheme, controller}
      setFailure(scheme, null)
      const end = (state: SchemeRunState) => {
        update({scheme, perspective, state})
        announce(state)
        if (state.status === 'failed' && state.spent > 0) setFailure(scheme, {error: state.error})
      }
      update({
        scheme,
        perspective,
        state: {status: 'running', plan, progress: {spent: 0, estimate: plan.estimate}},
      })

      // Saving as the run goes (#283, #284): the rounds finished since the last save that landed,
      // in requests by document, then the scheme record's, with the run as the most recent. A
      // failed save leaves `savedRounds` where it was, and the next one unsets what it may have
      // landed, so no document is held twice.
      let savedRounds = 0
      let saved = 0
      let retry = false
      let attempted = false
      let savedAt = 0
      const save = async (finished: number, results: RunResults, spent: number) => {
        const now = new Date().toISOString()
        try {
          const writes = roundsWrite({...input, now}, plan, results, {
            saved: savedRounds,
            finished,
            retry,
          })
          if (writes.documents.length === 0) {
            savedRounds = finished
            return null
          }
          attempted = true
          for (const request of writes.documents) await writeRecords(request)
          await writeRecords([
            ...writes.scheme,
            ...lastRunWrite(scheme, {at: now, spent, fields: specs}),
          ])
          savedRounds = finished
          saved += writes.searches
          retry = false
          return null
        } catch (error) {
          retry = true
          return error as unknown
        }
      }

      try {
        const driven = await driveRun(
          input,
          plan,
          {
            forward: (request) => forwardSearch({...request, perspective}),
            // Only published concepts are evaluated (#289), whatever the panel's perspective.
            chunk: ({text, concepts}) =>
              chunkSearch({text, concepts, perspective: CONCEPTS_PERSPECTIVE}),
          },
          {
            signal: controller.signal,
            onProgress: (progress) => {
              if (!controller.signal.aborted) {
                update({scheme, perspective, state: {status: 'running', plan, progress}})
              }
            },
            onRound: async ({rounds, spent, results}) => {
              if (spent - savedAt < SAVE_EVERY_SEARCHES) return
              savedAt = spent
              await save(rounds, results, spent)
            },
          },
        )
        // Stopped with the tab still open: what it finished since the last save is saved now.
        if (driven.status === 'aborted' || driven.status === 'failed') {
          await save(driven.rounds, driven.results, driven.spent)
          end(
            driven.status === 'aborted'
              ? {status: 'canceled', spent: driven.spent, saved}
              : {status: 'failed', spent: driven.spent, error: driven.error, saved},
          )
          return
        }
        const now = new Date().toISOString()
        const finished = assemble(scheme, ready, driven.results, now)
        if ('error' in finished) {
          end({status: 'failed', spent: driven.spent, error: finished.error, saved})
          return
        }
        const {outcome} = finished
        // A run that saved as it went saves its last rounds first, so every record is complete
        // before the whole write starts. If that fails, the whole write isn't sent: landing partway,
        // it could leave a document missing some concepts' scores for good (#284).
        let recordsError: unknown = attempted
          ? await save(searchRounds(input, plan).length, driven.results, driven.spent)
          : null
        // Records hold scores, which don't depend on the choices: written once. Each request stays
        // under 4 MB, and the scheme record's, with the run as the most recent, goes last, so the
        // run counts as done only once its records are in (D30, #274). A failed request stops the
        // rest; the next run pays again for what wasn't written.
        if (recordsError === null) {
          const mutations = [
            ...outcome.mutations,
            ...lastRunWrite(scheme, {at: now, spent: driven.spent, fields: specs}),
          ]
          try {
            for (const batch of recordBatches(mutations)) await writeRecords(batch)
          } catch (error) {
            recordsError = error
          }
        }
        end({
          status: 'done',
          ...finished,
          spent: driven.spent,
          saved: recordsError === null ? driven.spent : saved,
          recordsError,
          applied: null,
        })
      } finally {
        spending.current = null
      }
    },
    [announce, assemble, checkPlan, chunkSearch, forwardSearch, setFailure, update, writeRecords],
  )

  const cancel = useCallback((scheme: string) => {
    if (spending.current?.scheme === scheme) spending.current.controller?.abort()
  }, [])

  const announceApplied = useCallback(
    (applied: AppliedResult) => {
      if (!mounted.current) return
      const message = applied.error instanceof Error ? ` ${messageOf(applied.error)}` : ''
      // A batch takes at most 1,000 documents, and Filter and sort may take fewer; the rest go in the
      // next (#273, #298).
      const later =
        applied.remaining > 0 ? ` ${documents(applied.remaining)} left for the next batch.` : ''
      const verb = applied.target === 'drafts' ? 'written to drafts' : 'staged'
      if (applied.error) {
        toast.push({
          status: 'error',
          title: 'Couldn’t stage the matches',
          description: `Nothing was staged.${message}`,
          closable: true,
        })
      } else if (applied.staged.length + applied.failed.length + applied.skipped.length === 0) {
        toast.push({
          status: 'info',
          title: 'Nothing to stage',
          description: 'These settings change no documents.',
          closable: true,
        })
      } else if (applied.stopped) {
        const {error} = applied.stopped
        const reason = messageOf(error)
        toast.push({
          status: 'warning',
          title: 'Staging stopped',
          description:
            `${documents(applied.staged.length)} ${verb}, then the same error repeated: ${reason}. ` +
            `${documents(applied.remaining)} left to stage.`,
          closable: true,
        })
      } else if (applied.failed.length > 0 || applied.skipped.length > 0) {
        const parts = [`${documents(applied.staged.length)} ${verb}`]
        if (applied.failed.length > 0) parts.push(`${formatCount(applied.failed.length)} failed`)
        const readOnly = applied.skipped.filter((s) => s.reason === 'read-only').length
        const live = applied.skipped.filter((s) => s.reason === 'live-edit').length
        const changed = applied.skipped.filter((s) => s.reason === 'changed').length
        if (readOnly > 0) parts.push(`${formatCount(readOnly)} with read-only fields skipped`)
        if (live > 0) parts.push(`${formatCount(live)} that publishes on edit skipped`)
        if (changed > 0) {
          parts.push(
            `${formatCount(changed)} skipped because ${changed === 1 ? 'its' : 'their'} tags or pins have changed since`,
          )
        }
        toast.push({
          status: 'warning',
          title:
            applied.target === 'drafts'
              ? 'Matches partly written to drafts'
              : 'Matches partly staged',
          description: `${parts.join(', ')}.${later}`,
          closable: true,
        })
      } else if (applied.target === 'drafts' && applied.recordError) {
        toast.push({
          status: 'warning',
          title: 'Matches written to drafts',
          description: `${documents(applied.staged.length)} written to drafts. Discard and Publish may not cover them all: the record of what changed couldn’t be saved.`,
          closable: true,
        })
      } else if (applied.target === 'drafts') {
        toast.push({
          status: 'success',
          title: 'Matches written to drafts',
          description: `${documents(applied.staged.length)} written to drafts, ready to review and publish.${later}`,
          closable: true,
        })
      } else {
        toast.push({
          status: 'success',
          title: 'Matches staged',
          description: `${documents(applied.staged.length)} staged.${later}`,
          closable: true,
        })
      }
    },
    [toast],
  )

  // The open release a scheme last staged into, read fresh: the record, then its release (D36).
  const readStaged = useCallback(
    async (scheme: string): Promise<OpenStaged | null> => {
      const records = await readRecords({schemes: [scheme]})
      const staged = records.schemes.find((r) => r.scheme === scheme)?.staged ?? null
      if (!staged) return null
      return stagedStatus(staged, await readRelease(staged.release))
    },
    [readRecords, readRelease],
  )

  const apply = useCallback(
    async (scheme: string, request: ApplyRequest): Promise<void> => {
      const held = current.current.get(scheme)
      if (!held || spending.current) return
      const {perspective, state} = held
      // A finished run's outcome, or, with a refresh waiting, what's stored (D94): the plan goes
      // on waiting, for the user to run or not.
      let waiting: Waiting | null = null
      let finished: Finished
      let ranSpecs: readonly RunFieldSpec[] | undefined
      if (state.status === 'done') {
        const {applied: _previous, status: _status, ...ran} = state
        finished = ran
        ranSpecs = finishedSpecs.current.get(scheme)
      } else if ((state.status === 'ready' || state.status === 'refused') && state.stored) {
        waiting = state
        finished = {plan: state.plan, spent: 0, saved: 0, recordsError: null, ...state.stored}
        ranSpecs = prepared.current.get(scheme)?.specs
      } else return
      if (!ranSpecs) return
      const {settings, fields} = request
      const thresholds = request.thresholds ?? thresholdsFor(finished.outcome, settings.precision)
      // Only the chosen fields are staged, and only they are read (#253, D41).
      const chosen = (spec: FieldRef) =>
        !fields ||
        fields.some((f) => f.documentType === spec.documentType && f.field === spec.field)
      const specs = ranSpecs.filter(chosen)
      const target = staging
      const finish = (
        applied: Omit<AppliedResult, 'settings' | 'thresholds' | 'target' | 'remaining'> & {
          remaining?: number
        },
      ) => {
        const result: AppliedResult = {
          settings,
          thresholds,
          target,
          ...applied,
          remaining: applied.remaining ?? 0,
        }
        const {outcome, rules} = finished
        update({
          scheme,
          perspective,
          state: waiting
            ? {...waiting, stored: {outcome, rules}, applied: result}
            : {status: 'done', ...finished, applied: result},
        })
        announceApplied(result)
      }
      const nothing = {staged: [], failed: [], skipped: []}
      // The batch Filter and sort chose (#298, D85), from the documents the settings change: the
      // panel counts with the same plan, so what's staged is what its button counted. Those left
      // out of the batch wait for the next.
      let changes: DocumentChange[]
      let leftOut: number
      try {
        const plan = planStaging({
          outcome: finished.outcome,
          rules: finished.rules,
          thresholds,
          settings,
          fields,
          batch: request.batch,
        })
        changes = plan.batch
        leftOut = plan.eligible.length - plan.batch.length
      } catch (error) {
        // Settings the rules refuse, such as a min above the max: nothing is staged.
        finish({release: null, ...nothing, error})
        return
      }
      if (changes.length === 0) {
        finish({release: null, ...nothing, error: null})
        return
      }
      if (target === null) {
        finish({
          release: null,
          ...nothing,
          error: new Error(
            'Still checking whether this project has Content Releases. Try again in a moment.',
          ),
        })
        return
      }
      if (target === 'drafts') {
        // Where releases aren't available, each document's draft is edited (#271, D53): no release
        // to create, record or check for. The settings and thresholds are still held (#267).
        spending.current = {scheme, controller: null}
        const {round, remaining} = nextRound(changes)
        const drafting = (done: number) =>
          update({
            scheme,
            perspective,
            state: {
              status: 'staging',
              waiting,
              ...finished,
              settings,
              thresholds,
              target,
              release: null,
              progress: {done, total: round.length},
            },
          })
        // Before anything is read or saved, so the press shows at once (D132).
        drafting(0)
        try {
          // A round waits until the last one is settled: no draft AutoTag made still unpublished
          // and untouched. Drafts left to their editors don't hold it up (#273).
          const records = await readRecords({schemes: [scheme]})
          const recorded = recordedDrafts(records.schemes.find((r) => r.scheme === scheme) ?? null)
          const revisions =
            recorded.length > 0
              ? await readDraftRevisions(recorded.map((e) => e.document))
              : new Map<string, string>()
          const unsettled = draftsWaiting(recorded, revisions)
          if (unsettled.length > 0) {
            finish({
              release: null,
              ...nothing,
              remaining: changes.length + leftOut,
              error: new Error(
                `${documents(unsettled.length)} from the last batch ${unsettled.length === 1 ? 'is' : 'are'} ` +
                  'still waiting to be published or undone. Publish or undo them, then stage the next batch.',
              ),
            })
            return
          }
          const matching = {settings, thresholds}
          await writeRecords(matchingWrite(scheme, matching, new Date().toISOString()))
          finished = {...finished, outcome: {...finished.outcome, held: matching}}
          // What it changes, for undo and publish (#272), in place of the last batch's: whatever
          // that left is its editors' (#299, D91). Recorded as it goes (D116), so a tab that closes
          // partway leaves drafts AutoTag can still publish or discard. A save that fails may have
          // landed, so the next one sets the record whole.
          const entries: DraftedDocument[] = []
          let recordedCount = 0
          let recordError: unknown = null
          const record = async (edits: readonly DraftedEdit[]) => {
            const more = draftedEntries(edits)
            entries.push(...more)
            const whole = recordedCount === 0
            try {
              await writeRecords(
                whole
                  ? // With how many were eligible, for Tagged drafts' line (#299, D88).
                    draftedWrite(
                      scheme,
                      entries,
                      new Date().toISOString(),
                      changes.length + leftOut,
                    )
                  : draftedAppend(scheme, more),
              )
              recordedCount = entries.length
              recordError = null
            } catch (error) {
              recordedCount = 0
              recordError = error
            }
          }
          const {drafted, ...result} = await stageToDrafts({
            changes: round,
            specs,
            onProgress: (done) => drafting(done),
            onDrafted: record,
          })
          // Once more if the last save failed.
          if (recordedCount < drafted.length) await record(drafted.slice(entries.length))
          finish({
            release: null,
            ...result,
            remaining: remaining + leftOut + (result.stopped?.untried.length ?? 0),
            error: null,
            ...(recordError ? {recordError} : {}),
          })
        } catch (error) {
          finish({release: null, ...nothing, error})
        } finally {
          spending.current = null
        }
        return
      }
      spending.current = {scheme, controller: null}
      // A release holds at most 1,000 document versions: one round's worth (#273).
      const {round, remaining} = nextRound(changes)
      const release = newReleaseId()
      const progressing = (done: number) =>
        update({
          scheme,
          perspective,
          state: {
            status: 'staging',
            waiting,
            ...finished,
            settings,
            thresholds,
            target,
            release,
            progress: {done, total: round.length},
          },
        })
      // Before anything is read or saved, so the press shows at once (D132).
      progressing(0)
      try {
        const open = await readStaged(scheme)
        if (open) {
          const error = new Error(
            `Documents are already staged in “${open.title ?? open.release}”. Clear them, or ` +
              'publish or archive that release, then stage again.',
          )
          finish({release: null, ...nothing, remaining: changes.length + leftOut, error})
          return
        }
        // The settings and thresholds staged under are held with the release (#267).
        const matching = {settings, thresholds}
        await writeRecords(stagedWrite(scheme, {release, at: new Date().toISOString()}, matching))
        finished = {...finished, outcome: {...finished.outcome, held: matching}}
        try {
          const result = await stageToRelease({
            release,
            create: {title: request.release.title},
            changes: round,
            specs,
            onProgress: (done) => progressing(done),
          })
          finish({
            release,
            ...result,
            remaining: remaining + leftOut + (result.stopped?.untried.length ?? 0),
            error: null,
          })
        } catch (error) {
          // A release that was never made isn't left recorded.
          const made = await readRelease(release).catch(() => undefined)
          if (made === null) await writeRecords(stagedClear(scheme)).catch(() => undefined)
          finish({release, ...nothing, error})
        }
      } catch (error) {
        // The record couldn't be read or written: nothing was staged.
        finish({release: null, ...nothing, error})
      } finally {
        spending.current = null
      }
    },
    [
      announceApplied,
      readDraftRevisions,
      readRecords,
      readRelease,
      readStaged,
      stageToDrafts,
      stageToRelease,
      staging,
      update,
      writeRecords,
    ],
  )

  // Recorded documents' drafts and published versions: for undo to compare a draft edited since with
  // what AutoTag wrote (D91), and for publish to see whether the published one has moved (D113).
  const readVersions = useCallback(
    (entries: readonly DraftedDocument[]) =>
      entries.length === 0
        ? Promise.resolve(undefined)
        : readTaggedVersions(
            entries.map((e) => e.document),
            [...new Set(entries.flatMap((e) => e.before.map((b) => b.field)))],
          ),
    [readTaggedVersions],
  )
  // Undo or publish what staging to drafts recorded (#272): one scheme spends at a time.
  const settleDrafts = useCallback(
    async (scheme: string, mode: DraftsSettled['mode']): Promise<DraftsSettled | null> => {
      if (spending.current) return null
      hold(scheme)
      const say = (status: 'success' | 'warning' | 'error', title: string, description: string) => {
        if (mounted.current) toast.push({status, title, description, closable: true})
      }
      try {
        const records = await readRecords({schemes: [scheme]})
        const record = records.schemes.find((r) => r.scheme === scheme) ?? null
        const entries = recordedDrafts(record)
        // Each document as it goes through (D132): in groups, a batch of ten stayed at 0.
        const report = (gone: number) => {
          if (mode !== 'clear' && mounted.current) {
            setSettlingDrafts({scheme, mode, done: gone, total: entries.length})
          }
        }
        report(0)
        // Said first, so a panel open in another Studio doesn't put these drafts back (D92).
        if (mode === 'undo' && entries.length > 0) {
          await writeRecords(
            draftedWrite(
              scheme,
              entries,
              record?.drafted?.at ?? new Date().toISOString(),
              record?.drafted?.eligible,
              true,
            ),
          )
        }
        // Each group is read just before it's sent, so an edit made meanwhile is kept (D114). A
        // read that fails stops there: the rest stay recorded.
        const steps: {document: string; outcome: string; actions?: StagingAction[]}[] = []
        const done: string[] = []
        const failures: DraftsSettled['failed'] = []
        let stopped: {error: unknown; untried: string[]} | null = null
        for (const group of mode === 'clear' ? [entries] : groupsOf(entries)) {
          const before = steps.length
          try {
            const revisions = await readDraftRevisions(group.map((e) => e.document))
            const next: typeof steps =
              mode === 'undo'
                ? undoSteps(group, revisions, await readVersions(editedSince(group, revisions)))
                : publishSteps(
                    group,
                    revisions,
                    mode === 'publish' ? await readVersions(group) : undefined,
                  )
            if (mode !== 'clear') {
              const sent = await sendDraftActions(
                next.flatMap((s) =>
                  s.actions ? [{document: s.document, actions: s.actions}] : [],
                ),
                (sent) => report(before + sent),
              )
              done.push(...sent.done)
              failures.push(...sent.failed)
            }
            steps.push(...next)
            report(steps.length)
          } catch (error) {
            const untried = entries.slice(steps.length).map((e) => e.document)
            stopped = {error, untried}
            break
          }
        }
        const having = (...outcomes: string[]) =>
          steps.filter((s) => outcomes.includes(s.outcome)).map((s) => s.document)
        const left = having('edited', 'had-draft')
        const outdated = having('outdated')
        const gone = having('gone')
        // Undo and Clear end the batch, but for requests that failed, or weren't tried. Publish keeps
        // the drafts it left too, to publish by hand or clear (#299, D92).
        const keep = new Set([
          ...failures.map((f) => f.document),
          ...(stopped?.untried ?? []),
          ...(mode === 'publish' ? [...left, ...outdated] : []),
        ])
        let unsaved: {error: unknown} | null = null
        try {
          await writeRecords(
            draftedWrite(
              scheme,
              entries.filter((e) => keep.has(e.document)),
              new Date().toISOString(),
              record?.drafted?.eligible,
            ),
          )
        } catch (error) {
          unsaved = {error}
        }
        // Nothing sent, and something stopped it: nothing changed, which is what's said below.
        const nothingSent = done.length + failures.length === 0
        const cause = stopped ?? unsaved
        if (nothingSent && cause) throw cause.error

        const settled: DraftsSettled = {
          mode,
          done,
          failed: failures,
          left,
          ...(outdated.length > 0 ? {outdated} : {}),
          gone,
        }
        if (mode === 'clear') {
          say(
            'success',
            'Tagged drafts cleared',
            `${documents(left.length)} with unpublished changes ${left.length === 1 ? 'remains' : 'remain'} in the draft state.`,
          )
          return settled
        }
        const parts = [`${documents(done.length)} undone`]
        if (failures.length > 0) parts.push(`${formatCount(failures.length)} failed`)
        if (left.length > 0) parts.push(`${formatCount(left.length)} left to their editors`)
        const line =
          mode === 'undo'
            ? `${parts.join(', ')}.`
            : publishedLine({
                published: done.length,
                failed: failures.length,
                left: left.length,
                outdated: outdated.length,
              })
        const titles = {
          undo: ['Drafts undone', 'Drafts partly undone'],
          publish: ['Drafts published', 'Drafts partly published'],
        }[mode]
        say(
          failures.length + outdated.length > 0 || cause ? 'warning' : 'success',
          titles[stopped ? 1 : 0],
          [
            line,
            ...(stopped
              ? [`${documents(stopped.untried.length)} not tried: ${sentenceOf(stopped.error)}`]
              : []),
            ...(unsaved ? [unsavedDraftsNote(mode), sentenceOf(unsaved.error)] : []),
          ].join(' '),
        )
        return settled
      } catch (error) {
        const message = error instanceof Error ? ` ${messageOf(error)}` : ''
        say(
          'error',
          {
            undo: 'Couldn’t undo the drafts',
            publish: 'Couldn’t publish the drafts',
            clear: 'Couldn’t clear the drafts',
          }[mode],
          `Nothing was changed.${message}`,
        )
        return null
      } finally {
        letGo()
      }
    },
    [
      hold,
      letGo,
      readDraftRevisions,
      readRecords,
      readVersions,
      sendDraftActions,
      toast,
      writeRecords,
    ],
  )
  const undoDrafts = useCallback((scheme: string) => settleDrafts(scheme, 'undo'), [settleDrafts])
  const publishDrafts = useCallback(
    (scheme: string) => settleDrafts(scheme, 'publish'),
    [settleDrafts],
  )

  const clearDrafts = useCallback((scheme: string) => settleDrafts(scheme, 'clear'), [settleDrafts])

  const restoreDrafts = useCallback(
    async (scheme: string, specs: readonly RunFieldSpec[]): Promise<boolean | null> => {
      if (spending.current) return null
      hold(scheme)
      const say = (status: 'info' | 'error', title: string, description: string) => {
        if (mounted.current) toast.push({status, title, description, closable: true})
      }
      try {
        // Everything is read now, whatever the panel saw: the record, and in one read each
        // document's draft and published version, so one just published is never staged again.
        const records = await readRecords({schemes: [scheme]})
        const drafted = records.schemes.find((r) => r.scheme === scheme)?.drafted
        if (!drafted || drafted.discarding || drafted.documents.length === 0) return false
        const versions = await readTaggedVersions(
          drafted.documents.map((e) => e.document),
          [...new Set(drafted.documents.flatMap((e) => e.before.map((b) => b.field)))],
        )
        const {restage, gone} = discardedSince(drafted.documents, versions)
        if (restage.length + gone.length === 0) return false
        const result = restage.length > 0 ? await stageToDrafts({changes: restage, specs}) : null
        const restored = new Map(
          draftedEntries(result?.drafted ?? []).map((entry) => [entry.document, entry]),
        )
        // Not tried counts as failed: it stays recorded, to be put back next time.
        const failed = new Set([
          ...(result?.failed.map((f) => f.document) ?? []),
          ...(result?.stopped?.untried ?? []),
        ])
        const dropped = new Set([...gone, ...restage.map((c) => c.document)])
        await writeRecords(
          draftedWrite(
            scheme,
            drafted.documents.flatMap((entry) => {
              const again = restored.get(entry.document)
              if (again) return [again]
              return dropped.has(entry.document) && !failed.has(entry.document) ? [] : [entry]
            }),
            drafted.at,
            drafted.eligible,
          ),
        )
        if (restored.size > 0) {
          say(
            'info',
            'AutoTag’s tags restored',
            restored.size === 1
              ? 'A draft’s changes were discarded, so AutoTag put its tags back in a new draft.'
              : `${formatCount(restored.size)} drafts’ changes were discarded, so AutoTag put its tags back in new drafts.`,
          )
        }
        if (failed.size > 0) {
          say(
            'error',
            'Couldn’t restore AutoTag’s tags',
            `The changes to ${documents(failed.size)} were discarded, and AutoTag’s tags couldn’t be put back.`,
          )
        }
        return true
      } catch (error) {
        const message = error instanceof Error ? ` ${messageOf(error)}` : ''
        say(
          'error',
          'Couldn’t restore AutoTag’s tags',
          `A draft was discarded, and AutoTag’s tags couldn’t be put back.${message}`,
        )
        return false
      } finally {
        letGo()
      }
    },
    [hold, letGo, readRecords, readTaggedVersions, stageToDrafts, toast, writeRecords],
  )

  const clear = useCallback(
    async (scheme: string): Promise<void> => {
      if (spending.current) return
      hold(scheme)
      const say = (status: 'success' | 'warning' | 'error', title: string, description: string) => {
        if (mounted.current) toast.push({status, title, description, closable: true})
      }
      try {
        const open = await readStaged(scheme)
        if (!open) return
        const name = `“${open.title ?? open.release}”`
        if (!open.clearable) {
          say(
            'warning',
            'This release can’t be cleared here',
            `${name} is ${open.state}. Unschedule it in Releases first, then clear it.`,
          )
          return
        }
        const result = await clearRelease(open.release)
        const message = result.error instanceof Error ? ` ${messageOf(result.error)}` : ''
        if (result.deleted) {
          // A record left behind reads as nothing staged once the release is gone.
          await writeRecords(stagedClear(scheme)).catch(() => undefined)
          say('success', 'Staged documents cleared', `${name} was deleted, with its versions.`)
        } else if (result.archived) {
          say('warning', 'Release archived, not deleted', `${name} was archived.${message}`)
        } else {
          say('error', 'Couldn’t clear the staged documents', `Nothing was changed.${message}`)
        }
        if (mounted.current) {
          setCleared((counts) => new Map(counts).set(scheme, (counts.get(scheme) ?? 0) + 1))
        }
      } catch (error) {
        const message = error instanceof Error ? ` ${messageOf(error)}` : ''
        say('error', 'Couldn’t clear the staged documents', `Nothing was changed.${message}`)
      } finally {
        letGo()
      }
    },
    [clearRelease, hold, letGo, readStaged, toast, writeRecords],
  )

  // Leaving the page while a run is searching or staging asks first (D25), or while drafts are
  // being published or discarded (D125).
  const spendingScheme = [...runs.values()].find((r) => isSpending(r.state))?.scheme ?? holding
  useEffect(() => {
    if (spendingScheme === null) return undefined
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Older browsers ask only when this is set.
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [spendingScheme])

  const holder = useMemo<SchemeRunHolder>(
    () => ({
      runs,
      spending: spendingScheme,
      settlingDrafts,
      autoTag,
      settings,
      settingsLoading: loading,
      recheckSettings,
      staging,
      canPrepare,
      prepare,
      start,
      cancel,
      apply,
      clear,
      cleared,
      failures,
      undoDrafts,
      publishDrafts,
      clearDrafts,
      restoreDrafts,
    }),
    [
      runs,
      spendingScheme,
      settlingDrafts,
      autoTag,
      settings,
      loading,
      recheckSettings,
      staging,
      canPrepare,
      prepare,
      start,
      cancel,
      apply,
      clear,
      cleared,
      failures,
      undoDrafts,
      publishDrafts,
      clearDrafts,
      restoreDrafts,
    ],
  )
  return <SchemeRunContext.Provider value={holder}>{children}</SchemeRunContext.Provider>
}

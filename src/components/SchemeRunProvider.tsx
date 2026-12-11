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

import {mergeRules, type AutoTagConfig} from '../core/autoTag/config'
import {driveRun, type DriveProgress} from '../core/autoTag/drive'
import type {EmbeddingsSettings} from '../core/autoTag/readiness'
import {lastRunWrite} from '../core/autoTag/recordWrites'
import {
  assembleRun,
  costsNothing,
  planRun,
  type RunInput,
  type RunOutcome,
  type RunPlan,
  type RunResults,
} from '../core/autoTag/run'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import type {ExistingTags, Matches} from '../core/autoTag/selection'
import {tagChanges} from '../core/autoTag/stage'
import {summarizeRun, type RunSummary} from '../core/autoTag/summary'
import type {StageResult, TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

export type {ExistingTags, Matches}

/**
 * What the user chooses before a run. Existing tags and matches are chosen
 * when staging, from the outcome of each (D30).
 */
export type SchemeRunChoices = {
  /** The fields being tagged, by document type. */
  specs: readonly RunFieldSpec[]
  /** Re-derive the floor and bands from this pass, rather than hold them (D12). */
  recalibrate: boolean
}

/**
 * What to apply, and where: both staging choices (D30), and an existing
 * release by id, or a new one by title.
 */
export type ApplyRequest = {
  existingTags: ExistingTags
  matches: Matches
  release: {id: string} | {title: string}
}

/**
 * How applying went. `release` is `null` when nothing changed, so none was
 * created. `skipped` lists the fields the current user couldn't edit (D35).
 * `error` is set when staging stopped before any document, as a refused
 * release does.
 */
export type AppliedResult = {
  existingTags: ExistingTags
  matches: Matches
  release: string | null
  staged: string[]
  failed: StageResult['failed']
  skipped: StageResult['skipped']
  error: unknown
}

/**
 * What a finished run holds: searched, with every field selected under each
 * combination of the staging choices from the same answers (D30), and the
 * counts each would stage. `recordsError` is set when the records couldn't be
 * written: the outcome still stands, but the next run pays again.
 */
type Finished = {
  plan: RunPlan
  spent: number
  outcome: RunOutcome
  summary: RunSummary
  recordsError: unknown
}

/**
 * Where a scheme run stands. `spent` counts every search sent, a failed one
 * included, since it may have been billed.
 */
export type SchemeRunState =
  | {status: 'idle'}
  | {status: 'preparing'}
  /** Planned, within the cap: the estimate is the most it can spend. */
  | {status: 'ready'; plan: RunPlan}
  /** Planned, over the cap: it won't start (D22). */
  | {status: 'refused'; plan: RunPlan; cap: number}
  | {status: 'running'; plan: RunPlan; progress: DriveProgress}
  /**
   * Finished. `applied` is the last time it was applied, or `null`; it can be
   * applied again, since the outcomes stay.
   */
  | ({status: 'done'; applied: AppliedResult | null} & Finished)
  /** Applying: documents staged so far, out of the total. */
  | ({
      status: 'staging'
      existingTags: ExistingTags
      matches: Matches
      release: string
      progress: {done: number; total: number}
    } & Finished)
  /** Stopped by the user between searches. Nothing was written (D24). */
  | {status: 'canceled'; spent: number}
  /** A read or a search failed. Nothing was written (D24). */
  | {status: 'failed'; spent: number; error: unknown}

/** A scheme's run as the holder has it: whose it is, and where it stands. */
export type HeldRun = {scheme: string; perspective: TaxonomyPerspective; state: SchemeRunState}

/** What `SchemeRunProvider` gives `useSchemeRun`. */
export type SchemeRunHolder = {
  /** Each scheme's latest run, by scheme (D33). */
  runs: ReadonlyMap<string, HeldRun>
  /** The scheme searching or staging, if any: only one may at a time. */
  spending: string | null
  /** Auto Tag's resolved option: the project's rules and the search cap. */
  autoTag: AutoTagConfig
  /**
   * The dataset's embeddings settings, read once when the Studio loads and
   * shared, so the panel doesn't ask again. `null` when they can't be read.
   */
  settings: EmbeddingsSettings | null
  settingsLoading: boolean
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
}

const searches = (n: number) => `${n} ${n === 1 ? 'search' : 'searches'} spent.`
const documents = (n: number) => `${n} ${n === 1 ? 'document' : 'documents'}`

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
 *   itself as the scheme's most recent run (D30). A canceled or failed run
 *   writes nothing.
 * - **Leaving the page asks first,** with the browser's own dialog, while a run
 *   is searching or staging. Studio's own navigation can't be stopped, which is why the
 *   run is held here (D25).
 * - **A finished run can be applied** under any combination of the staging
 *   choices, existing tags and matches, into an existing release or a new one
 *   (D7, D27, D30), and applied again: the outcome stays. Choices that change
 *   nothing create no release.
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
  const {settings, loading} = port.useEmbeddingsSettings()
  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readRunDocuments = port.useReadRunDocuments()
  const readRecords = port.useReadRecords()
  const forwardSearch = port.useForwardSearch()
  const chunkSearch = port.useChunkSearch()
  const writeRecords = port.useWriteRecords()
  const stageToRelease = port.useStageToRelease()

  const [runs, setRuns] = useState<ReadonlyMap<string, HeldRun>>(() => new Map())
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

  const config = autoTag.enabled ? autoTag : null
  const canPrepare = config !== null && !loading

  // A run assembled from its answers: every combination of the staging choices, from the
  // same scores, at no cost (D30). The fields are kept for staging.
  const assemble = useCallback(
    (
      scheme: string,
      ready: Pick<Prepared, 'input' | 'plan' | 'specs'>,
      results: RunResults,
      now: string = new Date().toISOString(),
    ) => {
      try {
        const outcome = assembleRun({...ready.input, now}, ready.plan, results)
        const summary = summarizeRun(outcome, {
          candidates: ready.plan.candidates,
          rules: ready.input.rules,
        })
        finishedSpecs.current.set(scheme, ready.specs)
        return {plan: ready.plan, outcome, summary}
      } catch (error) {
        return {error}
      }
    },
    [],
  )

  const prepare = useCallback(
    async (
      scheme: string,
      perspective: TaxonomyPerspective,
      choices: SchemeRunChoices,
    ): Promise<void> => {
      if (!config || loading) return
      if (spending.current?.scheme === scheme) return
      const token = {}
      preparing.current.set(scheme, token)
      const newest = () => preparing.current.get(scheme) === token
      prepared.current.delete(scheme)
      update({scheme, perspective, state: {status: 'preparing'}})
      try {
        const concepts = await readSchemeConcepts({scheme, perspective})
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
          documents,
          records: records.concepts,
          calibration: schemeRecord?.calibration ?? null,
          rules: mergeRules(config.rules, schemeRecord?.rules),
          recalibrate: choices.recalibrate,
          cap: config.searchCap,
        }
        const plan = planRun(input)
        if (!newest()) return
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
                ? {status: 'failed', spent: 0, error: finished.error}
                : {status: 'done', ...finished, spent: 0, recordsError: null, applied: null},
          })
          return
        }
        prepared.current.set(scheme, {perspective, input, plan, specs: choices.specs})
        update({
          scheme,
          perspective,
          state: plan.overCap
            ? {status: 'refused', plan, cap: config.searchCap}
            : {status: 'ready', plan},
        })
      } catch (error) {
        if (newest()) update({scheme, perspective, state: {status: 'failed', spent: 0, error}})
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

  const announce = useCallback(
    (state: SchemeRunState) => {
      if (!mounted.current) return
      if (state.status === 'done') {
        toast.push(
          state.recordsError
            ? {
                status: 'warning',
                title: 'Auto Tag run finished, but its scores weren’t saved',
                description: `${searches(state.spent)} The next run will search again.`,
                closable: true,
              }
            : {
                status: 'success',
                title: 'Auto Tag run finished',
                description: searches(state.spent),
                closable: true,
              },
        )
      } else if (state.status === 'canceled' || state.status === 'failed') {
        toast.push({
          status: state.status === 'canceled' ? 'info' : 'error',
          title: state.status === 'canceled' ? 'Auto Tag run canceled' : 'Auto Tag run failed',
          description: `${searches(state.spent)} Nothing was saved.`,
          closable: true,
        })
      }
    },
    [toast],
  )

  const start = useCallback(
    async (scheme: string): Promise<void> => {
      const ready = prepared.current.get(scheme)
      if (!ready || ready.plan.overCap || spending.current) return
      prepared.current.delete(scheme)
      const {perspective, input, plan, specs} = ready
      const controller = new AbortController()
      spending.current = {scheme, controller}
      const end = (state: SchemeRunState) => {
        update({scheme, perspective, state})
        announce(state)
      }
      update({
        scheme,
        perspective,
        state: {status: 'running', plan, progress: {spent: 0, estimate: plan.estimate}},
      })
      try {
        const driven = await driveRun(
          input,
          plan,
          {
            forward: (request) => forwardSearch({...request, perspective}),
            chunk: ({text, concepts}) => chunkSearch({text, concepts, perspective}),
          },
          {
            signal: controller.signal,
            onProgress: (progress) => {
              if (!controller.signal.aborted) {
                update({scheme, perspective, state: {status: 'running', plan, progress}})
              }
            },
          },
        )
        if (driven.status === 'aborted') {
          end({status: 'canceled', spent: driven.spent})
          return
        }
        if (driven.status === 'failed') {
          end({status: 'failed', spent: driven.spent, error: driven.error})
          return
        }
        const now = new Date().toISOString()
        const finished = assemble(scheme, ready, driven.results, now)
        if ('error' in finished) {
          end({status: 'failed', spent: driven.spent, error: finished.error})
          return
        }
        const {outcome} = finished
        // Records hold scores, which don't depend on the choices: written once. The run is
        // kept as the most recent in the same transaction, so the two land together (D30).
        const mutations = [
          ...outcome.mutations,
          ...lastRunWrite(scheme, {at: now, spent: driven.spent, fields: specs}),
        ]
        let recordsError: unknown = null
        if (mutations.length > 0) {
          try {
            await writeRecords(mutations)
          } catch (error) {
            recordsError = error
          }
        }
        end({status: 'done', ...finished, spent: driven.spent, recordsError, applied: null})
      } finally {
        spending.current = null
      }
    },
    [announce, assemble, chunkSearch, forwardSearch, update, writeRecords],
  )

  const cancel = useCallback((scheme: string) => {
    if (spending.current?.scheme === scheme) spending.current.controller?.abort()
  }, [])

  const announceApplied = useCallback(
    (applied: AppliedResult) => {
      if (!mounted.current) return
      const message = applied.error instanceof Error ? ` ${applied.error.message}` : ''
      if (applied.error) {
        toast.push({
          status: 'error',
          title: 'Couldn’t stage the matches',
          description: `Nothing was staged.${message}`,
          closable: true,
        })
      } else if (applied.release === null) {
        toast.push({
          status: 'info',
          title: 'Nothing to stage',
          description: 'This option changes no documents.',
          closable: true,
        })
      } else if (applied.failed.length > 0 || applied.skipped.length > 0) {
        const parts = [`${documents(applied.staged.length)} staged`]
        if (applied.failed.length > 0) parts.push(`${applied.failed.length} failed`)
        if (applied.skipped.length > 0) {
          parts.push(`${applied.skipped.length} with read-only fields skipped`)
        }
        toast.push({
          status: 'warning',
          title: 'Matches partly staged',
          description: `${parts.join(', ')}.`,
          closable: true,
        })
      } else {
        toast.push({
          status: 'success',
          title: 'Matches staged',
          description: `${documents(applied.staged.length)} staged.`,
          closable: true,
        })
      }
    },
    [toast],
  )

  const apply = useCallback(
    async (scheme: string, request: ApplyRequest): Promise<void> => {
      const held = current.current.get(scheme)
      if (!held || held.state.status !== 'done' || spending.current) return
      const specs = finishedSpecs.current.get(scheme)
      if (!specs) return
      const {perspective} = held
      const {applied: _previous, status: _status, ...finished} = held.state
      const {existingTags, matches} = request
      const changes = tagChanges(finished.outcome.selections[existingTags][matches])
      const existing = 'id' in request.release ? request.release.id : null
      const finish = (applied: AppliedResult) => {
        update({scheme, perspective, state: {status: 'done', ...finished, applied}})
        announceApplied(applied)
      }
      if (changes.length === 0) {
        finish({
          existingTags,
          matches,
          release: existing,
          staged: [],
          failed: [],
          skipped: [],
          error: null,
        })
        return
      }
      const release = existing ?? newReleaseId()
      spending.current = {scheme, controller: null}
      const staging = (done: number) =>
        update({
          scheme,
          perspective,
          state: {
            status: 'staging',
            ...finished,
            existingTags,
            matches,
            release,
            progress: {done, total: changes.length},
          },
        })
      staging(0)
      try {
        const result = await stageToRelease({
          release,
          create: 'title' in request.release ? {title: request.release.title} : undefined,
          changes,
          specs,
          onProgress: (done) => staging(done),
        })
        finish({
          existingTags,
          matches,
          release,
          staged: result.staged,
          failed: result.failed,
          skipped: result.skipped,
          error: null,
        })
      } catch (error) {
        finish({existingTags, matches, release, staged: [], failed: [], skipped: [], error})
      } finally {
        spending.current = null
      }
    },
    [announceApplied, stageToRelease, update],
  )

  // Leaving the page while a run is searching or staging asks first (D25).
  const spendingScheme = [...runs.values()].find((r) => isSpending(r.state))?.scheme ?? null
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
      autoTag,
      settings,
      settingsLoading: loading,
      canPrepare,
      prepare,
      start,
      cancel,
      apply,
    }),
    [runs, spendingScheme, autoTag, settings, loading, canPrepare, prepare, start, cancel, apply],
  )
  return <SchemeRunContext.Provider value={holder}>{children}</SchemeRunContext.Provider>
}

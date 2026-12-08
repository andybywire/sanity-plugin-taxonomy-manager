import {useToast} from '@sanity/ui/toast'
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
import {
  assembleRun,
  planRun,
  type RunInput,
  type RunOutcome,
  type RunPlan,
} from '../core/autoTag/run'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import type {SelectionOptions} from '../core/autoTag/selection'
import {summarizeRun, type RunSummary} from '../core/autoTag/summary'
import type {TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

/** What the user chooses before a run. */
export type SchemeRunChoices = {
  /** The fields being tagged, by document type. */
  specs: readonly RunFieldSpec[]
  /** Re-derive the floor and bands from this pass, rather than hold them (D12). */
  recalibrate: boolean
  /**
   * Whether existing tags can be replaced, for every field (D13). Matches are
   * chosen when staging, from the outcome of each (D26).
   */
  existingTags: SelectionOptions['existingTags']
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
   * Searched, and assembled once per matches option from the same answers
   * (D26), with the counts each would apply. `recordsError` is set when the
   * records couldn't be written: the outcomes still stand, but the next run
   * pays again.
   */
  | {
      status: 'done'
      plan: RunPlan
      spent: number
      outcomes: {strong: RunOutcome; all: RunOutcome}
      summary: RunSummary
      recordsError: unknown
    }
  /** Stopped by the user between searches. Nothing was written (D24). */
  | {status: 'canceled'; spent: number}
  /** A read or a search failed. Nothing was written (D24). */
  | {status: 'failed'; spent: number; error: unknown}

/** The run the holder has: whose it is, and where it stands. */
export type HeldRun = {scheme: string; perspective: TaxonomyPerspective; state: SchemeRunState}

/** What `SchemeRunProvider` gives `useSchemeRun`. */
export type SchemeRunHolder = {
  run: HeldRun | null
  /** Auto Tag is on and the embeddings settings have been read. */
  canPrepare: boolean
  prepare: (
    scheme: string,
    perspective: TaxonomyPerspective,
    choices: SchemeRunChoices,
  ) => Promise<void>
  start: (scheme: string) => Promise<void>
  cancel: (scheme: string) => void
}

export const SchemeRunContext = createContext<SchemeRunHolder | null>(null)

/** Preparing or searching: the holder is busy, and no other scheme may prepare. */
export const isActive = (state: SchemeRunState): boolean =>
  state.status === 'preparing' || state.status === 'running'

type Prepared = {
  scheme: string
  perspective: TaxonomyPerspective
  input: RunInput
  plan: RunPlan
  existingTags: SelectionOptions['existingTags']
}

const searches = (n: number) => `${n} ${n === 1 ? 'search' : 'searches'} spent.`

/**
 * #### Scheme Run Provider
 * Holds Auto Tag's scheme run above the panel, so moving around Studio doesn't
 * cancel it (D25). The plugin mounts it around the Studio's layout when Auto
 * Tag is on; `useSchemeRun` reads it for one scheme.
 *
 * - **One run at a time.** While a scheme's run is preparing or searching,
 *   no other scheme may prepare.
 * - **Preparing is free; starting spends.** Searches go one at a time, and
 *   when they finish the run assembles and writes its records before anything
 *   is staged (D24). A canceled or failed run writes nothing.
 * - **Leaving the page asks first,** with the browser's own dialog, while a run
 *   is searching. Studio's own navigation can't be stopped, which is why the
 *   run is held here (D25).
 * - **A toast says when a run ends,** and what it spent. Its wording is a draft
 *   until it's approved with the panel's copy in Figma.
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

  const [run, setRun] = useState<HeldRun | null>(null)
  // The run as callbacks need it, ahead of the next render.
  const current = useRef<HeldRun | null>(null)
  const prepared = useRef<Prepared | null>(null)
  const searching = useRef<AbortController | null>(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      searching.current?.abort()
    }
  }, [])

  const update = useCallback((next: HeldRun) => {
    current.current = next
    if (mounted.current) setRun(next)
  }, [])

  const config = autoTag.enabled ? autoTag : null
  const canPrepare = config !== null && !loading

  const prepare = useCallback(
    async (
      scheme: string,
      perspective: TaxonomyPerspective,
      choices: SchemeRunChoices,
    ): Promise<void> => {
      if (!config || loading) return
      if (current.current && isActive(current.current.state)) return
      prepared.current = null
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
        prepared.current = {scheme, perspective, input, plan, existingTags: choices.existingTags}
        update({
          scheme,
          perspective,
          state: plan.overCap
            ? {status: 'refused', plan, cap: config.searchCap}
            : {status: 'ready', plan},
        })
      } catch (error) {
        update({scheme, perspective, state: {status: 'failed', spent: 0, error}})
      }
    },
    [config, loading, readRecords, readRunDocuments, readSchemeConcepts, settings, update],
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
      const ready = prepared.current
      if (!ready || ready.scheme !== scheme || ready.plan.overCap || searching.current) return
      prepared.current = null
      const {perspective, input, plan, existingTags} = ready
      const controller = new AbortController()
      searching.current = controller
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
        // Both matches options from the same answers: it costs nothing (D26).
        let outcomes: {strong: RunOutcome; all: RunOutcome}
        let summary: RunSummary
        try {
          const now = new Date().toISOString()
          const assemble = (matches: SelectionOptions['matches']) =>
            assembleRun({...input, options: {existingTags, matches}, now}, plan, driven.results)
          outcomes = {strong: assemble('strong'), all: assemble('any')}
          summary = summarizeRun(outcomes, {candidates: plan.candidates, rules: input.rules})
        } catch (error) {
          end({status: 'failed', spent: driven.spent, error})
          return
        }
        // Records hold scores, which don't depend on the option: written once.
        let recordsError: unknown = null
        if (outcomes.all.mutations.length > 0) {
          try {
            await writeRecords(outcomes.all.mutations)
          } catch (error) {
            recordsError = error
          }
        }
        end({status: 'done', plan, spent: driven.spent, outcomes, summary, recordsError})
      } finally {
        searching.current = null
      }
    },
    [announce, chunkSearch, forwardSearch, update, writeRecords],
  )

  const cancel = useCallback((scheme: string) => {
    if (current.current?.scheme === scheme) searching.current?.abort()
  }, [])

  // Leaving the page while a run is searching asks first (D25).
  const isSearching = run?.state.status === 'running'
  useEffect(() => {
    if (!isSearching) return undefined
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Older browsers ask only when this is set.
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [isSearching])

  const holder = useMemo<SchemeRunHolder>(
    () => ({run, canPrepare, prepare, start, cancel}),
    [run, canPrepare, prepare, start, cancel],
  )
  return <SchemeRunContext.Provider value={holder}>{children}</SchemeRunContext.Provider>
}

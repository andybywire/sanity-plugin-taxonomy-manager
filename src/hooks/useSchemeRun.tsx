import {useCallback, useContext, useEffect, useRef, useState} from 'react'

import {TaxonomyConfigContext} from '../context'
import {mergeRules} from '../core/autoTag/config'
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
import type {TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

/** What the user chooses before a run. */
export type SchemeRunChoices = {
  /** The fields being tagged, by document type. */
  specs: readonly RunFieldSpec[]
  /** Re-derive the floor and bands from this pass, rather than hold them (D12). */
  recalibrate: boolean
  /** Existing tags and matches, for every field (D13). */
  options: SelectionOptions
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
   * Searched and assembled. `recordsError` is set when the records couldn't
   * be written: the outcome still stands, but the next run pays again.
   */
  | {status: 'done'; plan: RunPlan; spent: number; outcome: RunOutcome; recordsError: unknown}
  /** Stopped by the user between searches. Nothing was written (D24). */
  | {status: 'canceled'; spent: number}
  /** A read or a search failed. Nothing was written (D24). */
  | {status: 'failed'; spent: number; error: unknown}

type Prepared = {input: RunInput; plan: RunPlan; options: SelectionOptions}

/**
 * #### Use Scheme Run
 * Scenario 2's run, without its panel: the engine (`core/autoTag/run`) driven
 * through the data port (`core/autoTag/drive`), in two steps.
 *
 * - **`prepare(choices)` is free.** It reads the scheme's concepts, the
 *   documents in scope and Auto Tag's records with ordinary queries, and
 *   plans: the estimate, or a refusal over the cap.
 * - **`start()` spends,** from a prepared plan within the cap only. Searches
 *   go one at a time; when they finish, the run assembles and writes its
 *   records before anything is staged, so the spend is kept (D24).
 *   `cancel()` stops it between searches, and then nothing is written.
 *
 * Unmounting cancels a run in progress.
 *
 * @param perspective - which version of each concept and document is read and
 *   scored
 */
export function useSchemeRun({
  scheme,
  perspective,
}: {
  scheme: string
  perspective: TaxonomyPerspective
}) {
  const port = useTaxonomyDataPort()
  const {autoTag} = useContext(TaxonomyConfigContext)
  const {settings, loading} = port.useEmbeddingsSettings()
  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readRunDocuments = port.useReadRunDocuments()
  const readRecords = port.useReadRecords()
  const forwardSearch = port.useForwardSearch()
  const chunkSearch = port.useChunkSearch()
  const writeRecords = port.useWriteRecords()

  const [state, setState] = useState<SchemeRunState>({status: 'idle'})
  const prepared = useRef<Prepared | null>(null)
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])

  const config = autoTag?.enabled ? autoTag : null
  const canPrepare = config !== null && !loading

  const prepare = useCallback(
    async (choices: SchemeRunChoices): Promise<void> => {
      if (!config || loading || running.current) return
      prepared.current = null
      setState({status: 'preparing'})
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
        prepared.current = {input, plan, options: choices.options}
        setState(
          plan.overCap ? {status: 'refused', plan, cap: config.searchCap} : {status: 'ready', plan},
        )
      } catch (error) {
        setState({status: 'failed', spent: 0, error})
      }
    },
    [
      config,
      loading,
      perspective,
      readRecords,
      readRunDocuments,
      readSchemeConcepts,
      scheme,
      settings,
    ],
  )

  const start = useCallback(async (): Promise<void> => {
    const ready = prepared.current
    if (!ready || ready.plan.overCap || running.current) return
    prepared.current = null
    const {input, plan, options} = ready
    const controller = new AbortController()
    running.current = controller
    setState({status: 'running', plan, progress: {spent: 0, estimate: plan.estimate}})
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
            if (!controller.signal.aborted) setState({status: 'running', plan, progress})
          },
        },
      )
      if (driven.status === 'aborted') {
        setState({status: 'canceled', spent: driven.spent})
        return
      }
      if (driven.status === 'failed') {
        setState({status: 'failed', spent: driven.spent, error: driven.error})
        return
      }
      let outcome: RunOutcome
      try {
        outcome = assembleRun(
          {...input, options, now: new Date().toISOString()},
          plan,
          driven.results,
        )
      } catch (error) {
        setState({status: 'failed', spent: driven.spent, error})
        return
      }
      let recordsError: unknown = null
      if (outcome.mutations.length > 0) {
        try {
          await writeRecords(outcome.mutations)
        } catch (error) {
          recordsError = error
        }
      }
      setState({status: 'done', plan, spent: driven.spent, outcome, recordsError})
    } finally {
      running.current = null
    }
  }, [chunkSearch, forwardSearch, perspective, writeRecords])

  const cancel = useCallback(() => running.current?.abort(), [])

  return {state, canPrepare, prepare, start, cancel}
}

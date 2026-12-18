import {useCallback, useEffect, useMemo, useRef, useState} from 'react'

import {isTaggable, type SchemeField} from '../core/autoTag/fields'
import {setupChecklist} from '../core/autoTag/gettingStarted'
import {
  fieldId,
  selectedFields,
  selectionOf,
  toggleField as toggleFieldOf,
  toggleType as toggleTypeOf,
  typeGroups,
  typeState as typeStateOf,
  type FieldRef,
  type PanelSelection,
  type TypeState,
} from '../core/autoTag/panelSelection'
import type {RunChanges} from '../core/autoTag/run'
import {runSpecs} from '../core/autoTag/status'
import type {TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

import {useAutoTagStatus} from './useAutoTagStatus'
import {useSchemeRun, type SchemeRunState} from './useSchemeRun'

/** How long the panel waits after a change before preparing (D33). */
export const PREPARE_DEBOUNCE_MS = 400

/** The plan's changes, while a state carries a plan. */
function changesOf(state: SchemeRunState): RunChanges | null {
  return 'plan' in state ? state.plan.changes : null
}

/**
 * #### Use AutoTag Panel
 * The scheme panel's state (D30, D33, D38): its status, its run, and the
 * selection of fields to stage, joined.
 *
 * - **A run covers every field AutoTag can tag** (#253, D41), whatever is
 *   selected. It's prepared on open, and again when Recalibrate changes,
 *   debounced. What's already prepared isn't prepared again, so a run that
 *   ends doesn't set off another read.
 * - **The selection decides only what's staged and counted.** It starts, once
 *   the status arrives, with every field that can be tagged, and changing it
 *   reads nothing.
 * - **A run that stopped after searching is planned again** (#285): it may
 *   have saved what it finished (#284), and the next plan picks up the rest.
 * - **Getting Started** (#285): the setup checklist from the status, whether
 *   this is the scheme's first run (no calibration held), and whether the user
 *   has dismissed it.
 *
 * @param schemeId - the scheme's `schemeId` field, which the fields' filters name
 * @param debounceMs - how long to wait after a change; tests pass a short one
 */
export function useAutoTagPanel({
  scheme,
  schemeId,
  perspective,
  debounceMs = PREPARE_DEBOUNCE_MS,
}: {
  scheme: string
  schemeId: string
  perspective: TaxonomyPerspective
  debounceMs?: number
}) {
  const status = useAutoTagStatus({scheme, schemeId, perspective})
  const run = useSchemeRun({scheme, perspective})
  const gettingStarted = useTaxonomyDataPort().useGettingStarted()
  const fields = status.status?.fields ?? null

  const [selection, setSelection] = useState<PanelSelection | null>(null)
  const [recalibrate, setRecalibrate] = useState(false)

  useEffect(() => {
    if (selection === null && fields) setSelection(selectionOf(fields.filter(isTaggable)))
  }, [selection, fields])

  const selected = useMemo(
    () => (selection && fields ? selectedFields(selection, fields) : []),
    [selection, fields],
  )
  // Every field AutoTag can tag, whatever is selected (#253, D41).
  const specs = useMemo(() => (fields ? runSpecs(fields) : []), [fields])
  // A run that stopped after searching may have saved what it finished (#284): plan again.
  const stopped =
    (run.state.status === 'canceled' || run.state.status === 'failed') && run.state.spent > 0
      ? run.state
      : null
  const lastStop = useRef(stopped)
  const [stops, setStops] = useState(0)
  useEffect(() => {
    if (!stopped || stopped === lastStop.current) return
    lastStop.current = stopped
    setStops((n) => n + 1)
  }, [stopped])
  const key = JSON.stringify([specs.map(fieldId), recalibrate, stops])
  // The last run that failed after searching, in view until the next starts (#287): planning
  // again replaces its state, and with it the reason.
  const [lastFailure, setLastFailure] = useState<{error: unknown} | null>(null)
  useEffect(() => {
    if (run.state.status === 'failed' && run.state.spent > 0)
      setLastFailure({error: run.state.error})
    else if (run.state.status === 'running') setLastFailure(null)
  }, [run.state])

  const {prepare, canPrepare} = run
  const prepared = useRef<string | null>(null)
  useEffect(() => {
    if (specs.length === 0 || !canPrepare) return undefined
    if (prepared.current === key) return undefined
    const timer = setTimeout(() => {
      prepared.current = key
      void prepare({specs, recalibrate})
    }, debounceMs)
    return () => clearTimeout(timer)
  }, [key, specs, recalibrate, canPrepare, prepare, debounceMs])

  const toggleField = useCallback((field: FieldRef) => {
    setSelection((current) => (current ? toggleFieldOf(current, field) : current))
  }, [])
  const toggleType = useCallback(
    (type: string) => {
      if (!fields) return
      setSelection((current) => (current ? toggleTypeOf(current, fields, type) : current))
    },
    [fields],
  )
  const typeState = useCallback(
    (type: string): TypeState =>
      selection && fields ? typeStateOf(selection, fields, type) : 'none',
    [selection, fields],
  )
  const isSelected = useCallback(
    (field: SchemeField) => Boolean(selection?.has(fieldId(field)) && isTaggable(field)),
    [selection],
  )

  const current = status.status
  const checklist = useMemo(() => (current ? setupChecklist(current) : null), [current])

  return {
    status: status.status,
    /** The setup checklist, once the status is read (#285). */
    checklist,
    /** No calibration is held: the scheme's first run is still to come (#285). */
    firstRun: current !== null && current.calibration === null,
    /** Whether the user dismissed Getting Started, and how to (#285). */
    gettingStarted,
    /** The last run that failed after searching, until the next starts (#287). */
    lastFailure,
    loading: status.loading,
    error: status.error,
    run,
    groups: useMemo(() => (fields ? typeGroups(fields) : []), [fields]),
    /** The plan's changes since the last run, while the run holds a plan. */
    changes: changesOf(run.state),
    /** The fields to stage: every one that can be tagged, to start (D41). */
    selected,
    selectedCount: selected.length,
    isSelected,
    typeState,
    toggleField,
    toggleType,
    recalibrate,
    setRecalibrate,
  }
}

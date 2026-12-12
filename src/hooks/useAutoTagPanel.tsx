import {useCallback, useEffect, useMemo, useRef, useState} from 'react'

import {isTaggable, type SchemeField} from '../core/autoTag/fields'
import {
  fieldId,
  sameSelection,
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
import {initialSelection, lastRunSelection, runSpecs} from '../core/autoTag/status'
import type {TaxonomyPerspective} from '../core/ports'

import {useAutoTagStatus} from './useAutoTagStatus'
import {useSchemeRun, type SchemeRunState} from './useSchemeRun'

/** How long the panel waits after a selection change before preparing it (D33). */
export const PREPARE_DEBOUNCE_MS = 400

/** The plan's changes, while a state carries a plan. */
function changesOf(state: SchemeRunState): RunChanges | null {
  return 'plan' in state ? state.plan.changes : null
}

/**
 * #### Use AutoTag Panel
 * The scheme panel's state (D30, D33, D38): its status, its run, and step 1's
 * selection, joined.
 *
 * - **The selection is seeded once,** when the status first arrives: the last
 *   run's fields that can still be tagged, or every field that can be, before
 *   any run.
 * - **It's prepared on open and on each change,** debounced, so a burst of
 *   clicks reads the documents once. A selection already prepared isn't
 *   prepared again, so a run that ends doesn't set off another read. Nothing
 *   is prepared with nothing selected.
 * - **"Reset to the most recent run"** restores the last run's fields, and is
 *   offered only when the selection differs from them.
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
  const fields = status.status?.fields ?? null
  const lastRun = status.status?.lastRun ?? null

  const [selection, setSelection] = useState<PanelSelection | null>(null)
  const [recalibrate, setRecalibrate] = useState(false)

  useEffect(() => {
    if (selection === null && fields) setSelection(selectionOf(initialSelection(fields, lastRun)))
  }, [selection, fields, lastRun])

  const selected = useMemo(
    () => (selection && fields ? selectedFields(selection, fields) : []),
    [selection, fields],
  )
  const specs = useMemo(() => runSpecs(selected), [selected])
  const key = JSON.stringify([selected.map(fieldId), recalibrate])

  const {prepare, canPrepare} = run
  const prepared = useRef<string | null>(null)
  useEffect(() => {
    if (selection === null || specs.length === 0 || !canPrepare) return undefined
    if (prepared.current === key) return undefined
    const timer = setTimeout(() => {
      prepared.current = key
      void prepare({specs, recalibrate})
    }, debounceMs)
    return () => clearTimeout(timer)
  }, [key, selection, specs, recalibrate, canPrepare, prepare, debounceMs])

  const lastRunFields = useMemo(
    () => (fields && lastRun ? selectionOf(lastRunSelection(fields, lastRun).selected) : null),
    [fields, lastRun],
  )
  const canReset = Boolean(selection && lastRunFields && !sameSelection(selection, lastRunFields))
  const reset = useCallback(() => {
    if (lastRunFields) setSelection(lastRunFields)
  }, [lastRunFields])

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

  return {
    status: status.status,
    loading: status.loading,
    error: status.error,
    run,
    groups: useMemo(() => (fields ? typeGroups(fields) : []), [fields]),
    /** The plan's changes since the last run, while the run holds a plan. */
    changes: changesOf(run.state),
    selectedCount: selected.length,
    isSelected,
    typeState,
    toggleField,
    toggleType,
    canReset,
    reset,
    recalibrate,
    setRecalibrate,
  }
}

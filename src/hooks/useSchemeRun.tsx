import {useCallback, useContext} from 'react'

import {
  isSpending,
  SchemeRunContext,
  type ApplyRequest,
  type SchemeRunChoices,
  type SchemeRunState,
} from '../components/SchemeRunProvider'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import type {TaxonomyPerspective} from '../core/ports'

export type {
  ApplyRequest,
  AppliedResult,
  ExistingTags,
  Matches,
  Precision,
  SchemeRunChoices,
  SchemeRunState,
  DraftsSettled,
  SelectionSettings,
  Thresholds,
} from '../components/SchemeRunProvider'

const IDLE: SchemeRunState = {status: 'idle'}

/**
 * #### Use Scheme Run
 * One scheme's view of the run `SchemeRunProvider` holds above the panel
 * (D25), so a panel that goes away and comes back finds the run where it is.
 *
 * - **`prepare(choices)` is free.** It reads with ordinary queries and plans:
 *   the estimate, or a refusal over the cap. A plan that costs nothing
 *   finishes there, rebuilt from stored scores (D33). The panel calls it on
 *   open and when its selection changes; the newest call wins.
 * - **`start()` spends,** from a prepared plan within the cap only, and
 *   `cancel()` stops it between searches, saving the rounds it finished
 *   (#284).
 * - **`apply(request)`** stages a finished run's tags under the panel's
 *   settings and thresholds into a new release (D7, D27, D46). It refuses while
 *   the release the scheme last staged into is open (D36), and settings the
 *   rules refuse stage nothing.
 * - **`clear()`** archives and deletes that release, if it's active, and clears
 *   its record (D36).
 * - **`undo()`** and **`publish()`** settle what staging to drafts recorded
 *   (#272): undo puts back what AutoTag changed, and publish publishes the
 *   drafts it made, each where nobody has edited them since.
 * - **`busy`** names another scheme that is searching or staging. While it
 *   is, this scheme can prepare, and rebuild for free, but not start or stage:
 *   one scheme spends at a time (D33).
 * - **`canPrepare`** is false while this scheme itself is searching or
 *   staging, or its drafts are being published, discarded or put back, which
 *   **`settling`** says (D125).
 * - **A plan or a finished run is its perspective's** (D124): in another, there's
 *   none until it's prepared again.
 * - **`staging`** says where runs are staged: a release where releases are
 *   available, drafts otherwise (#270); `null` while that's being read.
 *
 * @param perspective - which version of each concept and document is read and
 *   scored
 * @throws Error outside `SchemeRunProvider`, which the plugin mounts around the
 *   Studio when Auto Tag is on
 */
export function useSchemeRun({
  scheme,
  perspective,
}: {
  scheme: string
  perspective: TaxonomyPerspective
}) {
  const holder = useContext(SchemeRunContext)
  if (!holder) {
    throw new Error(
      '[autoTag] useSchemeRun needs the SchemeRunProvider the plugin mounts around the Studio',
    )
  }
  const {
    runs,
    spending,
    settlingDrafts,
    staging,
    canPrepare,
    prepare: prepareRun,
    start: startRun,
    cancel: cancelRun,
    apply: applyRun,
    clear: clearRun,
    undoDrafts,
    publishDrafts,
    clearDrafts: clearDraftsOf,
    restoreDrafts: restoreDraftsOf,
    failures,
    settings,
  } = holder
  const run = runs.get(scheme)
  // One planned or finished in another perspective is of other versions (D124). One still searching
  // or staging is shown whatever the view: it has to be possible to stop.
  const held = run && (run.perspective === perspective || isSpending(run.state)) ? run : undefined
  const busy = spending !== null && spending !== scheme ? {scheme: spending} : null
  const own = spending === scheme

  const prepare = useCallback(
    (choices: SchemeRunChoices) => prepareRun(scheme, perspective, choices),
    [prepareRun, scheme, perspective],
  )
  const start = useCallback(() => startRun(scheme), [startRun, scheme])
  const cancel = useCallback(() => cancelRun(scheme), [cancelRun, scheme])
  const apply = useCallback(
    (request: ApplyRequest) => applyRun(scheme, request),
    [applyRun, scheme],
  )
  const clear = useCallback(() => clearRun(scheme), [clearRun, scheme])
  const undo = useCallback(() => undoDrafts(scheme), [undoDrafts, scheme])
  const publish = useCallback(() => publishDrafts(scheme), [publishDrafts, scheme])
  const clearDrafts = useCallback(() => clearDraftsOf(scheme), [clearDraftsOf, scheme])
  const restoreDrafts = useCallback(
    (specs: readonly RunFieldSpec[]) => restoreDraftsOf(scheme, specs),
    [restoreDraftsOf, scheme],
  )

  return {
    state: held?.state ?? IDLE,
    /** The last run that failed after searching, until the next starts (#290). */
    lastFailure: failures.get(scheme) ?? null,
    /**
     * The projection a plan reads its documents through (#291): when a re-read
     * changes it, the plan held was read through another.
     */
    projection: settings?.projection ?? null,
    busy,
    settling: own && !(held && (isSpending(held.state) || held.state.status === 'preparing')),
    /** This scheme's drafts being published or discarded, and how far it's got (D129). */
    settlingDrafts: settlingDrafts?.scheme === scheme ? settlingDrafts : null,
    staging,
    canPrepare: canPrepare && !own,
    prepare,
    start,
    cancel,
    apply,
    clear,
    undo,
    publish,
    clearDrafts,
    restoreDrafts,
  }
}

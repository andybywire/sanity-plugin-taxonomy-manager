import {useCallback, useContext} from 'react'

import {
  isActive,
  SchemeRunContext,
  type ApplyRequest,
  type SchemeRunChoices,
  type SchemeRunState,
} from '../components/SchemeRunProvider'
import type {TaxonomyPerspective} from '../core/ports'

export type {
  ApplyRequest,
  AppliedResult,
  ExistingTags,
  Matches,
  SchemeRunChoices,
  SchemeRunState,
} from '../components/SchemeRunProvider'

const IDLE: SchemeRunState = {status: 'idle'}

/**
 * #### Use Scheme Run
 * One scheme's view of the run `SchemeRunProvider` holds above the panel
 * (D25), so a panel that goes away and comes back finds the run where it is.
 *
 * - **`prepare(choices)` is free.** It reads with ordinary queries and plans:
 *   the estimate, or a refusal over the cap.
 * - **`start()` spends,** from a prepared plan within the cap only, and
 *   `cancel()` stops it between searches, writing nothing (D24).
 * - **`apply(request)`** stages a finished run's tags under the chosen existing
 *   tags and matches into a release, existing or new (D7, D27, D30), and can
 *   be called again.
 * - **`busy`** names the other scheme whose run is preparing, searching or
 *   staging.
 *   While it is, this scheme can't prepare: one run at a time.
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
    run,
    canPrepare,
    prepare: prepareRun,
    start: startRun,
    cancel: cancelRun,
    apply: applyRun,
  } = holder
  const busy = run && run.scheme !== scheme && isActive(run.state) ? {scheme: run.scheme} : null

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

  return {
    state: run?.scheme === scheme ? run.state : IDLE,
    busy,
    canPrepare: canPrepare && busy === null,
    prepare,
    start,
    cancel,
    apply,
  }
}

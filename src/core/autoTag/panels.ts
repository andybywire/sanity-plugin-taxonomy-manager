/**
 * #### Panels
 * Which of the scheme's four panels are open (#308, D97): Configuration,
 * Match, Tune and Tag, by the scheme's state when the pane loads, and what the
 * first run opens when it finishes. After that they're the user's to open and
 * close.
 *
 * Pure.
 */

import type {SetupItem} from './gettingStarted'

export type PanelKey = 'configuration' | 'match' | 'tune' | 'tag'

/** Whether each panel is open. */
export type OpenPanels = Readonly<Record<PanelKey, boolean>>

/**
 * #### Configuration Missing
 * Whether a required item is still to do. One that couldn't be read isn't
 * counted: AutoTag can still run (D2), so the panels open as if it were done
 * (Andy, 2026-12-23).
 */
export const configurationMissing = (required: readonly SetupItem[]): boolean =>
  required.some((item) => item.state === 'todo')

/**
 * #### Panels On Load
 *
 * | The scheme | Open |
 * |---|---|
 * | Required configuration missing, calibrated or not | Configuration alone |
 * | Configured, never run | Configuration and Match |
 * | Configured and calibrated | Match, Tune and Tag |
 */
export function panelsOnLoad(scheme: {missing: boolean; calibrated: boolean}): OpenPanels {
  const {missing, calibrated} = scheme
  const ready = calibrated && !missing
  return {configuration: !ready, match: !missing, tune: ready, tag: ready}
}

/** The first run finished: Tune and Tag have something to show. The rest stay as they are. */
export const afterFirstRun = (open: OpenPanels): OpenPanels => ({...open, tune: true, tag: true})

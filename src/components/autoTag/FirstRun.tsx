import {Button, Flex, Stack, Text} from '@sanity/ui'

import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {CostNote, OverCap, RunMessages, RunProgress} from './RunControls'

type Panel = ReturnType<typeof useAutoTagPanel>

/**
 * #### First Run
 * What Getting Started holds before a scheme's first run (#285), from Figma's
 * "Auto Tag — New Use, Happy Path 1" and "2": what stops the run, if anything,
 * its cost, Find matches, and the run's progress while it searches.
 *
 * - **Find matches** is enabled only for a plan within the cap, with nothing
 *   stopping the run (`readinessReport`) and no other scheme searching or
 *   staging (D33). While the run searches it stays, disabled, above the
 *   progress, as Figma draws it.
 * - **The cost** shows once the plan is made: preparing is free (D24), and
 *   the panel prepares on open.
 */
export function FirstRun({panel}: {panel: Panel}) {
  const {run, status} = panel
  const {state, busy} = run
  const problems = status?.readiness.problems ?? []
  const plan = 'plan' in state ? state.plan : null
  const running = state.status === 'running'
  const canStart = state.status === 'ready' && problems.length === 0 && busy === null

  return (
    <Stack gap={5}>
      <RunMessages problems={problems} busy={busy} state={state} failure={panel.lastFailure} />
      {plan ? <CostNote plan={plan} /> : null}
      {state.status === 'refused' ? (
        <OverCap estimate={state.plan.estimate} cap={state.cap} />
      ) : null}
      {state.status === 'preparing' ? (
        <Text size={1} muted>
          Working out what finding matches will cost…
        </Text>
      ) : null}
      <Flex justify="center">
        <Button
          tone="primary"
          text="Find matches"
          fontSize={2}
          padding={3}
          disabled={!canStart}
          onClick={() => void run.start()}
        />
      </Flex>
      {running ? (
        <RunProgress
          title="Finding matches"
          progress={state.progress}
          exact={state.plan.documentPath !== 'shortlist'}
          onCancel={run.cancel}
        />
      ) : null}
    </Stack>
  )
}

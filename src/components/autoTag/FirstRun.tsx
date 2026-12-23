import {Button, Flex, Stack} from '@sanity/ui'
import {useState} from 'react'

import {FIRST_RUN_TITLE} from '../../core/autoTag/match'
import {UNEVALUATED_CONFIRM_TITLE, unevaluatedText} from '../../core/autoTag/published'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {ConfirmRun} from './ConfirmRun'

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
  // Only published concepts are evaluated (#289): a run that leaves some confirms first.
  const unevaluated = status ? unevaluatedText(status.drafts) : null
  const [confirming, setConfirming] = useState(false)

  return (
    <Stack gap={5}>
      <RunMessages
        problems={problems}
        notProjected={status?.readiness.notProjected}
        busy={busy}
        state={state}
        failure={panel.lastFailure}
      />
      {/* The card holds its place while a plan is made, so nothing below it moves (#288). */}
      {plan ||
      state.status === 'preparing' ||
      (state.status === 'idle' && problems.length === 0) ? (
        <CostNote
          title={FIRST_RUN_TITLE}
          plan={plan ?? panel.pending?.plan ?? null}
          updating={panel.replanning}
        />
      ) : null}
      {state.status === 'refused' ? (
        <OverCap estimate={state.plan.estimate} cap={state.cap} />
      ) : null}
      <Flex justify="center">
        <Button
          tone="primary"
          text="Find matches"
          fontSize={2}
          padding={3}
          disabled={!canStart}
          onClick={() => (unevaluated ? setConfirming(true) : void run.start())}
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
      {confirming && unevaluated ? (
        <ConfirmRun
          id="autotag-find-matches"
          title={UNEVALUATED_CONFIRM_TITLE}
          paragraphs={[unevaluated]}
          confirmText="Find matches"
          canConfirm={canStart}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            void run.start()
          }}
        />
      ) : null}
    </Stack>
  )
}

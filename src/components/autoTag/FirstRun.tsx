import {SearchIcon} from '@sanity/icons/Search'
import {Button, Flex, Heading, Stack, Text} from '@sanity/ui'
import {useState} from 'react'

import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import {FIRST_RUN_TITLE} from '../../core/autoTag/match'
import {raisedText} from '../../core/autoTag/runText'
import {UNEVALUATED_CONFIRM_TITLE, unevaluatedText} from '../../core/autoTag/published'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {ConfirmRun} from './ConfirmRun'
import {CostNote, RunMessages, RunProgress} from './RunControls'
import {OutLink} from './OutLink'
import {STUDIO_BUTTON} from './studioButton'

type Panel = ReturnType<typeof useAutoTagPanel>

/**
 * #### First Run
 * What Match holds before a scheme's first run (#285, moved here in #308), from
 * Figma's Match, "first run" and "finding matches": what the run does, what
 * stops it, if anything, its cost, its progress while it searches, and Find
 * matches.
 *
 * - **Find matches** is enabled only for a plan within the cap, with nothing
 *   stopping the run (`readinessReport`) and no other scheme searching or
 *   staging (D33). While the run searches it stays, disabled, below the
 *   progress.
 * - **The cost** shows once the plan is made: preparing is free (D24), and
 *   the panel prepares on open.
 */
export function FirstRun({panel}: {panel: Panel}) {
  const {run, status} = panel
  const {state, busy} = run
  const problems = status?.readiness.problems ?? []
  const plan = 'plan' in state ? state.plan : null
  const running = state.status === 'running'
  const canStart =
    state.status === 'ready' && problems.length === 0 && busy === null && !run.settling
  const raisedFrom = panel.pending?.raisedFrom
  // Only published concepts are evaluated (#289): a run that leaves some confirms first.
  const unevaluated = status ? unevaluatedText(status.drafts) : null
  const [confirming, setConfirming] = useState(false)

  return (
    <Stack gap={6}>
      <Stack gap={5}>
        <Stack gap={3}>
          <Heading as="h3" size={0}>
            First Run
          </Heading>
          <Text size={1}>
            To ensure accuracy and reliability of recommendations, the first run of AutoTag
            calibrates your taxonomy to your content collection. Once calibrated, your scheme stats
            will appear here. AutoTag will monitor your schema and content collection and will
            recommend recalibration as needed.
          </Text>
          <OutLink href={AUTO_TAG_DOCS.firstRun} text="Read more about AutoTag calibration" />
        </Stack>
        <RunMessages
          problems={problems}
          notProjected={status?.readiness.notProjected}
          busy={busy}
          state={state}
          failure={panel.lastFailure}
          settling={run.settling}
          onTryAgain={panel.tryAgain}
        />
        {/* The card holds its place while a plan is made, so nothing below it moves (#288). */}
        {plan ||
        state.status === 'preparing' ||
        (state.status === 'idle' && problems.length === 0) ? (
          <CostNote
            title={FIRST_RUN_TITLE}
            plan={plan ?? panel.pending?.plan ?? null}
            cap={panel.overCap}
            updating={panel.replanning}
            raised={raisedFrom === undefined ? null : raisedText(raisedFrom, 'Find matches')}
          />
        ) : null}
        {running ? (
          <RunProgress
            title="Finding matches"
            progress={state.progress}
            exact={state.plan.documentPath !== 'shortlist'}
            onCancel={run.cancel}
          />
        ) : null}
      </Stack>
      <Flex justify="flex-end">
        <Button
          tone="primary"
          icon={SearchIcon}
          text="Find matches"
          {...STUDIO_BUTTON}
          disabled={!canStart}
          onClick={() => (unevaluated ? setConfirming(true) : void run.start())}
        />
      </Flex>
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

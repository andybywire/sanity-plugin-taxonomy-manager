import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {LaunchIcon} from '@sanity/icons/Launch'
import {Box, Button, Card, Flex, Stack, Text, useRootTheme} from '@sanity/ui'
import type {CSSProperties} from 'react'

import {
  costText,
  longRunText,
  problemMessage,
  progressText,
} from '../../core/autoTag/gettingStarted'
import type {ReadinessProblem} from '../../core/autoTag/readiness'
import type {RunPlan} from '../../core/autoTag/run'
import type {SchemeRunState} from '../../hooks/useSchemeRun'

import {AutoTagMessage} from './AutoTagMessage'

/** Where the cost note's link goes: the plans and the searches they include. */
export const PLAN_QUERIES_URL = 'https://www.sanity.io/pricing'

/**
 * #### Use Primary Outline
 * The primary tone's background and border, from the theme, for a card that
 * keeps the default tone's text, links and badges: Figma's Getting Started
 * card draws gray text and a gray progress track on the primary tone's pale
 * blue, where a `tone="primary"` card turns muted text purple and the track
 * blue. In whichever color scheme the Studio is in.
 */
export function usePrimaryOutline(): {background: CSSProperties; border: CSSProperties} {
  const {theme, scheme} = useRootTheme()
  const primary = theme.v2?.color[scheme].primary
  return {
    background: primary ? {backgroundColor: primary.bg, borderColor: primary.border} : {},
    border: primary ? {borderColor: primary.border} : {},
  }
}

/**
 * #### Cost Note
 * What a run will cost, from Figma's "Card" (#308, D97): a card in the primary
 * tone, whose title says what's advised, then the cost, how long a long run may
 * take, and the link to the plans' included searches.
 */
export function CostNote({
  title,
  plan,
  updating = false,
}: {
  /** What's advised. None in a confirmation, whose own title says it. */
  title?: string
  /** `null` while the first plan is made: the card holds its place, saying so. */
  plan: RunPlan | null
  /** A new plan is being made: the last cost shows, dimmed, until it's replaced (#288). */
  updating?: boolean
}) {
  const long = plan ? longRunText(plan.estimate) : null
  return (
    <Card
      border
      radius={2}
      padding={3}
      tone="primary"
      data-testid="cost-note"
      aria-busy={updating || plan === null}
    >
      <Stack gap={3} style={{opacity: updating ? 0.5 : 1, transition: 'opacity 150ms'}}>
        {title ? (
          <Flex align="center" gap={2} paddingLeft={1}>
            <Text size={0}>
              <InfoOutlineIcon />
            </Text>
            <Text size={1} weight="medium">
              {title}
            </Text>
          </Flex>
        ) : null}
        <Stack gap={3} paddingX={title ? 1 : 0}>
          <Text size={1} muted>
            {plan ? costText(plan) : 'Working out what finding matches will cost…'}
          </Text>
          {long ? (
            <Text size={1} muted>
              {long}
            </Text>
          ) : null}
          <Flex align="center" gap={2}>
            <Text size={1} weight="medium">
              <a href={PLAN_QUERIES_URL} target="_blank" rel="noreferrer">
                Included plan queries
              </a>
            </Text>
            <Text size={0}>
              <LaunchIcon />
            </Text>
          </Flex>
        </Stack>
      </Stack>
    </Card>
  )
}

/**
 * #### Run Progress
 * A run's progress, from Figma's Getting Started card (#285): its title, the
 * searches spent of the estimate, Cancel, an 8px bar in the badge colors, and
 * a note with the minutes left and what closing the tab does.
 *
 * @param exact - whether the estimate is exact, or a ceiling (`costText`)
 */
export function RunProgress({
  title,
  progress,
  exact,
  onCancel,
}: {
  title: string
  progress: {spent: number; estimate: number}
  exact: boolean
  onCancel: () => void
}) {
  const {count, note} = progressText(progress, exact)
  const share = progress.estimate > 0 ? Math.min(1, progress.spent / progress.estimate) : 0
  return (
    <Stack gap={3}>
      <Flex align="center" gap={3}>
        <Text size={2} weight="medium">
          {title}
        </Text>
        <Text size={1} muted>
          {count}
        </Text>
        <Box flex={1} />
        <Button mode="bleed" text="Cancel" fontSize={1} padding={3} onClick={onCancel} />
      </Flex>
      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={progress.estimate}
        aria-valuenow={progress.spent}
        style={{
          height: 8,
          borderRadius: 4,
          overflow: 'hidden',
          background: 'var(--card-badge-default-bg-color)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${share * 100}%`,
            borderRadius: 4,
            background: 'var(--card-badge-primary-dot-color)',
          }}
        />
      </div>
      <Text size={1} muted>
        {note}
      </Text>
    </Stack>
  )
}

/**
 * #### Run Messages
 * What keeps a run from starting, wherever its button is (#285, #286): each
 * problem that stops a run, another scheme searching or staging (D33), and a
 * plan that couldn't be made; and why the last run failed, until the next
 * starts (#287).
 */
export function RunMessages({
  problems,
  notProjected = [],
  busy,
  state,
  failure = null,
}: {
  problems: readonly ReadinessProblem[]
  /** The tagged types a projection leaves out, for `types-not-projected` (#290). */
  notProjected?: string[]
  busy: {scheme: string} | null
  state: SchemeRunState
  failure?: {error: unknown} | null
}) {
  return (
    <>
      {failure ? (
        <AutoTagMessage kind="caution" title="The last run failed">
          {failure.error instanceof Error ? failure.error.message : String(failure.error)}
        </AutoTagMessage>
      ) : null}
      {problems.map((problem) => {
        const message = problemMessage(problem, {notProjected})
        return (
          <AutoTagMessage key={problem} kind={message.kind} title={message.title}>
            {message.text}
          </AutoTagMessage>
        )
      })}
      {busy ? (
        <AutoTagMessage kind="info" title="Another scheme is finding matches">
          AutoTag runs one scheme at a time. This one can start once that run finishes.
        </AutoTagMessage>
      ) : null}
      {state.status === 'failed' && state.spent === 0 ? (
        <AutoTagMessage kind="caution" title="AutoTag couldn’t work out this run">
          {state.error instanceof Error ? state.error.message : String(state.error)}
        </AutoTagMessage>
      ) : null}
    </>
  )
}

/** #### Over Cap: a plan refused for spending more than the cap (D22). */
export function OverCap({estimate, cap}: {estimate: number; cap: number}) {
  return (
    <AutoTagMessage kind="caution" title="This run needs more searches than its cap">
      {`It would spend up to ${estimate} searches, and the cap is ${cap}. Raise autoTag.searchCap in the plugin’s options to run it.`}
    </AutoTagMessage>
  )
}

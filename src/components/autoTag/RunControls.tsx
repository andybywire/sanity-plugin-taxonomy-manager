import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useContext, type ReactNode} from 'react'

import {NarrowPaneContext} from '../../context'
import {sentenceOf} from '../../core/autoTag/errorText'
import {OVER_LIMIT_TITLE} from '../../core/autoTag/match'
import {
  costText,
  longRunText,
  overLimitText,
  problemMessage,
  progressText,
} from '../../core/autoTag/runText'
import type {ReadinessProblem} from '../../core/autoTag/readiness'
import type {RunPlan} from '../../core/autoTag/run'
import type {SchemeRunState} from '../../hooks/useSchemeRun'

import {AutoTagMessage} from './AutoTagMessage'
import {OutLink} from './OutLink'
import {STUDIO_BUTTON} from './studioButton'

/** Where the cost note's link goes: the plans and the searches they include. */
export const PLAN_QUERIES_URL = 'https://www.sanity.io/pricing'

/**
 * #### State Card
 * Figma's "Card" (#308, D97): a title beside its icon, and what it says below,
 * set in 4px. Blue, the primary tone, for information; yellow, the caution
 * tone, for `attention`. With no title, as in a
 * confirmation whose own title says it, only the body.
 */
export function StateCard({
  title,
  attention = false,
  children,
  busy,
  'data-testid': testId,
}: {
  title?: string
  attention?: boolean
  children: ReactNode
  busy?: boolean
  'data-testid'?: string
}) {
  return (
    <Card
      border
      radius={2}
      padding={3}
      tone={attention ? 'caution' : 'primary'}
      data-testid={testId}
      aria-busy={busy}
    >
      <Stack gap={3}>
        {title ? (
          <Flex align="center" gap={2} paddingLeft={1}>
            <Text size={0}>{attention ? <WarningOutlineIcon /> : <InfoOutlineIcon />}</Text>
            <Text size={1} weight="medium">
              {title}
            </Text>
          </Flex>
        ) : null}
        <Stack gap={3} paddingX={title ? 1 : 0}>
          {children}
        </Stack>
      </Stack>
    </Card>
  )
}

/**
 * #### Cost Note
 * What a run will cost, from Figma's "Card" (#308, D97): a card in the primary
 * tone, whose title says what's advised, then the cost, how long a long run may
 * take, and the link to the plans' included searches. Over the plugin's cap
 * (D22), it's yellow, and says so in place of what's advised.
 */
export function CostNote({
  title,
  about,
  plan,
  cap = null,
  updating = false,
  raised = null,
}: {
  /** What's advised. None in a confirmation, whose own title says it. */
  title?: string
  /** What the run does, before its cost, where nothing advised it. */
  about?: string
  /** `null` while the first plan is made: the card holds its place, saying so. */
  plan: RunPlan | null
  /** The cap the plan is over, or `null` within it (`overCap`). */
  cap?: number | null
  /** A new plan is being made: the last cost shows, dimmed, until it's replaced (#288). */
  updating?: boolean
  /** That it costs more than the user was told, and what to do (`raisedText`, D123). */
  raised?: string | null
}) {
  const long = plan ? longRunText(plan.estimate) : null
  return (
    <StateCard
      title={cap === null ? title : OVER_LIMIT_TITLE}
      attention={cap !== null}
      busy={updating || plan === null}
      data-testid="cost-note"
    >
      <Stack gap={3} style={{opacity: updating ? 0.5 : 1, transition: 'opacity 150ms'}}>
        {about && cap === null ? (
          <Text size={1} muted>
            {about}
          </Text>
        ) : null}
        <Text size={1} muted>
          {plan ? costText(plan) : 'Working out what finding matches will cost…'}
        </Text>
        {raised && cap === null ? (
          <Text size={1} weight="medium" role="status">
            {raised}
          </Text>
        ) : null}
        {cap === null ? null : (
          <Text size={1} muted>
            {overLimitText(cap)}
          </Text>
        )}
        {long && cap === null ? (
          <Text size={1} muted>
            {long}
          </Text>
        ) : null}
        <OutLink href={PLAN_QUERIES_URL} text="Included plan queries" />
      </Stack>
    </StateCard>
  )
}

/**
 * #### Search Bar
 * How far a search has got: its title, the searches spent of the estimate, and
 * an 8px bar in the badge colors. The scheme panel's {@link RunProgress} and the
 * footer of the tree's dialog (D98) both draw it. In a narrow pane the count goes
 * under the title (D106).
 *
 * @param action - at the right of the title's row
 */
export function SearchBar({
  title,
  count,
  progress,
  action,
}: {
  title: string
  count: string
  progress: {spent: number; estimate: number}
  action?: ReactNode
}) {
  const narrow = useContext(NarrowPaneContext)
  const share = progress.estimate > 0 ? Math.min(1, progress.spent / progress.estimate) : 0
  return (
    <Stack gap={3}>
      <Flex align="center" gap={3}>
        <Flex
          flex={1}
          direction={narrow ? 'column' : 'row'}
          align={narrow ? 'flex-start' : 'center'}
          gap={3}
          data-testid="search-title"
        >
          <Text size={2} weight="medium">
            {title}
          </Text>
          <Text size={1} muted>
            {count}
          </Text>
        </Flex>
        {action}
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
    </Stack>
  )
}

/**
 * #### Run Progress
 * A run's progress, from Figma's "finding matches" (#285): its
 * {@link SearchBar}, with Cancel, and a note with the minutes left and what
 * closing the tab does.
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
  return (
    <Stack gap={3}>
      <SearchBar
        title={title}
        count={count}
        progress={progress}
        action={<Button mode="bleed" text="Cancel" {...STUDIO_BUTTON} onClick={onCancel} />}
      />
      <Text size={1} muted>
        {note}
      </Text>
    </Stack>
  )
}

/**
 * #### Try Again Message
 * Something that couldn't be read, why, and a button to read it again (D126).
 */
export function TryAgainMessage({
  title,
  error,
  onTryAgain,
}: {
  title: string
  error: unknown
  onTryAgain: () => void
}) {
  return (
    <AutoTagMessage kind="caution" title={title}>
      <Flex align="center" justify="space-between" gap={3} wrap="wrap">
        <Text size={1}>{sentenceOf(error)}</Text>
        <Button {...STUDIO_BUTTON} mode="ghost" text="Try again" onClick={onTryAgain} />
      </Flex>
    </AutoTagMessage>
  )
}

/**
 * #### Run Messages
 * What keeps a run from starting, wherever its button is (#285, #286): each
 * problem that stops a run, another scheme's turn (D33), this one's drafts being
 * changed (D125), and a plan that couldn't be made, with a way to try again
 * (D126); and why the last run failed, until the next starts (#287).
 */
export function RunMessages({
  problems,
  notProjected = [],
  busy,
  settling = false,
  state,
  failure = null,
  onTryAgain,
}: {
  problems: readonly ReadinessProblem[]
  /** The tagged types a projection leaves out, for `types-not-projected` (#290). */
  notProjected?: string[]
  busy: {scheme: string} | null
  settling?: boolean
  state: SchemeRunState
  failure?: {error: unknown} | null
  onTryAgain: () => void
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
        <AutoTagMessage kind="info" title="AutoTag is working on another scheme">
          AutoTag works on one scheme at a time. This one can start once that’s finished.
        </AutoTagMessage>
      ) : null}
      {settling ? (
        <AutoTagMessage kind="info" title="AutoTag is updating this scheme’s staged documents">
          You can refresh matches or stage more documents once that’s finished.
        </AutoTagMessage>
      ) : null}
      {state.status === 'failed' && state.spent === 0 ? (
        <TryAgainMessage
          title="AutoTag couldn’t work out this run"
          error={state.error}
          onTryAgain={onTryAgain}
        />
      ) : null}
    </>
  )
}

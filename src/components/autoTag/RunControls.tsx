import {LaunchIcon} from '@sanity/icons/Launch'
import {Box, Button, Card, Flex, Stack, Text, useRootTheme} from '@sanity/ui'
import type {CSSProperties, ReactNode} from 'react'

import {costText, longRunText, progressText} from '../../core/autoTag/gettingStarted'
import type {RunPlan} from '../../core/autoTag/run'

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
 * What a run will cost, from Figma's Getting Started card (#285): a white card
 * with the primary tone's border, the cost in medium weight, how long a long
 * run may take, and the link to the plans' included searches.
 */
export function CostNote({plan, children}: {plan: RunPlan; children?: ReactNode}) {
  const {border} = usePrimaryOutline()
  const long = longRunText(plan.estimate)
  return (
    <Card border radius={2} padding={3} style={border}>
      <Stack gap={3}>
        <Text size={1} weight="medium">
          {costText(plan)}
        </Text>
        {long ? (
          <Text size={1} muted>
            {long}
          </Text>
        ) : null}
        {children}
        <Flex align="center" gap={1}>
          <Text size={1} weight="medium">
            <a href={PLAN_QUERIES_URL} target="_blank" rel="noreferrer">
              Included plan queries
            </a>
          </Text>
          <Text size={0} muted>
            <LaunchIcon />
          </Text>
        </Flex>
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

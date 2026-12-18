import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {RefreshIcon} from '@sanity/icons/Refresh'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {Box, Button, Card, Checkbox, Flex, Heading, Stack, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useId, useMemo, useState, type ReactElement} from 'react'

import {
  matchTiles,
  RECALIBRATE,
  refreshAdvised,
  UP_TO_DATE,
  type MatchTile,
  type TileIcon,
} from '../../core/autoTag/match'
import {UNEVALUATED_CONFIRM_TITLE, unevaluatedText} from '../../core/autoTag/published'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {ConfirmRun} from './ConfirmRun'
import {CostNote, OverCap, RunMessages, RunProgress} from './RunControls'

type Panel = ReturnType<typeof useAutoTagPanel>

/** Each icon in the theme's color Figma draws it in, measured from its assets. */
const ICONS: Record<TileIcon, {icon: ReactElement; color: string; label: string}> = {
  ok: {
    icon: <CheckmarkCircleIcon />,
    color: 'var(--card-badge-positive-fg-color)',
    label: 'Up to date',
  },
  warning: {
    icon: <WarningOutlineIcon />,
    color: 'var(--card-badge-caution-icon-color)',
    label: 'Needs attention',
  },
  refresh: {icon: <RefreshIcon />, color: 'var(--card-muted-fg-color)', label: 'Changed'},
}

/**
 * #### Match Section
 * 1. Match (#286), from Figma's "Auto Tag — New Use, Happy Path 3" to "5":
 * three status tiles, the cost of a refresh it advises, Recalibrate, and
 * Refresh matches.
 *
 * - **A refresh advised** (`refreshAdvised`): the plan's cost in a pale blue
 *   card, and a filled Refresh matches that runs it; the card is the
 *   confirmation.
 * - **Nothing changed:** a text-style Refresh matches, disabled, its tooltip
 *   saying the matches are up to date. With Recalibrate checked it opens a
 *   confirmation with the full pass's cost.
 * - **While it refreshes:** the run's progress below, Refresh disabled, as in
 *   Getting Started.
 *
 * Only after the scheme's first run, which calibrated it.
 */
export function MatchSection({panel}: {panel: Panel}) {
  const {run, status, recalibrate, setRecalibrate} = panel
  const {state, busy} = run
  const [confirming, setConfirming] = useState(false)
  const recalibrateId = useId()

  const changes = 'plan' in state ? state.plan.changes : null
  const outcome = 'outcome' in state ? state.outcome : null
  const tiles = useMemo(
    () => (status ? matchTiles({status, changes, outcome}) : null),
    [status, changes, outcome],
  )
  const problems = status?.readiness.problems ?? []
  // The field rows, and 3. Tag after them, say there's nothing to tag: once is enough.
  const shown = problems.filter((problem) => problem !== 'no-fields')
  // A plan made and not yet run, or the last one while the next is made (#288): a finished run's
  // plan is the one it ran.
  const pending = panel.pending?.plan ?? null
  const advised = pending !== null && refreshAdvised(pending)
  // Only published concepts are evaluated (#289): a run that leaves some confirms first.
  const unevaluated = status ? unevaluatedText(status.drafts) : null
  const running = state.status === 'running'
  const canRun = state.status === 'ready' && problems.length === 0 && busy === null
  const upToDate = !advised && !pending?.calibrate

  if (!tiles) return null

  const refresh = advised ? (
    <Button
      tone="primary"
      text="Refresh matches"
      fontSize={2}
      padding={3}
      disabled={!canRun}
      onClick={() => (unevaluated ? setConfirming(true) : void run.start())}
    />
  ) : (
    <Button
      mode="bleed"
      tone="primary"
      text="Refresh matches"
      fontSize={2}
      padding={3}
      disabled={upToDate || !canRun}
      onClick={() => setConfirming(true)}
    />
  )

  return (
    <Card border radius={2} padding={4} data-testid="match">
      <Stack gap={6}>
        <Stack gap={4}>
          <Heading as="h2" size={1}>
            1. Match
          </Heading>
          <Text size={1} muted>
            AutoTag will score concepts from this scheme to find matching tags for eligible
            documents and fields. AutoTag’s first run will also calibrate its matching algorithm
            based on your document embeddings and concept examples, titles, descriptions, and scope
            notes.
          </Text>
        </Stack>
        <Flex gap={3}>
          <Tile tile={tiles.calibration} />
          <Tile tile={tiles.concepts} />
          <Tile tile={tiles.documents} />
        </Flex>
        <RunMessages
          problems={shown}
          notProjected={status?.readiness.notProjected}
          busy={busy}
          state={state}
          failure={panel.lastFailure}
        />
        {advised && pending ? (
          <CostNote plan={pending} advised updating={panel.replanning} />
        ) : null}
        {state.status === 'refused' ? (
          <OverCap estimate={state.plan.estimate} cap={state.cap} />
        ) : null}
        <Stack gap={5}>
          <Flex align="center" justify="space-between" gap={3}>
            <Flex align="center" gap={3}>
              <Checkbox
                id={recalibrateId}
                checked={recalibrate}
                disabled={running}
                onChange={(event) => setRecalibrate(event.currentTarget.checked)}
              />
              <Text size={2}>
                <label htmlFor={recalibrateId}>Recalibrate scheme</label>
              </Text>
            </Flex>
            {upToDate && !running ? (
              <Tooltip
                content={
                  <Box padding={2}>
                    <Text size={1}>{UP_TO_DATE}</Text>
                  </Box>
                }
                placement="top"
                portal
              >
                {/* A disabled button takes no pointer events: the tooltip needs a wrapper. */}
                <span>{refresh}</span>
              </Tooltip>
            ) : (
              refresh
            )}
          </Flex>
          {running ? (
            <RunProgress
              title="Refreshing matches"
              progress={state.progress}
              exact={state.plan.documentPath !== 'shortlist'}
              onCancel={run.cancel}
            />
          ) : null}
        </Stack>
      </Stack>
      {confirming && pending ? (
        <ConfirmRun
          id="autotag-refresh"
          // A recalibration nobody advised, or a refresh that won't evaluate every concept as it
          // stands, or both: one dialog (#286, #289).
          title={advised ? UNEVALUATED_CONFIRM_TITLE : RECALIBRATE.title}
          paragraphs={[
            ...(advised ? [] : [RECALIBRATE.text]),
            ...(unevaluated ? [unevaluated] : []),
          ]}
          plan={advised ? null : pending}
          confirmText="Refresh matches"
          canConfirm={canRun}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            void run.start()
          }}
        />
      ) : null}
    </Card>
  )
}

/**
 * One status tile, as Figma draws it: its label and icon, its value in
 * semibold, and its note, in a bordered card padded 3. The icon's tooltip says
 * why it shows.
 */
function Tile({tile}: {tile: MatchTile}) {
  const {icon, color, label} = ICONS[tile.icon]
  return (
    <Card
      flex={1}
      border
      radius={2}
      padding={3}
      data-testid={`tile-${tile.label.toLowerCase()}`}
      data-icon={tile.icon}
    >
      <Stack gap={3}>
        <Flex align="center" justify="space-between" gap={2}>
          <Text size={1} muted>
            {tile.label}
          </Text>
          <Tooltip
            content={
              <Stack gap={3} padding={2} style={{maxWidth: 320}}>
                {tile.tooltip.map((note) => (
                  <Stack key={note.title ?? note.text} gap={2}>
                    {note.title ? (
                      <Text size={1} weight="medium">
                        {note.title}
                      </Text>
                    ) : null}
                    <Text size={1}>{note.text}</Text>
                  </Stack>
                ))}
              </Stack>
            }
            placement="top"
            portal
          >
            <Text size={0}>
              <span role="img" aria-label={`${tile.label}: ${label}`} style={{color}}>
                {icon}
              </span>
            </Text>
          </Tooltip>
        </Flex>
        <Text size={2} weight="semibold">
          {tile.value}
        </Text>
        {tile.note ? (
          <Text size={1} muted>
            {tile.note}
          </Text>
        ) : null}
      </Stack>
    </Card>
  )
}

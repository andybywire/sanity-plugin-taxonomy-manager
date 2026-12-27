import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {RefreshIcon} from '@sanity/icons/Refresh'
import {ErrorOutlineIcon} from '@sanity/icons/ErrorOutline'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {Box, Button, Card, Checkbox, Flex, Stack, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useContext, useId, useMemo, useState, type CSSProperties, type ReactElement} from 'react'

import {NarrowPaneContext} from '../../context'
import {
  matchTiles,
  RECALIBRATE,
  RECALIBRATE_TITLE,
  RECALIBRATION_INCLUDED,
  REFRESH_TITLE,
  refreshAdvised,
  UP_TO_DATE,
  type MatchTile,
  type TileIcon,
} from '../../core/autoTag/match'
import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import {raisedText} from '../../core/autoTag/runText'
import {UNEVALUATED_CONFIRM_TITLE, unevaluatedText} from '../../core/autoTag/published'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {CollapsiblePanel} from './CollapsiblePanel'
import {ConfirmRun} from './ConfirmRun'
import {DetailsPopover} from './DetailsPopover'
import {FirstRun} from './FirstRun'
import {InfoLabel} from './InfoLabel'
import {CostNote, RunMessages, RunProgress} from './RunControls'
import {STUDIO_BUTTON} from './studioButton'

type Panel = ReturnType<typeof useAutoTagPanel>

/** Each icon, its color, and what it says of its tile. A refresh is yellow, as a warning is (Andy). */
const ICONS: Record<TileIcon, {icon: ReactElement; color: string; label: string}> = {
  error: {
    icon: <ErrorOutlineIcon />,
    color: 'var(--card-badge-critical-icon-color)',
    label: 'Error',
  },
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
  refresh: {
    icon: <RefreshIcon />,
    color: 'var(--card-badge-caution-icon-color)',
    label: 'Refresh recommended',
  },
}

/**
 * #### Match Section
 * Match (#286, #308), from Figma's "Match": before the scheme's first run, what
 * that run does and its cost (`FirstRun`); after it, how its matches stand and
 * refreshing them ({@link Matches}).
 */
export function MatchSection({panel}: {panel: Panel}) {
  return (
    <CollapsiblePanel
      title="Match"
      open={panel.panels.open.match}
      onToggle={() => panel.panels.toggle('match')}
      data-testid="match"
    >
      <Stack gap={panel.firstRun ? 4 : 5}>
        <Text size={1} muted>
          AutoTag scores concepts from this scheme to find matching tags for eligible documents and
          fields.
        </Text>
        {panel.firstRun ? <FirstRun panel={panel} /> : <Matches panel={panel} />}
      </Stack>
    </CollapsiblePanel>
  )
}

/**
 * #### Matches
 * A calibrated scheme's matches: three status tiles, the cost of a refresh it
 * advises, Recalibrate, and Refresh matches.
 *
 * - **A refresh advised** (`refreshAdvised`): the plan's cost in a blue card
 *   titled for what's advised, and a filled Refresh matches that runs it; the
 *   card is the confirmation.
 * - **What changed** is in the tiles' details, never up front (Andy,
 *   2026-12-23). Refreshing is the user's choice (D94).
 * - **Recalibrating advised** (#303, D95): Recalibrate starts checked, so the
 *   cost shows and Refresh matches runs it. **Included** when a refresh needs
 *   every search a recalibration does: checked, disabled, and saying why.
 * - **Recalibrating asked for** (#312, Andy): checking the box shows the card at
 *   once, with what recalibrating does and then its cost, and Refresh matches
 *   runs it. The card is the confirmation here too.
 * - **Nothing changed:** a text-style Refresh matches, disabled, its tooltip
 *   saying so.
 * - **While it refreshes:** the run's progress above the controls, Refresh
 *   disabled, as in the first run.
 * - **In a narrow pane** (D105) the tiles stack, and Refresh matches goes under
 *   Recalibrate where the two don't fit on a line.
 */
function Matches({panel}: {panel: Panel}) {
  const {run, status, recalibrate, setRecalibrate, changes} = panel
  const {state, busy} = run
  const narrow = useContext(NarrowPaneContext)
  const [confirming, setConfirming] = useState(false)
  const recalibrateId = useId()
  const recalibrateHelpId = useId()

  const outcome = 'outcome' in state ? state.outcome : null
  const blank = ('plan' in state ? state.plan : panel.pending?.plan)?.blank
  const tiles = useMemo(
    () => (status ? matchTiles({status, changes, outcome, blank}) : null),
    [status, changes, outcome, blank],
  )
  const problems = status?.readiness.problems ?? []
  // The field rows, and Tag after them, say there's nothing to tag: once is enough.
  const shown = problems.filter((problem) => problem !== 'no-fields')
  // A plan made and not yet run, or the last one while the next is made (#288): a finished run's
  // plan is the one it ran.
  const pending = panel.pending?.plan ?? null
  const raisedFrom = panel.pending?.raisedFrom
  const advised = pending !== null && refreshAdvised(pending)
  // Recalibrate is checked, advised (#303) or not (#312): its card is the confirmation too. By the
  // box, so the card comes and goes with it, though the plan takes a moment.
  const recalibrating = recalibrate && (pending !== null || panel.costing)
  // Only published concepts are evaluated (#289): a run that leaves some confirms first.
  const unevaluated = status ? unevaluatedText(status.drafts) : null
  const running = state.status === 'running'
  // The refresh's searches are a recalibration's, so it recalibrates whatever the box says (#303).
  const included = Boolean((running ? state.plan : pending)?.calibrationIncluded)
  const canRun =
    state.status === 'ready' &&
    !panel.replanning &&
    problems.length === 0 &&
    busy === null &&
    !run.settling
  const upToDate = !advised && !recalibrating

  if (!tiles) return null

  const refresh = upToDate ? (
    <Button mode="bleed" tone="primary" text="Refresh matches" {...STUDIO_BUTTON} disabled />
  ) : (
    <Button
      tone="primary"
      icon={RefreshIcon}
      text="Refresh matches"
      {...STUDIO_BUTTON}
      disabled={!canRun}
      onClick={() => (unevaluated ? setConfirming(true) : void run.start())}
    />
  )
  // What the card says: a recalibration advised, then a refresh, then one only asked for.
  const card =
    recalibrating && panel.recalibrationAdvised
      ? {title: RECALIBRATE_TITLE}
      : advised
        ? {title: REFRESH_TITLE}
        : {title: RECALIBRATE.title, about: RECALIBRATE.text}

  return (
    <>
      <Stack gap={6}>
        <Stack gap={5}>
          <Flex direction={narrow ? 'column' : 'row'} gap={3} data-testid="match-tiles">
            <Tile tile={tiles.calibration} docs={AUTO_TAG_DOCS.current} />
            <Tile tile={tiles.concepts} docs={AUTO_TAG_DOCS.weak} />
            <Tile tile={tiles.documents} docs={AUTO_TAG_DOCS.current} />
          </Flex>
          <RunMessages
            problems={shown}
            notProjected={status?.readiness.notProjected}
            busy={busy}
            state={state}
            failure={panel.lastFailure}
            settling={run.settling}
            onTryAgain={panel.tryAgain}
          />
          {upToDate ? null : (
            <CostNote
              {...card}
              plan={pending}
              cap={panel.overCap}
              updating={panel.replanning}
              raised={raisedFrom === undefined ? null : raisedText(raisedFrom, 'Refresh matches')}
            />
          )}
          {running ? (
            <RunProgress
              title="Refreshing matches"
              progress={state.progress}
              exact={state.plan.documentPath !== 'shortlist'}
              onCancel={run.cancel}
            />
          ) : null}
        </Stack>
        <Flex align="center" justify="space-between" gap={4} wrap="wrap">
          <Flex align="center" gap={3}>
            <Checkbox
              id={recalibrateId}
              checked={recalibrate || included}
              disabled={running || included}
              aria-describedby={recalibrateHelpId}
              onChange={(event) => setRecalibrate(event.currentTarget.checked)}
            />
            <Text size={1}>
              <InfoLabel
                htmlFor={recalibrateId}
                helpId={recalibrateHelpId}
                help={included ? RECALIBRATION_INCLUDED : RECALIBRATE.text}
              >
                Recalibrate scheme
              </InfoLabel>
            </Text>
          </Flex>
          {/* At the right on a line of its own too, as the panel's other actions are. */}
          <Box flex="none" style={{marginLeft: 'auto'}}>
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
          </Box>
        </Flex>
      </Stack>
      {confirming && pending && unevaluated ? (
        <ConfirmRun
          id="autotag-refresh"
          // A run that won't evaluate every concept as it stands (#289). Its cost is in the card.
          title={UNEVALUATED_CONFIRM_TITLE}
          paragraphs={[unevaluated]}
          confirmText="Refresh matches"
          canConfirm={canRun}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            void run.start()
          }}
        />
      ) : null}
    </>
  )
}

/**
 * One status tile, as Figma draws it: its label and icon, its value in
 * semibold, and its note, in a bordered card padded 3. The whole tile opens
 * its details below it (#308, D97, Andy), which say why its icon shows and link
 * to the docs.
 */
function Tile({tile, docs}: {tile: MatchTile; docs: string}) {
  const {icon, color, label} = ICONS[tile.icon]
  const iconStyle: CSSProperties & Record<'--card-icon-color', string> = {
    '--card-icon-color': color,
  }
  return (
    // A Card drawn as a button takes the selectable palette, whose border is invisible: this one
    // draws the tile's.
    <Card flex={1} border radius={2}>
      <DetailsPopover
        label={tile.label}
        opens="below"
        link={{href: docs, text: 'AutoTag docs'}}
        messages={tile.messages.map((message) => ({
          ...message,
          icon: ICONS[message.icon].icon,
          color: ICONS[message.icon].color,
        }))}
      >
        {(trigger) => (
          <Card
            {...trigger}
            as="button"
            type="button"
            radius={2}
            padding={3}
            style={{cursor: 'pointer', textAlign: 'left', width: '100%', height: '100%'}}
            aria-label={`${tile.label}: ${tile.value}${tile.note ? `, ${tile.note}` : ''}. ${label}`}
            data-testid={`tile-${tile.label.toLowerCase()}`}
            data-icon={tile.icon}
          >
            <Stack gap={3}>
              <Flex align="center" justify="space-between" gap={2}>
                <Text size={1} muted>
                  {tile.label}
                </Text>
                <Text size={1} style={iconStyle}>
                  {icon}
                </Text>
              </Flex>
              <Text size={2} weight="semibold">
                {tile.value}
              </Text>
              {/* Its line keeps its place before the first plan says what changed (#312). */}
              <Text size={1} muted data-testid="tile-note">
                {tile.note ?? '\u00a0'}
              </Text>
            </Stack>
          </Card>
        )}
      </DetailsPopover>
    </Card>
  )
}

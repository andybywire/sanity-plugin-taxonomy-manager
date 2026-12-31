import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {ClockIcon} from '@sanity/icons/Clock'
import {DatabaseIcon} from '@sanity/icons/Database'
import {ErrorOutlineIcon} from '@sanity/icons/ErrorOutline'
import {FilterIcon} from '@sanity/icons/Filter'
import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {RefreshIcon} from '@sanity/icons/Refresh'
import {SearchIcon} from '@sanity/icons/Search'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {Box, Button, Flex, Stack, Text} from '@sanity/ui'
import {useContext, type CSSProperties} from 'react'

import {NarrowPaneContext} from '../../context'
import {
  documentFooter,
  footerAnnouncement,
  type FooterButton,
  type FooterLine,
} from '../../core/autoTag/documentFooter'
import type {FooterDetails} from '../../core/autoTag/documentSetup'
import {matchCount} from '../../core/autoTag/matchChips'

import {DetailsPopover, iconColor} from './DetailsPopover'
import {DocumentSearchContext} from './DocumentSearch'
import {SearchBar} from './RunControls'
import {STUDIO_BUTTON} from './studioButton'

const LINE_ICONS = {
  info: <InfoOutlineIcon />,
  warning: <WarningOutlineIcon />,
  error: <ErrorOutlineIcon />,
  check: <CheckmarkCircleIcon />,
}
/** Muted where there's none. */
const LINE_COLORS: Partial<Record<FooterLine['icon'], string>> = {
  warning: 'var(--card-badge-caution-icon-color)',
  error: 'var(--card-badge-critical-icon-color)',
}
const BUTTON_ICONS = {
  search: SearchIcon,
  clock: ClockIcon,
  filter: FilterIcon,
  refresh: RefreshIcon,
  save: DatabaseIcon,
}

const HIDDEN: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
}

/**
 * #### Document Search Footer
 * AutoTag at the foot of the tree's dialog (D98): what finding or refining the
 * document's matches costs, and the button that does it; or how far a search
 * has got. `core/autoTag/documentFooter` words every state.
 *
 * It's the `Dialog`'s `footer`, outside the part that scrolls, and draws the
 * search `DocumentSearch` holds around the dialog. In a narrow dialog (D107) the
 * button goes under its line, at the right.
 */
export function DocumentSearchFooter() {
  const search = useContext(DocumentSearchContext)
  const narrow = useContext(NarrowPaneContext)
  if (!search) return null
  const {matches, run, cancel, save, saveError, saving} = search
  const footer = documentFooter({
    action: search.action,
    busy: search.busy,
    calibrated: search.calibrated,
    matches,
    unavailable: search.unavailable,
    noConcepts: search.noConcepts,
    contentTitles: search.contentTitles,
    failed: search.error,
    notSaved: saveError && {...saveError, saving},
    olderText: search.olderText,
  })
  return (
    <Box
      data-testid="document-search"
      paddingX={4}
      paddingTop={footer.kind === 'searching' ? 5 : footer.kind === 'line' ? 3 : 4}
      paddingBottom={footer.kind === 'line' ? 3 : 4}
      style={{borderTop: '1px solid var(--card-border-color)'}}
    >
      {footer.kind === 'searching' ? (
        <Stack gap={5}>
          <SearchBar title={footer.title} count={footer.count} progress={footer.progress} />
          <Flex align="center" justify="space-between" gap={3}>
            <Button {...STUDIO_BUTTON} mode="bleed" text="Cancel" onClick={cancel} />
            <ActionButton button={footer.button} onClick={run} />
          </Flex>
        </Stack>
      ) : footer.kind === 'line' ? (
        <Line line={footer.line} />
      ) : (
        <Flex
          direction={narrow ? 'column' : 'row'}
          align={narrow ? 'stretch' : 'center'}
          gap={narrow ? 4 : 5}
          data-testid="document-search-action"
        >
          {footer.line || !narrow ? (
            <Box flex={narrow ? undefined : 1}>
              {footer.line ? <Line line={footer.line} /> : null}
            </Box>
          ) : null}
          <Flex flex="none" justify="flex-end">
            <ActionButton button={footer.button} onClick={footer.button.saves ? save : run} />
          </Flex>
        </Flex>
      )}
      <div role="status" style={HIDDEN}>
        {footerAnnouncement(footer, matchCount(matches))}
      </div>
    </Box>
  )
}

/**
 * A line of text beside its icon, which stays with the first line when the text
 * wraps. A `Text` trims its own box to the letters' height, icon and all, so the
 * icon gets the 17px box Figma gives it, and the text sits 4px down to meet it.
 */
function Line({line}: {line: FooterLine}) {
  return (
    <Flex align="flex-start" gap={1}>
      <Flex align="center" justify="center" flex="none" style={{width: 17, height: 17}}>
        {line.details ? (
          <LineDetails line={line} details={line.details} />
        ) : (
          <Text size={0} aria-hidden style={lineColor(line)}>
            {LINE_ICONS[line.icon]}
          </Text>
        )}
      </Flex>
      <Box flex={1} paddingTop={1}>
        {/* Two even lines, which is close to a sentence on each, as Figma has them. */}
        <Text size={1} style={{textWrap: 'balance'}}>
          {line.text}
        </Text>
      </Box>
    </Flex>
  )
}

const lineColor = ({icon}: FooterLine) => {
  const color = LINE_COLORS[icon]
  return color ? iconColor(color) : undefined
}

/** The line's icon as the button that opens its details, over the same 17px box. */
function LineDetails({line, details}: {line: FooterLine; details: FooterDetails}) {
  return (
    <DetailsPopover
      label={details[0].title}
      messages={details.map((message) => ({
        ...message,
        icon: LINE_ICONS[line.icon],
        color: LINE_COLORS[line.icon],
      }))}
      opens="above"
    >
      {(trigger) => (
        <Button
          {...trigger}
          mode="bleed"
          fontSize={0}
          padding={2}
          icon={LINE_ICONS[line.icon]}
          aria-label="Details"
          style={{...lineColor(line), flex: 'none'}}
        />
      )}
    </DetailsPopover>
  )
}

function ActionButton({button, onClick}: {button: FooterButton; onClick: () => void}) {
  return (
    <Button
      icon={BUTTON_ICONS[button.icon]}
      text={button.text}
      aria-label={button.name}
      {...STUDIO_BUTTON}
      disabled={button.disabled}
      onClick={onClick}
      // The countdown's digits are one width, so the button doesn't shift each second.
      style={{flex: 'none', fontVariantNumeric: 'tabular-nums'}}
    />
  )
}

import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {ClockIcon} from '@sanity/icons/Clock'
import {FilterIcon} from '@sanity/icons/Filter'
import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {RefreshIcon} from '@sanity/icons/Refresh'
import {SearchIcon} from '@sanity/icons/Search'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {Box, Button, Flex, Stack, Text} from '@sanity/ui'
import {useContext, type CSSProperties} from 'react'

import {
  documentFooter,
  footerAnnouncement,
  type FooterButton,
  type FooterLine,
} from '../../core/autoTag/documentFooter'
import {matchCount} from '../../core/autoTag/matchChips'

import {iconColor} from './DetailsPopover'
import {DocumentSearchContext} from './DocumentSearch'
import {SearchBar} from './RunControls'

const LINE_ICONS = {
  info: <InfoOutlineIcon />,
  warning: <WarningOutlineIcon />,
  check: <CheckmarkCircleIcon />,
}
const BUTTON_ICONS = {
  search: SearchIcon,
  clock: ClockIcon,
  filter: FilterIcon,
  refresh: RefreshIcon,
}

/** The size of the buttons in Studio's own chrome, such as Publish: 25px tall (Andy, 2026-12-24). */
const STUDIO_BUTTON = {fontSize: 1, padding: 2, gap: 2} as const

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
 * search `DocumentSearch` holds around the dialog.
 */
export function DocumentSearchFooter() {
  const search = useContext(DocumentSearchContext)
  if (!search) return null
  const {action, busy, calibrated, readError, matches, run, cancel} = search
  const footer = documentFooter({
    action,
    busy,
    calibrated,
    matches,
    unavailable: readError !== null,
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
        <Flex align="center" gap={5}>
          <Box flex={1}>{footer.line ? <Line line={footer.line} /> : null}</Box>
          <ActionButton button={footer.button} onClick={run} />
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
        <Text
          size={0}
          aria-hidden
          style={
            line.icon === 'warning' ? iconColor('var(--card-badge-caution-icon-color)') : undefined
          }
        >
          {LINE_ICONS[line.icon]}
        </Text>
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

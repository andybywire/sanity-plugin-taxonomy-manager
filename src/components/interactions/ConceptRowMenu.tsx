import {AddCircleIcon} from '@sanity/icons/AddCircle'
import {ArrowDownIcon} from '@sanity/icons/ArrowDown'
import {ArrowRightIcon} from '@sanity/icons/ArrowRight'
import {ArrowUpIcon} from '@sanity/icons/ArrowUp'
import {EllipsisHorizontalIcon} from '@sanity/icons/EllipsisHorizontal'
import {InsertBelowIcon} from '@sanity/icons/InsertBelow'
import {RemoveCircleIcon} from '@sanity/icons/RemoveCircle'
import {Box, Button, Flex, Text} from '@sanity/ui'
import {Menu, MenuButton, MenuItem} from '@sanity/ui/menu'
import {Tooltip} from '@sanity/ui/tooltip'

import {MORE_ACTIONS_TOOLTIP} from './SchemeActionsMenu'

/**
 * The two the row's buttons become in a narrow pane. Spelled out where the
 * buttons carried only an icon and a tooltip: a menu item has to say what it
 * does on its own, in a list of neighbours that all do.
 */
export const ADD_CHILD_LABEL = 'Add a New Child Concept'
export const INSERT_CHILD_LABEL = 'Add an Existing Child Concept'

/**
 * What the row's own buttons say, in a wide pane. Longer than the menu labels
 * above and deliberately so: a tooltip is read one at a time, on demand, and
 * has room to say which concept the new one lands under. A menu item is read
 * in a list of its neighbours and wants to be scannable.
 */
export const ADD_CHILD_MESSAGE = 'Add a new concept as a child of this concept'
export const INSERT_CHILD_MESSAGE = 'Insert an existing concept as a child of this concept'

/**
 * #### Concept Row Menu
 * The overflow menu on a hierarchy row, and the home for everything that acts
 * on the concept's place in the scheme.
 *
 * Removing a concept lives here rather than on the row, where a destructive
 * action sat one stray click from the surface. Moving, promoting and demoting
 * live here too. Every row has this menu, so the row's visible controls stay
 * the same shape whatever kind of concept it is.
 *
 * Items carry no tooltip. Studio puts one on a menu item only to say why that
 * item is *disabled* (`TooltipOfDisabled`); an enabled item's label is already
 * its explanation, and a tooltip inside an open menu would cover its
 * neighbours. The *button* does carry one, the same on every menu — but its
 * accessible name still names its row, because identical names would leave a
 * screen reader unable to tell one row's menu from another's.
 */
export function ConceptRowMenu({
  conceptId,
  label,
  onAddChild,
  onInsertChild,
  onMove,
  onPromote,
  onDemote,
  onRemove,
}: {
  conceptId: string
  label: string
  /**
   * The two adds, passed only in a narrow pane, where their buttons have left
   * the row. Absent otherwise — they are not carried here as a second way to
   * reach a control already on screen, which would put one action in two
   * places at one width and read as two.
   */
  onAddChild?: () => void
  onInsertChild?: () => void
  /** Omitted for a concept that cannot move — a top concept, for now. */
  onMove?: () => void
  /** Offered on an orphan alone: a concept with a broader term in this scheme
   * would render twice at once, at the root and under its parent. */
  onPromote?: () => void
  /** Offered on a top concept alone — the only thing there is to demote. */
  onDemote?: () => void
  onRemove: () => void
}) {
  return (
    <MenuButton
      id={`concept-row-menu-${conceptId}`}
      button={
        // `MenuButton` needs a ref to its button element, and a Tooltip around
        // it breaks that chain — the popover then has no reference element and
        // throws. Studio's own WorkspaceMenuButton solves it the same way: give
        // MenuButton a Flex to hold, and put the tooltip inside it.
        <Flex>
          <Tooltip
            delay={{open: 750}}
            content={
              <Box padding={1} sizing="content">
                <Text muted size={1}>
                  {MORE_ACTIONS_TOOLTIP}
                </Text>
              </Box>
            }
            fallbackPlacements={['right', 'left']}
            placement="top"
            portal
          >
            <Button
              icon={EllipsisHorizontalIcon}
              mode="bleed"
              aria-label={`More actions for ${label}`}
            />
          </Tooltip>
        </Flex>
      }
      menu={
        <Menu>
          {/* The adds come first where they come at all: they are what the row
              itself offered a moment ago, at the width above this one. */}
          {onAddChild && (
            <MenuItem icon={AddCircleIcon} text={ADD_CHILD_LABEL} onClick={onAddChild} />
          )}
          {onInsertChild && (
            <MenuItem icon={InsertBelowIcon} text={INSERT_CHILD_LABEL} onClick={onInsertChild} />
          )}
          {/* Promotion first: it is the larger change of the two a concept at
              the root can make, and it reads oddly below a move it outranks. */}
          {onPromote && (
            <MenuItem icon={ArrowUpIcon} text="Promote to Top Concept" onClick={onPromote} />
          )}
          {onMove && <MenuItem icon={ArrowRightIcon} text="Move to…" onClick={onMove} />}
          {onDemote && (
            <MenuItem icon={ArrowDownIcon} text="Demote to Concept" onClick={onDemote} />
          )}
          <MenuItem
            icon={RemoveCircleIcon}
            text="Remove from scheme"
            tone="critical"
            onClick={onRemove}
          />
        </Menu>
      }
      popover={{portal: true, placement: 'bottom-end'}}
    />
  )
}

import {AddCircleIcon} from '@sanity/icons/AddCircle'
import {EllipsisHorizontalIcon} from '@sanity/icons/EllipsisHorizontal'
import {InsertAboveIcon} from '@sanity/icons/InsertAbove'
import {Box, Button, Flex, Text} from '@sanity/ui'
import {Menu, MenuButton, MenuItem} from '@sanity/ui/menu'
import {Tooltip} from '@sanity/ui/tooltip'

/** The label every overflow menu in the tree answers to. */
export const MORE_ACTIONS_TOOLTIP = 'More concept actions'

/**
 * The menu's item labels, named here rather than written inline so that editing
 * the wording is a one-line change and nothing else has to follow it. Tests
 * identify the items by these, since both carry the same icon and have no other
 * stable handle.
 */
export const INSERT_TOP_CONCEPT_LABEL = 'Add an Existing Concept as a Top Concept'
export const INSERT_CONCEPT_LABEL = 'Add an Existing Concept'

/**
 * The two the header's buttons become in a narrow pane. Spelled out where the
 * buttons said only "Top Concept" and "Concept": a button sits beside a `+`
 * icon in a row of controls that explain each other, and a menu item stands
 * alone in a list of full sentences.
 */
export const CREATE_TOP_CONCEPT_LABEL = 'Add a New Top Concept'
export const CREATE_CONCEPT_LABEL = 'Add a New Concept'

/**
 * #### Scheme Actions Menu
 * The overflow menu beside the tree's add controls, for the things that act on
 * the scheme as a whole rather than on one row.
 *
 * It holds the two root inserts. Adding an existing concept at the root is not
 * an "add" — nothing is created — so it belongs behind the menu rather than
 * beside the buttons that make new concepts.
 *
 * `InsertAboveIcon` here against the row control's `InsertBelowIcon`: these put
 * a concept at the top level, while the row control files one *under* the
 * concept whose row it sits on. The pair reads as the direction each one goes.
 */
export function SchemeActionsMenu({
  onCreateTopConcept,
  onCreateConcept,
  onInsertTopConcept,
  onInsertConcept,
}: {
  /**
   * The two creates, passed only in a narrow pane, where their buttons have
   * left the header. Absent otherwise — they are not carried here as a second
   * way to reach a control that is already on screen, which would put the same
   * action in two places at one width and read as two different actions.
   */
  onCreateTopConcept?: () => void
  onCreateConcept?: () => void
  onInsertTopConcept: () => void
  onInsertConcept: () => void
}) {
  return (
    <MenuButton
      id="scheme-actions-menu"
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
              id="scheme-actions-button"
              icon={EllipsisHorizontalIcon}
              mode="bleed"
              paddingY={2}
              aria-label={MORE_ACTIONS_TOOLTIP}
            />
          </Tooltip>
        </Flex>
      }
      menu={
        <Menu>
          {onCreateTopConcept && (
            <MenuItem
              icon={AddCircleIcon}
              text={CREATE_TOP_CONCEPT_LABEL}
              onClick={onCreateTopConcept}
            />
          )}
          {onCreateConcept && (
            <MenuItem icon={AddCircleIcon} text={CREATE_CONCEPT_LABEL} onClick={onCreateConcept} />
          )}
          <MenuItem
            icon={InsertAboveIcon}
            text={INSERT_TOP_CONCEPT_LABEL}
            onClick={onInsertTopConcept}
          />
          <MenuItem icon={InsertAboveIcon} text={INSERT_CONCEPT_LABEL} onClick={onInsertConcept} />
        </Menu>
      }
      popover={{portal: true, placement: 'bottom-end'}}
    />
  )
}

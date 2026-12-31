import {Button, Text, Box, Badge, Flex, Stack} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {getPublishedId, type DocumentId} from '@sanity/id-utils'
import {useCallback, useContext, useId} from 'react'

import {FieldMatchesContext, InputSelectionContext, NarrowPaneContext} from '../../context'
import {CHIP_TEXT, CHIP_TIPS} from '../../core/autoTag/matchChips'
import {termToggleTooltip} from '../../core/fieldValue'
import {SLOT_PADDING_X} from '../../hooks'
import type {ChildConceptTerm, PickedConcept} from '../../types'
import {VISUALLY_HIDDEN} from '../autoTag/TagsPerDocumentChart'

import {MatchChip} from './MatchChip'
import {useSelectedStyle} from './useSelectedStyle'

/** As wide as AutoTag's other tips. */
const TIP_WIDTH = 320

/**
 * #### Concept Select Link
 * A concept in an input tree, as a button that hands the concept up to the
 * field it is choosing for.
 *
 * Inside a field input the button is a toggle: a term the field already holds
 * is drawn selected — Studio's current-item fill, shared with the Tree View —
 * and its tooltip offers to remove it; any other term offers to be added, or
 * on a reference field holding another, to replace it. Outside one (the Tree
 * View's move picker) there is no selection, and the button simply selects.
 *
 * Where AutoTag has searched for the field, a match has a chip at the right end
 * (D98), held or not, so applying one keeps it. It describes the button rather
 * than joining its name, and the button's one tooltip explains it, under what a
 * click does (#305, Andy): the chip can't have its own, inside a button. A pin or
 * a block is its own button's to explain (`ConceptMarkAction`).
 *
 * In a narrow dialog (D107) the chip goes under the name, and a top concept's badge
 * comes off, since its bold says as much; its words stay in the button's name. Never
 * in the move picker, whose narrow pane is the Tree View's.
 */
export function ConceptSelectLink({
  concept,
  topConcept = false,
  orphan = false,
  selectConcept,
}: {
  concept: ChildConceptTerm
  topConcept?: boolean
  orphan?: boolean
  selectConcept?: (picked: PickedConcept) => void
}) {
  const {prefLabel, id, _originalId} = concept ?? {}
  const displayLabel = prefLabel || '[new concept]'

  const selection = useContext(InputSelectionContext)
  const selected = selection?.selectedIds.has(id) ?? false
  const selectedStyle = useSelectedStyle(selected)
  const narrow = useContext(NarrowPaneContext) && selection !== null

  const chips = useContext(FieldMatchesContext)?.chips
  const chip = id ? chips?.get(getPublishedId(id as DocumentId)) : undefined
  const chipId = useId()

  const tooltip = selection
    ? termToggleTooltip({
        kind: selection.kind,
        conceptId: id,
        label: displayLabel,
        selectedIds: selection.selectedIds,
        labels: selection.labels,
      })
    : `Select "${displayLabel}"`

  const handleClick = useCallback(() => {
    if (!selectConcept) return
    selectConcept({_ref: id, _type: 'reference', _originalId, prefLabel})
  }, [id, _originalId, prefLabel, selectConcept])

  return (
    <>
      {selectConcept && (
        <Tooltip
          delay={{open: 750}}
          content={
            <Box padding={1} sizing="content" style={chip ? {maxWidth: TIP_WIDTH} : undefined}>
              <Stack gap={3}>
                <Text muted size={1}>
                  {tooltip}
                </Text>
                {chip && (
                  <Text muted size={1}>
                    {CHIP_TIPS[chip]}
                  </Text>
                )}
              </Stack>
            </Box>
          }
          // Above or below its row before beside it, where it would cover the concept.
          fallbackPlacements={['bottom', 'right', 'left']}
          placement="top"
          portal
        >
          <Button
            mode="bleed"
            paddingLeft={SLOT_PADDING_X}
            onClick={handleClick}
            width="fill"
            justify={'flex-start'}
            // A toggle inside a field, so assistive tech hears whether the
            // field holds the term. Left off in the move picker, where the
            // button is a plain action.
            aria-pressed={selection ? selected : undefined}
            aria-describedby={chip ? chipId : undefined}
            style={selectedStyle.button}
          >
            {/* The badge is a sibling of the label rather than its last
                word. Nested in the `Text` it was part of what `textOverflow`
                truncated, so a long enough title ellipsized away the only
                thing saying what kind of concept this is. */}
            <Flex
              direction={narrow ? 'column' : 'row'}
              align={narrow ? 'stretch' : 'center'}
              gap={narrow ? 2 : 3}
              style={{position: 'relative', minWidth: 0, width: '100%'}}
            >
              <Text
                size={2}
                weight={topConcept ? 'bold' : 'regular'}
                textOverflow="ellipsis"
                style={{minWidth: 0, ...selectedStyle.label}}
              >
                {displayLabel}
              </Text>
              {narrow && topConcept && <span style={VISUALLY_HIDDEN}>top concept</span>}
              {((topConcept && !narrow) || orphan) && (
                <Badge fontSize={0} style={selectedStyle.chip}>
                  {topConcept ? 'top concept' : 'orphan'}
                </Badge>
              )}
              {chip && <MatchChip chip={chip} under={narrow} />}
            </Flex>
          </Button>
        </Tooltip>
      )}
      {selectConcept && chip && (
        <span id={chipId} hidden>
          {`${CHIP_TEXT[chip]}. ${CHIP_TIPS[chip]}`}
        </span>
      )}
    </>
  )
}

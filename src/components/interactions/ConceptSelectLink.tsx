import {Button, Text, Box, Badge, Flex} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useCallback, useContext} from 'react'

import {InputSelectionContext} from '../../context'
import {termToggleTooltip} from '../../core/fieldValue'
import {SLOT_PADDING_X} from '../../hooks'
import type {ChildConceptTerm, PickedConcept} from '../../types'

import {useSelectedStyle} from './useSelectedStyle'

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
  const {prefLabel, id, _originalId, recommended} = concept ?? {}
  const displayLabel = prefLabel || '[new concept]'

  const selection = useContext(InputSelectionContext)
  const selected = selection?.selectedIds.has(id) ?? false
  const selectedStyle = useSelectedStyle(selected)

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
            <Box padding={1} sizing="content">
              <Text muted size={1}>
                {tooltip}
              </Text>
            </Box>
          }
          fallbackPlacements={['right', 'left', 'bottom']}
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
            style={selectedStyle.button}
          >
            {/* The badges are siblings of the label rather than its last
                words. Nested in the `Text` they were part of what
                `textOverflow` truncated, so a long enough title ellipsized
                away the only thing saying what kind of concept this is — and
                in a browser that is also where `recommended` appears, which is
                the whole reason an editor is looking at this list. */}
            <Flex align="center" gap={3} style={{minWidth: 0}}>
              <Text
                size={2}
                weight={topConcept ? 'bold' : 'regular'}
                textOverflow="ellipsis"
                style={{minWidth: 0, ...selectedStyle.label}}
              >
                {displayLabel}
              </Text>
              {(topConcept || orphan) && (
                <Badge fontSize={0} style={selectedStyle.chip}>
                  {topConcept ? 'top concept' : 'orphan'}
                </Badge>
              )}
              {/* On a selected row the recommendation takes the same chip as
                  `top concept`: the green on a solid blue fill is neither
                  legible nor of a piece with the row. */}
              {recommended && (
                <Badge tone="positive" fontSize={0} style={selectedStyle.chip}>
                  recommended
                </Badge>
              )}
            </Flex>
          </Button>
        </Tooltip>
      )}
    </>
  )
}

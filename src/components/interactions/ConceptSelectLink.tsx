import {Button, Text, Box, Badge, Flex} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useCallback} from 'react'

import type {ChildConceptTerm} from '../../types'

import {SLOT_PADDING_X} from '../../hooks'

/**
 * #### Concept Select Link
 * Writes a concept _ref from the hierarchy tree to the current document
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
  selectConcept?: (conceptRef: {
    _ref: string
    _type: 'reference'
    _originalId: string | undefined
  }) => void
}) {
  const {prefLabel, id, _originalId, recommended} = concept ?? {}
  const displayLabel = prefLabel || '[new concept]'

  const handleClick = useCallback(() => {
    if (!selectConcept) return

    const conceptRef = {
      _ref: id,
      _type: 'reference' as const,
      _originalId,
    }
    selectConcept(conceptRef)
  }, [id, _originalId, selectConcept])

  return (
    <>
      {selectConcept && (
        <Tooltip
          delay={{open: 750}}
          content={
            <Box padding={1} sizing="content">
              <Text muted size={1}>
                {`Select "${prefLabel}"`}
                {recommended && ` (recommended)`}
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
                style={{minWidth: 0}}
              >
                {displayLabel}
              </Text>
              {(topConcept || orphan) && (
                <Badge fontSize={0} style={{flexShrink: 0}}>
                  {topConcept ? 'top concept' : 'orphan'}
                </Badge>
              )}
              {recommended && (
                <Badge tone="positive" fontSize={0} style={{flexShrink: 0}}>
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

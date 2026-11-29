import {Box, Stack} from '@sanity/ui'

import {ROW_GAP, useControlWidth} from '../hooks'
import type {ChildConceptTerm} from '../types'

import {ConceptRow} from './ConceptRow'

/**
 * #### Child Concepts
 * Lenders a list of child concepts for a given concept
 * with a `<ul>` wrapper for each level of nesting
 */
export const ChildConcepts = ({
  concepts,
  parentId,
  inputComponent = false,
  selectConcept,
  levelSlots,
  indent,
  childVisibility,
}: {
  concepts: ChildConceptTerm[]
  /** The concept these children hang under — the broader term of each one. */
  parentId: string
  selectConcept: (conceptId: {
    _ref: string
    _type: 'reference'
    _originalId: string | undefined
  }) => void
  inputComponent: boolean
  /** How many leading slots these children hold — their most demanding row. */
  levelSlots: number
  /** How far they step in from their parent, in control widths. */
  indent: number
  childVisibility: string // retype to 'open' | 'closed
}) => {
  // Usually one control, which lands a child's caret under the first letter of
  // its parent's label. Not always one: a level holding a slot its parent did
  // not has already moved its labels that far, so it steps in by that much
  // less. `core/rowScaffolding.levelIndent` works it out; this only spends it.
  const step = useControlWidth()

  return (
    // the container for child terms
    <Box
      data-taxonomy-children
      marginTop={ROW_GAP}
      display={childVisibility == 'closed' ? 'none' : 'block'}
      style={{marginLeft: indent * step}}
    >
      <Stack data-taxonomy-rows gap={ROW_GAP}>
        {concepts.map((concept: ChildConceptTerm) => {
          return (
            <ConceptRow
              key={concept.id}
              concept={concept}
              kind="child"
              parentId={parentId}
              selectConcept={selectConcept}
              inputComponent={inputComponent}
              levelSlots={levelSlots}
            />
          )
        })}
      </Stack>
    </Box>
  )
}

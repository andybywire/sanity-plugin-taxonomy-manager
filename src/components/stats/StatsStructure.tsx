import {Box, Stack} from '@sanity/ui'
import {useContext, useMemo} from 'react'

import {TreeContext} from '../../context'
import {rootSlotCount} from '../../core/rowScaffolding'
import {ROW_GAP} from '../../hooks'
import {rootOrphans} from '../../core/tree/rootOrphans'
import type {ChildConceptTerm, DocumentConcepts, TopConceptTerm} from '../../types'
import {NoConcepts} from '../guides'

import {StatsRow} from './StatsRow'

/**
 * #### Stats Structure
 * The governance view's rows, in the scheme's own order: top concepts first,
 * then the orphans that sit at the root.
 *
 * The same two lists `TreeStructure` renders, from the same `rootOrphans`, so
 * the two views cannot disagree about what is in the scheme or where it sits.
 * Only the row differs.
 */
export const StatsStructure = ({concepts}: {concepts: DocumentConcepts | null}) => {
  // Rows read their own visibility from context; the id is needed here only to
  // remount every root row — and so the whole tree — on expand or collapse.
  const {globalVisibility: {treeId} = {treeId: 'default'}} = useContext(TreeContext) || {}
  // The Tree View's measurement, taken the same way from the same tree, so the
  // two views cannot disagree about how wide a row's left edge is. This view
  // drags nothing but is not a browser, so it passes `inputComponent: false`:
  // it is the Tree View's twin, and reserves the grip the Tree View draws.
  const levelSlots = useMemo(() => rootSlotCount(concepts, false), [concepts])

  if (!concepts?.topConcepts?.length && !concepts?.concepts?.length) {
    return <NoConcepts />
  }

  return (
    <Box paddingTop={4}>
      <Stack
        data-taxonomy-rows
        gap={ROW_GAP}
        style={{listStyle: 'none', paddingLeft: '0', marginBlockStart: '0'}}
      >
        {concepts?.topConcepts?.map((concept: TopConceptTerm) => (
          <StatsRow
            key={`${concept?.id}+${treeId}`}
            concept={concept}
            kind="top"
            levelSlots={levelSlots}
          />
        ))}
        {rootOrphans(concepts).map((concept: ChildConceptTerm) => (
          <StatsRow
            key={`${concept.id}+${treeId}`}
            concept={concept}
            kind="orphan"
            levelSlots={levelSlots}
          />
        ))}
      </Stack>
    </Box>
  )
}

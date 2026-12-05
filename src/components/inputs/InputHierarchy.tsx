import type {DocumentId} from '@sanity/id-utils'
import {getPublishedId} from '@sanity/id-utils'
import {Box, Text, Card} from '@sanity/ui'
import {nanoid} from 'nanoid'
import {useCallback, useContext, useMemo} from 'react'

import {InputSelectionContext, ReleaseContext, SchemeContext, TreeContext} from '../../context'
import {recommendedConceptIds} from '../../core/semanticRecommendations'
import {annotateRecommendations} from '../../core/tree/annotateRecommendations'
import {conceptLabels} from '../../core/tree/conceptLabels'
import {dropMissingConcepts} from '../../core/tree/dropMissingConcepts'
import {revealSelected} from '../../core/tree/revealSelected'
import {useTaxonomyDataPort} from '../../seams/TaxonomyPortContext'
import type {
  ChildConceptTerm,
  ConceptSchemeDocument,
  PickedConcept,
  TreeViewProps,
} from '../../types'
import {LoadingBlock} from '../LoadingBlock'
import {TreeStructure} from '../TreeStructure'

/**
 * #### Input Hierarchy Component
 * - Provides a frame for global controls and tree structure
 * - Fetches the complete tree of concepts in a concept scheme.
 * - Displays the tree in a nested list.
 * @param inputComponent - Specifies whether the component is a Studio
 *   input component. Set in HierarchyInput and passed through TreeView
 */
export const InputHierarchy = ({
  branchId = '',
  selectConcept,
  inputComponent,
  expanded,
  conceptRecs,
  recsError,
  selection,
}: TreeViewProps) => {
  const document: ConceptSchemeDocument = useContext(SchemeContext) || ({} as ConceptSchemeDocument)
  const documentId = getPublishedId(document.displayed?._id as DocumentId)
  const releaseContext = useContext(ReleaseContext)
  const initialVisibility = expanded ? 'open' : 'closed'
  const port = useTaxonomyDataPort()
  const {
    data: watchedTree,
    loading,
    error,
  } = port.useWatchTree({
    mode: 'input',
    documentId,
    branchId,
    // Whatever the context names. The field input provides the perspective it
    // offers terms from (`inputTreePerspective`); the Tree View's move picker
    // inherits the pane's, so it shows the same tree it sits beside.
    perspective: releaseContext,
  })
  // The hole a deleted concept leaves, closed before the annotation walk below
  // meets it — the same guard the Tree View applies (see `dropMissingConcepts`).
  const data = useMemo(() => dropMissingConcepts(watchedTree), [watchedTree])

  // Mark which concepts are recommendations (by published id):
  const recommendedIds = useMemo(() => recommendedConceptIds(conceptRecs ?? []), [conceptRecs])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const treeId = useMemo(() => nanoid(6), [recommendedIds])

  // The tree as drawn: recommendations badged, and every branch holding a
  // recommended term or one the field holds flagged to open on load, so both
  // are on screen in a tree that starts collapsed. A click in an array field
  // changes the selection and reruns this, but a row reads the flag only when
  // it mounts — so a branch the editor has closed since stays closed, and
  // removing a term collapses nothing.
  const selectedIds = selection?.selectedIds
  const mergedData = useMemo(() => {
    if (!data) return data
    const recommend = recommendedIds.size > 0 && !recsError
    const reveal = !!selectedIds && selectedIds.size > 0
    if (!recommend && !reveal) return data
    const annotate = <T extends ChildConceptTerm>(node: T): T => {
      const badged = recommend ? annotateRecommendations(node, recommendedIds) : node
      return reveal ? revealSelected(badged, selectedIds) : badged
    }
    return {
      topConcepts: data.topConcepts?.map(annotate),
      concepts: data.concepts?.map(annotate),
    }
  }, [data, recommendedIds, recsError, selectedIds])

  // The tree's names for its concepts, by id: rows read them to say which
  // term a click would replace, and the field reads them to name it after.
  const labels = useMemo(() => conceptLabels(data), [data])
  const selectionValue = useMemo(
    () => (selection ? {...selection, labels} : null),
    [selection, labels],
  )
  const pick = useCallback(
    (picked: PickedConcept) => selectConcept?.(picked, labels),
    [selectConcept, labels],
  )

  if (loading) {
    return <LoadingBlock label="Loading hierarchy…" />
  } else if (error) {
    console.warn(error)
    return (
      <Box padding={4}>
        <Card padding={[3]} radius={2} shadow={1} tone="caution">
          <Text size={1}>
            There was a problem loading terms. Please check the scheme configuration and try again.
          </Text>
        </Card>
      </Box>
    )
  } else if (!data) {
    return (
      <Box padding={4}>
        <Card padding={[3]} radius={2} shadow={1} tone="caution">
          <Text size={1}>
            This configuration does not have any terms associated with it. Please check the scheme
            and branch supplied and try again.
          </Text>
        </Card>
      </Box>
    )
  }
  return (
    <InputSelectionContext.Provider value={selectionValue}>
      <TreeContext.Provider value={{globalVisibility: {treeId, treeVisibility: initialVisibility}}}>
        <Box padding={4} paddingTop={0}>
          {recsError && (
            <Card marginTop={2} padding={3} radius={2} shadow={1} tone="caution">
              <Text size={2}>{recsError}</Text>
            </Card>
          )}
          <TreeStructure
            concepts={mergedData}
            inputComponent={inputComponent || false}
            selectConcept={pick}
          />
        </Box>
      </TreeContext.Provider>
    </InputSelectionContext.Provider>
  )
}

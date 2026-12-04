import {AddCircleIcon} from '@sanity/icons/AddCircle'
import type {DocumentId} from '@sanity/id-utils'
import {getPublishedId} from '@sanity/id-utils'
import {Flex, Stack, Box, Text, Card, Button} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {nanoid} from 'nanoid'
import {useCallback, useContext, useEffect, useMemo, useState} from 'react'

import {
  NarrowPaneContext,
  OptimisticTreeContext,
  SchemeContext,
  TreeContext,
  ReleaseContext,
} from '../context'
import type {ConceptMove} from '../core/tree/moveConcept'
import {isMoveApplied, moveConcept} from '../core/tree/moveConcept'
import {collectDraftConceptIds} from '../core/publicationStatus'
import type {ConceptInsert, RootConceptInsert} from '../core/tree/insertConcept'
import {
  insertConceptInTree,
  insertRootConceptInTree,
  isInsertApplied,
  isRootInsertApplied,
} from '../core/tree/insertConcept'
import {dropMissingConcepts} from '../core/tree/dropMissingConcepts'
import {collectConceptIds, pruneConcepts} from '../core/tree/pruneConcepts'
import type {TopConceptChange} from '../core/tree/setTopConcept'
import {isTopConceptApplied, setTopConceptInTree} from '../core/tree/setTopConcept'
import {useCreateConcept, useNarrowPane} from '../hooks'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'
import type {ConceptSchemeDocument, DocumentConcepts, TreeViewProps} from '../types'

import {NewScheme} from './guides'
import {LoadingBlock} from './LoadingBlock'
import {InsertConceptDialog} from './interactions/InsertConceptDialog'
import type {InsertTarget} from './interactions/InsertConceptDialog'
import {SchemeActionsMenu} from './interactions/SchemeActionsMenu'
import {ConceptDragContext} from './interactions/ConceptDragContext'
import {TreeStructure} from './TreeStructure'
import {VersionStatusProvider} from './VersionStatusProvider'

/**
 * One of the tree's add buttons. The label says what will be made — "Top
 * Concept", not "Add Top Concept" — and the tooltip carries the sentence,
 * which is also the accessible name. Default tone, for the reason
 * `ConceptEditAction` gives.
 */
function SchemeAddAction({
  text,
  message,
  onClick,
}: {
  text: string
  message: string
  onClick: () => void
}) {
  return (
    <Tooltip
      delay={{open: 750}}
      content={
        <Box padding={1} sizing="content">
          <Text muted size={1}>
            {message}
          </Text>
        </Box>
      }
      fallbackPlacements={['right', 'left']}
      placement="top"
    >
      <Button
        text={text}
        icon={AddCircleIcon}
        mode={'bleed'}
        paddingY={2}
        onClick={onClick}
        aria-label={message}
      />
    </Tooltip>
  )
}

/** Two pending moves are the same when they describe the same edge and destination. */
function isSameMove(a: ConceptMove, b: ConceptMove): boolean {
  return (
    a.conceptId === b.conceptId &&
    a.fromParentId === b.fromParentId &&
    a.toParentId === b.toParentId
  )
}

/**
 * #### Hierarchy Component
 * Provides a frame for global controls and tree structure and displays
 * controls to add concepts or top concepts when in draft mode or release mode.
 * @param inputComponent - Whether this is an input component.
 * @param branchId - Input component: The branch ID to fetch concepts from.
 * @param selectConcept - Input component: The function to call when a concept is selected.
 */
const NO_LABELS: ReadonlyMap<string, string> = new Map()

export const Hierarchy = ({
  inputComponent = false,
  // branchId = '',
  selectConcept,
}: TreeViewProps) => {
  const document: ConceptSchemeDocument = useContext(SchemeContext) || ({} as ConceptSchemeDocument)
  const documentId = getPublishedId(document.displayed?._id as DocumentId)
  const releaseContext = useContext(ReleaseContext)

  const port = useTaxonomyDataPort()
  // One measurement for the whole view: the header reads it directly, and
  // every row reads it from `NarrowPaneContext` rather than measuring itself.
  const {paneRef, narrow} = useNarrowPane()

  const createConcept = useCreateConcept(document)
  const createTopConcept = useCallback(() => {
    createConcept('topConcept')
  }, [createConcept])
  const createEntryConcept = useCallback(() => {
    createConcept('concept')
  }, [createConcept])

  // The scheme-level insert dialog, opened from the menu beside the add buttons.
  const [insertTarget, setInsertTarget] = useState<InsertTarget | null>(null)
  const openInsertTopConcept = useCallback(() => setInsertTarget({kind: 'topConcept'}), [])
  const openInsertConcept = useCallback(() => setInsertTarget({kind: 'concept'}), [])
  const closeInsert = useCallback(() => setInsertTarget(null), [])

  // Expand & Collapse Controls
  // short IDs are used on treeId to initiate a re-rendering of all child
  // elements on expand/collapse and re-initialize any local toggle state
  // that had been set.
  const [globalVisibility, setGlobalVisibility] = useState<{
    treeId: string
    treeVisibility: 'open' | 'closed'
  }>({
    treeId: nanoid(6),
    treeVisibility: 'open',
  })
  const handleExpand = useCallback(() => {
    setGlobalVisibility({treeId: nanoid(6), treeVisibility: 'open'})
  }, [])
  const handleCollapse = useCallback(() => {
    setGlobalVisibility({treeId: nanoid(6), treeVisibility: 'closed'})
  }, [])

  // Optimistic removal: prune a removed concept from the tree immediately, then
  // let the live listener reconcile (see core/tree/pruneConcepts). markRemoved is
  // reached by the deep remove actions through OptimisticTreeContext below.
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set())
  const markRemoved = useCallback((id: string) => {
    setRemovedIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])
  const unmarkRemoved = useCallback((id: string) => {
    setRemovedIds((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])
  // Optimistic moves: re-parent the tree immediately, then let the live
  // listener reconcile (see core/tree/moveConcept). Held as a list so several
  // drags in quick succession all show, and replayed in the order they were made.
  const [pendingMoves, setPendingMoves] = useState<ConceptMove[]>([])
  const markMoved = useCallback((move: ConceptMove) => {
    setPendingMoves((prev) => [...prev, move])
  }, [])
  const unmarkMoved = useCallback((move: ConceptMove) => {
    setPendingMoves((prev) => prev.filter((pending) => !isSameMove(pending, move)))
  }, [])

  // Optimistic promote/demote: move the row between the tree's two root lists
  // immediately (see core/tree/setTopConcept). Held as a list, like the moves,
  // so a run of changes all show and replay in the order they were made.
  const [pendingTopConcepts, setPendingTopConcepts] = useState<TopConceptChange[]>([])
  const markTopConcept = useCallback((change: TopConceptChange) => {
    setPendingTopConcepts((prev) => [...prev, change])
  }, [])
  const unmarkTopConcept = useCallback((change: TopConceptChange) => {
    setPendingTopConcepts((prev) =>
      prev.filter(
        (pending) =>
          !(pending.conceptId === change.conceptId && pending.isTopConcept === change.isTopConcept),
      ),
    )
  }, [])

  // Optimistic inserts: show an existing concept under its new broader term at
  // once (see core/tree/insertConcept).
  const [pendingInserts, setPendingInserts] = useState<ConceptInsert[]>([])
  const markInserted = useCallback((insert: ConceptInsert) => {
    setPendingInserts((prev) => [...prev, insert])
  }, [])
  const unmarkInserted = useCallback((insert: ConceptInsert) => {
    setPendingInserts((prev) =>
      prev.filter(
        (pending) =>
          !(pending.conceptId === insert.conceptId && pending.parentId === insert.parentId),
      ),
    )
  }, [])

  // Optimistic root inserts: an existing concept joining the scheme's top
  // concepts, or its root concepts (see core/tree/insertConcept).
  const [pendingRootInserts, setPendingRootInserts] = useState<RootConceptInsert[]>([])
  const markRootInserted = useCallback((insert: RootConceptInsert) => {
    setPendingRootInserts((prev) => [...prev, insert])
  }, [])
  const unmarkRootInserted = useCallback((insert: RootConceptInsert) => {
    setPendingRootInserts((prev) =>
      prev.filter(
        (pending) =>
          !(pending.conceptId === insert.conceptId && pending.asTopConcept === insert.asTopConcept),
      ),
    )
  }, [])

  const optimisticValue = useMemo(
    () => ({
      markRemoved,
      unmarkRemoved,
      markMoved,
      unmarkMoved,
      markTopConcept,
      unmarkTopConcept,
      markInserted,
      unmarkInserted,
      markRootInserted,
      unmarkRootInserted,
    }),
    [
      markRemoved,
      unmarkRemoved,
      markMoved,
      unmarkMoved,
      markTopConcept,
      unmarkTopConcept,
      markInserted,
      unmarkInserted,
      markRootInserted,
      unmarkRootInserted,
    ],
  )

  const {
    data: watchedTree,
    loading,
    error,
  } = port.useWatchTree({
    mode: 'trunk',
    documentId,
    perspective: releaseContext,
  })
  // A concept deleted while the scheme still references it arrives as a hole in
  // the tree, which every walk below reads straight through (see
  // `dropMissingConcepts`). Closed once, here, rather than guarded for at each
  // of them.
  const data = useMemo(() => dropMissingConcepts(watchedTree), [watchedTree])

  // Once fresh data no longer contains a removed id, stop tracking it so the
  // optimistic set self-cleans and never prunes a later re-added concept.
  useEffect(() => {
    setRemovedIds((prev) => {
      if (prev.size === 0) return prev
      const present = collectConceptIds(data)
      const next = new Set([...prev].filter((id) => present.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [data])

  // Once fresh data reflects a move, stop replaying it — otherwise the concept
  // would be moved a second time on top of the listener's own result.
  useEffect(() => {
    setPendingMoves((prev) => {
      if (prev.length === 0) return prev
      const next = prev.filter((move) => !isMoveApplied(data, move))
      return next.length === prev.length ? prev : next
    })
  }, [data])

  // Once fresh data reflects a promotion or demotion, stop replaying it.
  useEffect(() => {
    setPendingTopConcepts((prev) => {
      if (prev.length === 0) return prev
      const next = prev.filter((change) => !isTopConceptApplied(data, change))
      return next.length === prev.length ? prev : next
    })
  }, [data])

  // Once fresh data reflects an insert, stop replaying it.
  useEffect(() => {
    setPendingInserts((prev) => {
      if (prev.length === 0) return prev
      const next = prev.filter((insert) => !isInsertApplied(data, insert))
      return next.length === prev.length ? prev : next
    })
  }, [data])

  // Once fresh data reflects a root insert, stop replaying it.
  useEffect(() => {
    setPendingRootInserts((prev) => {
      if (prev.length === 0) return prev
      const next = prev.filter((insert) => !isRootInsertApplied(data, insert))
      return next.length === prev.length ? prev : next
    })
  }, [data])

  const prunedData = useMemo(() => pruneConcepts(data, removedIds), [data, removedIds])
  const treeData = useMemo(() => {
    const moved = pendingMoves.reduce<DocumentConcepts | null>(
      (tree, move) => moveConcept(tree, move),
      prunedData,
    )
    const reclassified = pendingTopConcepts.reduce<DocumentConcepts | null>(
      (tree, change) => setTopConceptInTree(tree, change),
      moved,
    )
    const inserted = pendingInserts.reduce<DocumentConcepts | null>(
      (tree, insert) => insertConceptInTree(tree, insert),
      reclassified,
    )
    return pendingRootInserts.reduce<DocumentConcepts | null>(
      (tree, insert) => insertRootConceptInTree(tree, insert),
      inserted,
    )
  }, [prunedData, pendingMoves, pendingTopConcepts, pendingInserts, pendingRootInserts])

  // Publication markers are off in an input tree, which browses published
  // concepts in a published scheme, and in a release, where the comparable
  // thing is the release version rather than a draft. Gating is an empty id
  // list: the query then matches nothing and its listener never fires.
  const showsPublicationStatus = !inputComponent && releaseContext === undefined
  // Only the drafted concepts: every other node in the tree is its own
  // published document, so asking about it would be dead weight (see
  // `collectDraftConceptIds`). Sorted, because the id list is a query parameter
  // and `useListeningQuery` memoizes params by their JSON — an unstable order
  // would resubscribe the listener on every tree update.
  const publishedQueryIds = useMemo(
    () => (showsPublicationStatus ? [...collectDraftConceptIds(treeData)].sort() : []),
    [showsPublicationStatus, treeData],
  )
  const {data: publishedAt} = port.useWatchPublishedConcepts({ids: publishedQueryIds})

  const treeContextValue = useMemo(
    () => ({
      globalVisibility,
      concepts: treeData,
      publishedAt: showsPublicationStatus ? publishedAt : undefined,
    }),
    [globalVisibility, treeData, showsPublicationStatus, publishedAt],
  )

  // Every concept on screen, for the version watch: each row's tooltip lists
  // its versions. Only the structure Tree View mounts that watch, so an input
  // tree skips the walk too.
  const versionQueryIds = useMemo(
    () => (inputComponent ? [] : [...collectConceptIds(treeData)].sort()),
    [inputComponent, treeData],
  )

  // `loading` only means a fetch is in flight, and it is true on every mount —
  // including one the cache has already filled. Gating the spinner on there
  // being nothing to show is what turns that cache into a visible difference:
  // a tab switch keeps the tree on screen while the listener catches up.
  if (loading && !treeData) {
    return <LoadingBlock label="Loading hierarchy…" />
  } else if (error) {
    console.error(error)
    return <div>Error here</div>
  } else if (!treeData) {
    return <NewScheme document={document} />
  }
  const tree = (
    <TreeContext.Provider value={treeContextValue}>
      <NarrowPaneContext.Provider value={narrow}>
        {/* `paneRef` goes on the element whose width decides the layout — the
          plugin's own wrapper, so what is measured is the room the tree
          actually has rather than the window around it. */}
        <Box padding={4} ref={paneRef}>
          <>
            <Stack gap={4}>
              <Card borderBottom paddingBottom={1} display={'flex'} flex={1}>
                {/* `wrap="nowrap"`: in a narrow pane this header used to break
                  across four lines, the `|` landing on one of its own. */}
                <Flex justify={'space-between'} flex={1} wrap="nowrap">
                  <Card>
                    {(treeData.topConcepts?.filter(
                      (concept) => (concept?.childConcepts?.length ?? 0) > 0,
                    ).length > 0 ||
                      treeData.concepts?.filter(
                        (concept) => (concept?.childConcepts?.length ?? 0) > 0,
                      ).length > 0) && (
                      <Flex align="center" gap={1} wrap="nowrap">
                        <Button
                          text={'Collapse'}
                          paddingY={2}
                          mode={'bleed'}
                          onClick={handleCollapse}
                        />
                        <Text weight="semibold" muted size={1}>
                          |
                        </Text>
                        <Button
                          text={'Expand'}
                          paddingY={2}
                          mode={'bleed'}
                          onClick={handleExpand}
                        />
                      </Flex>
                    )}
                  </Card>
                  <Card>
                    {releaseContext !== 'published' && (
                      <Flex align="center" gap={1} wrap="nowrap">
                        {/* Two labelled buttons are the first thing a narrow
                          header cannot hold. They move into the menu beside
                          them rather than shrinking to icons, which would
                          leave two unexplained `+` glyphs where the labels
                          were doing the explaining. */}
                        {!narrow && (
                          <>
                            <SchemeAddAction
                              text="Top Concept"
                              message="Add a new concept as a top concept of this scheme"
                              onClick={createTopConcept}
                            />
                            <SchemeAddAction
                              text="Concept"
                              message="Add a new concept to this scheme"
                              onClick={createEntryConcept}
                            />
                          </>
                        )}
                        <SchemeActionsMenu
                          onCreateTopConcept={narrow ? createTopConcept : undefined}
                          onCreateConcept={narrow ? createEntryConcept : undefined}
                          onInsertTopConcept={openInsertTopConcept}
                          onInsertConcept={openInsertConcept}
                        />
                      </Flex>
                    )}
                  </Card>
                </Flex>
              </Card>
            </Stack>
            <OptimisticTreeContext.Provider value={optimisticValue}>
              {/* Inside the provider: the dialog's hook marks the optimistic
                insert, and outside it that mark is a no-op. */}
              {insertTarget && <InsertConceptDialog target={insertTarget} onClose={closeInsert} />}
              <ConceptDragContext>
                <TreeStructure
                  concepts={treeData}
                  inputComponent={inputComponent}
                  // The Tree View's rows link to concepts rather than pick them,
                  // so this is never called; picks are passed on unlabeled to
                  // keep the prop's shape for anything that does.
                  selectConcept={(picked) => selectConcept?.(picked, NO_LABELS)}
                />
              </ConceptDragContext>
            </OptimisticTreeContext.Provider>
          </>
        </Box>
      </NarrowPaneContext.Provider>
    </TreeContext.Provider>
  )

  // The version and release watches belong to the structure Tree View alone:
  // an input tree draws no markers, so it never mounts them and opens neither
  // listener (see `VersionStatusProvider`).
  return inputComponent ? (
    tree
  ) : (
    <VersionStatusProvider ids={versionQueryIds}>{tree}</VersionStatusProvider>
  )
}

export default Hierarchy

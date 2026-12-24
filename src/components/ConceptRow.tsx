import {AddCircleIcon} from '@sanity/icons/AddCircle'
import {InsertBelowIcon} from '@sanity/icons/InsertBelow'
import {Box, Card, Flex, Inline} from '@sanity/ui'
import {useCallback, useContext, useState} from 'react'

import {
  FieldMatchesContext,
  NarrowPaneContext,
  ReleaseContext,
  SchemeContext,
  TreeContext,
  VersionStatusContext,
} from '../context'
import {markersForPerspective, rowVersionFacts} from '../core/publicationStatus'
import type {ReleaseSummary} from '../core/releases'
import {childSlotCount, levelIndent, rowNeed, rowSlots} from '../core/rowScaffolding'
import {versionStatusLines} from '../core/versionStatus'
import {MAX_VISIBLE_LEVEL} from '../core/tree/moveConcept'
import {holdsTerm} from '../core/tree/revealSelected'
import {useConceptRowDnd, useCreateConcept, useRemoveConcept, useSetTopConcept} from '../hooks'
import type {ChildConceptTerm, ConceptSchemeDocument, PickedConcept} from '../types'

import {ChildConcepts} from './ChildConcepts'
import {RowSpacer} from './RowSpacer'
import {ConceptDetailDialogue} from './interactions/ConceptDetailDialogue'
import {ConceptDetailLink} from './interactions/ConceptDetailLink'
import {ConceptDragHandle} from './interactions/ConceptDragHandle'
import {ConceptEditAction} from './interactions/ConceptEditAction'
import {ConceptMarkAction} from './interactions/ConceptMarkAction'
import {
  ADD_CHILD_MESSAGE,
  ConceptRowMenu,
  INSERT_CHILD_MESSAGE,
} from './interactions/ConceptRowMenu'
import {InsertConceptDialog} from './interactions/InsertConceptDialog'
import {ConceptSelectLink} from './interactions/ConceptSelectLink'
import {MoveConceptDialog} from './interactions/MoveConceptDialog'
import {StructureDetailDialogue} from './interactions/StructureDetailDialogue'
import {ToggleButton} from './interactions/ToggleButton'

/**
 * Where a row sits in the scheme. Everything that differs between rows follows
 * from this and nothing else:
 *
 * | kind     | badge        | bold | can move | `parentId` |
 * |----------|--------------|------|----------|------------|
 * | `top`    | top concept  | yes  | no       | `null`     |
 * | `orphan` | orphan       | no   | yes      | `null`     |
 * | `child`  | —            | no   | yes      | its parent |
 *
 * A top concept cannot move because its reference would have to travel between
 * the scheme's `topConcepts` and `concepts` arrays — a second document, and the
 * one case the move plan does not cover.
 */
export type ConceptRowKind = 'top' | 'orphan' | 'child'

/** No releases yet: one shared empty map, so a row's lines are built from a stable value. */
const NO_RELEASES: ReadonlyMap<string, ReleaseSummary> = new Map()

/**
 * #### Concept Row
 * One row of the hierarchy: a grip, a caret, a label and the row's actions,
 * with whatever hangs beneath it.
 *
 * The anatomy is declared once here rather than reassembled per kind, so a row's
 * alignment follows from its structure instead of from which conditionals
 * happened to fire. Left to right the slots are always the same; a slot either
 * holds its control or holds nothing.
 */
export const ConceptRow = ({
  concept,
  kind,
  parentId,
  selectConcept,
  inputComponent = false,
  levelSlots,
}: {
  concept: ChildConceptTerm
  kind: ConceptRowKind
  /** How many leading slots this row's level holds — its most demanding row. */
  levelSlots: number
  /**
   * The concept this row hangs under, or `null` at the root. A concept with
   * more than one broader term renders at several points in the tree, so the
   * pair (`concept.id`, `parentId`) — not the id alone — names this occurrence.
   */
  parentId: string | null
  selectConcept: (picked: PickedConcept) => void
  inputComponent: boolean
}) => {
  const document: ConceptSchemeDocument = useContext(SchemeContext) || ({} as ConceptSchemeDocument)
  const releaseContext = useContext(ReleaseContext)
  // Measured once by the view that owns the pane; every row reads the answer.
  const narrow = useContext(NarrowPaneContext)
  const {globalVisibility: {treeVisibility} = {treeVisibility: 'open' as const}} =
    useContext(TreeContext) || {}
  // Every version of each concept on screen, and the active releases. Only the
  // structure Tree View provides it, so elsewhere it is undefined.
  const versionStatus = useContext(VersionStatusContext)

  const createConcept = useCreateConcept(document)
  const removeConcept = useRemoveConcept(document)
  const setTopConcept = useSetTopConcept(document)

  const isTop = kind === 'top'
  // A concept the scheme references that doesn't exist yet: opened from the
  // tree and not edited, so Studio hasn't created it (#179). Its row reopens it,
  // and can remove it; nothing else applies to a document that isn't there.
  const isPending = concept.pending === true
  const level = concept.level ?? 0
  const hasChildren = (concept.childConcepts?.length ?? 0) > 0
  const label = concept.prefLabel || '[new concept]'

  // Editing is off in the published view, and every edit affordance now shares
  // that one gate. Moving and inserting used to be narrower — drafts only,
  // because both patch a *concept* document and `EditAction` appeared to have
  // no way to name a release version. It has one: `versionId` in place of
  // `draftId`, which also creates the version from the published document. So
  // there is nothing left for a release to be excluded from.
  const canEdit = !inputComponent && releaseContext !== 'published'
  // A top concept's move would have to cross between the scheme's two arrays,
  // which is promotion/demotion rather than a re-parent, so it is not offered
  // here.
  const canMove = canEdit && !isTop && !isPending
  // Only an orphan can be promoted: a concept with a broader term in this
  // scheme would render both at the root and under that parent. Gated on the
  // row's kind rather than on the orphan badge, which additionally wants the
  // scheme to have top concepts already — exactly the case where promoting the
  // first one matters.
  // The depth cap on inserting is the same one the add control follows:
  // children of a level-5 concept are fetched but never rendered.
  const canInsert = canEdit && level < MAX_VISIBLE_LEVEL && !isPending
  const canPromote = canEdit && kind === 'orphan' && !isPending
  const canDemote = canEdit && isTop && !isPending
  // The row's left edge: what it draws, padded out to its level's width. The
  // governance view's row reads the same functions through
  // `core/rowScaffolding`, so the two trees keep one left edge.
  const slots = rowSlots({
    need: rowNeed({isTopConcept: isTop, hasChildren, level, inputComponent}),
    levelSlots,
  })
  // How wide this row's own children are, and how far they step in to keep
  // their labels one control to the right of this one's.
  const childSlots = childSlotCount(concept.childConcepts ?? [], inputComponent)
  // Markers are drawn where version status is provided, which is the
  // structure Tree View — and not in a picker rendered inside it, such as the
  // Move dialog's tree, which inherits the provider but is an input tree.
  const drawsVersions = versionStatus !== undefined && !inputComponent && !isPending
  const conceptVersions = drawsVersions ? versionStatus.versions?.get(concept.id) : undefined
  // The facts come from the versions once they land, and from the row's own
  // `_originalId` until then, so no row starts unmarked (`rowVersionFacts`).
  const statusMarkers = drawsVersions
    ? markersForPerspective({
        perspective: releaseContext,
        ...rowVersionFacts({
          perspective: releaseContext,
          originalId: concept._originalId,
          versions: conceptVersions,
        }),
        selectedReleaseType: releaseContext
          ? versionStatus.releases?.get(releaseContext)?.releaseType
          : undefined,
      })
    : undefined
  // Every version, dated, for the label's tooltip — in every perspective, and
  // on a row a release leaves unmarked too, since its versions are elsewhere.
  // Only once the versions have landed: until then the tooltip names the
  // concept, which an editor sees only by hovering, so nothing is blanked.
  const versionLines = conceptVersions
    ? versionStatusLines({
        versions: conceptVersions,
        releases: versionStatus?.releases ?? NO_RELEASES,
      })
    : undefined

  const handleAddChild = useCallback(() => {
    createConcept('concept', concept)
  }, [concept, createConcept])

  const handlePromote = useCallback(() => {
    setTopConcept(concept, true)
  }, [concept, setTopConcept])

  const handleDemote = useCallback(() => {
    setTopConcept(concept, false)
  }, [concept, setTopConcept])

  const handleRemoveConcept = useCallback(() => {
    removeConcept(concept.id, isTop ? 'topConcept' : 'concept', concept.prefLabel)
  }, [concept.id, concept.prefLabel, isTop, removeConcept])

  const [insertOpen, setInsertOpen] = useState(false)
  const openInsert = useCallback(() => setInsertOpen(true), [])
  const closeInsert = useCallback(() => setInsertOpen(false), [])

  const [moveOpen, setMoveOpen] = useState(false)
  const openMove = useCallback(() => setMoveOpen(true), [])
  const closeMove = useCallback(() => setMoveOpen(false), [])

  const matches = useContext(FieldMatchesContext)
  const holdsMatch = () => matches !== null && holdsTerm(concept, matches.chips)
  const [levelVisibility, setLevelVisibility] = useState<'open' | 'closed'>(() =>
    treeVisibility === 'closed' && (concept.hasMatchingDescendant || holdsMatch())
      ? 'open'
      : treeVisibility || 'open',
  )
  // A new set of matches opens every branch holding one (D98), once: it's asked as the set
  // arrives, so a branch closed afterward stays closed, and nothing closes.
  const arrival = matches?.arrival ?? null
  const [seenArrival, setSeenArrival] = useState(arrival)
  if (arrival !== seenArrival) {
    setSeenArrival(arrival)
    if (holdsMatch()) setLevelVisibility('open')
  }
  const handleToggle = useCallback(() => {
    setLevelVisibility((prev) => (prev === 'open' ? 'closed' : 'open'))
  }, [])

  const dnd = useConceptRowDnd({
    concept,
    parentId,
    draggable: canMove,
    droppable: !inputComponent && !isPending,
  })
  // The grip is revealed on hover, to keep the tree's left edge quiet.
  const [rowHovered, setRowHovered] = useState(false)
  const onRowEnter = useCallback(() => setRowHovered(true), [])
  const onRowLeave = useCallback(() => setRowHovered(false), [])

  const rowTone = dnd.isOver ? (dnd.accepts ? 'positive' : 'critical') : 'inherit'
  // The "orphan" badge only means anything in a scheme that has top concepts.
  const showsOrphanBadge =
    kind === 'orphan' && !!document.displayed?.topConcepts?.length && !inputComponent

  return (
    <Box className={levelVisibility}>
      <Card
        ref={dnd.setRowRef}
        radius={2}
        tone={rowTone}
        onMouseEnter={onRowEnter}
        onMouseLeave={onRowLeave}
        style={{opacity: dnd.isDragging ? 0.4 : undefined}}
      >
        <Flex align="center" justify="space-between" wrap="nowrap">
          {/* spacer · grip · caret · label */}
          <Flex align="center" gap={0} flex={1} style={{minWidth: 0}}>
            <RowSpacer count={slots.spacers} />
            {slots.grip && (
              <ConceptDragHandle
                handleProps={canMove ? dnd.handleProps : undefined}
                visible={canMove && (rowHovered || dnd.isDragging)}
              />
            )}
            {slots.caret && <ToggleButton handler={handleToggle} visibility={levelVisibility} />}
            {/* minWidth lets this shrink below its content. Without it a flex
                item's min-width is `auto`, so a long label widens the whole
                left group and shunts the markers and actions out of line. */}
            <Box flex={1} style={{minWidth: 0}}>
              {inputComponent && concept.prefLabel ? (
                <ConceptSelectLink
                  concept={concept}
                  selectConcept={selectConcept}
                  topConcept={isTop}
                  orphan={showsOrphanBadge}
                />
              ) : (
                <ConceptDetailLink
                  concept={concept}
                  topConcept={isTop}
                  orphan={showsOrphanBadge}
                  inputComponent={inputComponent}
                  statusMarkers={statusMarkers}
                  versionLines={versionLines}
                  template={isPending ? concept.template : undefined}
                />
              )}
            </Box>
          </Flex>

          {/* actions */}
          <Inline gap={1}>
            {inputComponent && <ConceptMarkAction concept={concept} rowHovered={rowHovered} />}
            {inputComponent && <ConceptDetailDialogue concept={concept} />}
            {level === MAX_VISIBLE_LEVEL && (
              <StructureDetailDialogue
                type={hasChildren ? 'error' : 'warn'}
                title={
                  hasChildren
                    ? 'Taxonomy Manager structure warning'
                    : 'Taxonomy Manager structure notice'
                }
                message={
                  hasChildren
                    ? 'This concept has unlisted child concepts. The maximum validated hierarchy depth is 5 levels.'
                    : 'This concept is at the maximum Taxonomy Manager hierarchy depth of 5 levels. Additional child terms are not shown in the hierarchy tree.'
                }
              />
            )}
            {/* Both adds leave the row in a narrow pane and reappear at the
                top of its menu. They go together: a row offers them under one
                condition, so splitting them would leave a lone unexplained
                glyph beside a menu holding its pair. */}
            {!narrow && canInsert && (
              <ConceptEditAction
                icon={AddCircleIcon}
                message={ADD_CHILD_MESSAGE}
                handler={handleAddChild}
              />
            )}
            {/* A row at the depth cap trades two actions for one notice, so
                without this its menu — and the status markers, which sit at
                the end of a label that flexes — land a slot to the right of
                every other row's. One reserved slot squares the count.
                Nothing to square once the adds are gone: a narrow row's
                notice simply takes a slot, and its markers sit out of line
                with every other row's. That is right. It is an error, and it
                should not blend in. */}
            {!narrow && canEdit && level === MAX_VISIBLE_LEVEL && !isPending && (
              <ConceptEditAction reserved icon={AddCircleIcon} message="" />
            )}
            {/* A row for a concept not yet created has no adds, and holds their
                two slots so its menu lines up with every other row's. */}
            {!narrow && canEdit && isPending && (
              <>
                <ConceptEditAction reserved icon={AddCircleIcon} message="" />
                <ConceptEditAction reserved icon={InsertBelowIcon} message="" />
              </>
            )}
            {!narrow && canInsert && (
              <ConceptEditAction
                icon={InsertBelowIcon}
                message={INSERT_CHILD_MESSAGE}
                handler={openInsert}
              />
            )}
            {canEdit && (
              <ConceptRowMenu
                conceptId={concept.id}
                label={label}
                onAddChild={narrow && canInsert ? handleAddChild : undefined}
                onInsertChild={narrow && canInsert ? openInsert : undefined}
                onMove={canMove ? openMove : undefined}
                onPromote={canPromote ? handlePromote : undefined}
                onDemote={canDemote ? handleDemote : undefined}
                onRemove={handleRemoveConcept}
              />
            )}
          </Inline>
        </Flex>
      </Card>

      {insertOpen && (
        <InsertConceptDialog target={{kind: 'child', concept}} onClose={closeInsert} />
      )}

      {moveOpen && <MoveConceptDialog concept={concept} parentId={parentId} onClose={closeMove} />}

      {/* The caret and what it opens are one condition, so a row can never
          carry a control that discloses nothing. */}
      {slots.caret && (
        <ChildConcepts
          concepts={concept.childConcepts!}
          parentId={concept.id}
          selectConcept={selectConcept}
          inputComponent={inputComponent}
          levelSlots={childSlots}
          indent={levelIndent({parentSlots: levelSlots, childSlots})}
          childVisibility={levelVisibility}
        />
      )}
    </Box>
  )
}

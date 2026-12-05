/**
 * #### Row Scaffolding
 * How wide a hierarchy row's left edge is, and what fills it.
 *
 * Shared by the Tree View's row and the governance view's, which is the point:
 * the two render the same hierarchy in sibling tabs, so a slot one of them
 * holds open and the other does not shows up as every label jumping sideways
 * when an editor switches between them. The rule is one module rather than two
 * readings of the same conditions.
 *
 * Left to right a row is `spacer… · grip · caret · label`. The spacers sit at
 * the far edge rather than in the caret's place, so the grip stays beside the
 * label it picks up.
 *
 * **A level is as wide as its most demanding row.** Not as wide as everything
 * that appears anywhere in it: a level where one row has a caret and another
 * has a grip is one slot wide, and the two share the column. Reserving a
 * column per kind of control instead is what left a dead strip down the left of
 * a scheme whose top concepts all have children — nothing in that column can
 * ever be drawn, because the only rows that would draw a grip are the ones a
 * level deeper.
 *
 * **The indent makes up the difference.** A level that needs a slot its parent
 * level did not steps in by that much less, so a label always sits exactly one
 * control to the right of its parent's, whatever either level holds.
 *
 * Pure: reads its arguments, returns numbers and booleans.
 */

import type {ChildConceptTerm, DocumentConcepts} from '../types'

import {MAX_VISIBLE_LEVEL} from './tree/moveConcept'
import {rootOrphans} from './tree/rootOrphans'

/** What one row would draw if it had the room. */
export interface RowNeed {
  /** The drag handle: everything but a top concept can take a new broader term. */
  grip: boolean
  /** The disclosure control: children, and shallow enough that they render. */
  caret: boolean
}

/** Which of a row's leading slots hold what. */
export interface RowSlots {
  /** Empty boxes at the far edge, making this row as wide as its level. */
  spacers: number
  grip: boolean
  caret: boolean
}

/**
 * What a row would draw.
 *
 * The grip does not read the perspective. The published view offers no
 * dragging, but toggling the perspective should not slide the tree sideways,
 * so the slot stays open wherever the drafts view would draw one. The input
 * components are a different case: they browse rather than edit, so no row in
 * one ever has a grip and their levels are a slot narrower throughout.
 *
 * A concept at the depth cap has children fetched that are never rendered, so
 * its caret would open onto nothing and it asks for none.
 */
export function rowNeed({
  isTopConcept,
  hasChildren,
  level,
  inputComponent,
}: {
  isTopConcept: boolean
  hasChildren: boolean
  /** How deep the row renders; the root is 0. */
  level: number
  inputComponent: boolean
}): RowNeed {
  return {
    grip: !inputComponent && !isTopConcept,
    caret: hasChildren && level < MAX_VISIBLE_LEVEL,
  }
}

/** How many slots one row asks for: none, one, or both. */
function slotCount(need: RowNeed): number {
  return (need.grip ? 1 : 0) + (need.caret ? 1 : 0)
}

/** How wide a level is: what its most demanding single row asks for. */
function levelSlotCount(needs: RowNeed[]): number {
  return needs.reduce((widest, need) => Math.max(widest, slotCount(need)), 0)
}

/**
 * How wide the root is — the top concepts and the orphans that sit beside them,
 * which is one level however differently its two halves behave.
 *
 * A top concept never asks for a grip, so a root of top concepts alone is only
 * as wide as a caret, and a root of childless top concepts is not wide at all.
 */
export function rootSlotCount(data: DocumentConcepts | null, inputComponent: boolean): number {
  if (!data) return 0

  const needs = [
    ...(data.topConcepts ?? []).map((concept) =>
      rowNeed({
        isTopConcept: true,
        hasChildren: (concept.childConcepts?.length ?? 0) > 0,
        level: 0,
        inputComponent,
      }),
    ),
    ...rootOrphans(data).map((concept) =>
      rowNeed({
        isTopConcept: false,
        hasChildren: (concept.childConcepts?.length ?? 0) > 0,
        level: 0,
        inputComponent,
      }),
    ),
  ]

  return levelSlotCount(needs)
}

/**
 * How wide one parent's children are.
 *
 * Read per parent rather than per depth. Labels line up across the whole tree
 * either way — every child of a level lands one control right of its parent,
 * and the parents of a level already share an edge — and a sibling group is
 * what "not indented at all relative to its siblings" is about.
 */
export function childSlotCount(children: ChildConceptTerm[], inputComponent: boolean): number {
  return levelSlotCount(
    children.map((concept) =>
      rowNeed({
        isTopConcept: false,
        hasChildren: (concept.childConcepts?.length ?? 0) > 0,
        level: concept.level ?? 0,
        inputComponent,
      }),
    ),
  )
}

/**
 * #### Row Slots
 * One row's left edge: what it draws, padded at the far side to its level's
 * width so that every label in the level shares an edge.
 */
export function rowSlots({need, levelSlots}: {need: RowNeed; levelSlots: number}): RowSlots {
  return {
    spacers: Math.max(0, levelSlots - slotCount(need)),
    grip: need.grip,
    caret: need.caret,
  }
}

/**
 * #### Level Indent
 * How far a level of children steps in from its parent, **in control widths**.
 *
 * A label should sit exactly one control right of its parent's. A level holding
 * the same number of slots as its parent gets there by stepping one; a level
 * that needs an extra slot has already moved its own label that far and steps
 * none; a level that needs one fewer steps two.
 *
 * Never negative: a parent only has children to indent if it drew a caret, so
 * it holds at least one slot, and no level holds more than two.
 */
export function levelIndent({
  parentSlots,
  childSlots,
}: {
  parentSlots: number
  childSlots: number
}): number {
  return Math.max(0, parentSlots + 1 - childSlots)
}

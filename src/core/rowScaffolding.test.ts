import {describe, expect, it} from 'vitest'

import type {DocumentConcepts} from '../types'

import {childSlotCount, levelIndent, rootSlotCount, rowNeed, rowSlots} from './rowScaffolding'

const scheme = (
  topConcepts: DocumentConcepts['topConcepts'],
  concepts: DocumentConcepts['concepts'] = [],
): DocumentConcepts => ({topConcepts, concepts})

const need = (grip: boolean, caret: boolean) => ({grip, caret})

describe('rowNeed', () => {
  it('asks for a grip on everything but a top concept', () => {
    const args = {hasChildren: false, level: 0, inputComponent: false}
    expect(rowNeed({...args, isTopConcept: true}).grip).toBe(false)
    expect(rowNeed({...args, isTopConcept: false}).grip).toBe(true)
  })

  // The browsers edit nothing, so no row in one ever draws a grip and their
  // levels come out a slot narrower throughout.
  it('asks for no grip at all in an input component', () => {
    expect(
      rowNeed({isTopConcept: false, hasChildren: true, level: 1, inputComponent: true}).grip,
    ).toBe(false)
  })

  it('asks for a caret where there are children to open', () => {
    const args = {isTopConcept: true, level: 0, inputComponent: false}
    expect(rowNeed({...args, hasChildren: true}).caret).toBe(true)
    expect(rowNeed({...args, hasChildren: false}).caret).toBe(false)
  })

  // Its children are fetched and never rendered, so the caret would open onto
  // nothing. The structure notice the row already carries explains why.
  it('asks for no caret at the depth cap', () => {
    expect(
      rowNeed({isTopConcept: false, hasChildren: true, level: 5, inputComponent: false}).caret,
    ).toBe(false)
  })
})

describe('rowSlots', () => {
  it('pads a row out to its level with spacers at the far edge', () => {
    expect(rowSlots({need: need(true, false), levelSlots: 2})).toEqual({
      spacers: 1,
      grip: true,
      caret: false,
    })
    expect(rowSlots({need: need(false, false), levelSlots: 2})).toEqual({
      spacers: 2,
      grip: false,
      caret: false,
    })
  })

  it('pads nothing onto the row its level was measured from', () => {
    expect(rowSlots({need: need(true, true), levelSlots: 2})).toEqual({
      spacers: 0,
      grip: true,
      caret: true,
    })
  })

  // The case the dead left-hand strip came from: one row's caret and another's
  // grip share a column, because neither row asks for both.
  it('lets a caret and a grip share the column of a one-slot level', () => {
    expect(rowSlots({need: need(false, true), levelSlots: 1})).toMatchObject({
      spacers: 0,
      caret: true,
    })
    expect(rowSlots({need: need(true, false), levelSlots: 1})).toMatchObject({
      spacers: 0,
      grip: true,
    })
  })
})

/**
 * The five schemes this rule was settled against, by name. Each is the whole
 * point of one of its clauses, and between them they cover every shape a root
 * can take.
 */
describe('rootSlotCount', () => {
  // Top concepts with children: a caret and never a grip, so one slot — and the
  // tree sits flush against the edge of its pane.
  it('is one for a root of top concepts that have children', () => {
    expect(
      rootSlotCount(
        scheme(
          [
            {
              id: 'cookware',
              prefLabel: 'Cookware',
              childConcepts: [{id: 'pot', prefLabel: 'Pot', level: 1}],
            },
            {id: 'timers', prefLabel: 'Timers'},
          ],
          [{id: 'pot', prefLabel: 'Pot', isOrphan: false}],
        ),
        false,
      ),
    ).toBe(1)
  })

  // "Studio Roles": the top concepts want a caret, the orphan wants a grip, and
  // no row wants both — so they share one column rather than reserving two.
  it('is one for a root of top concepts with children beside a childless orphan', () => {
    expect(
      rootSlotCount(
        scheme(
          [
            {
              id: 'client',
              prefLabel: 'Client Team',
              childConcepts: [{id: 'manager', prefLabel: 'Client Manager', level: 1}],
            },
          ],
          [
            {id: 'manager', prefLabel: 'Client Manager', isOrphan: false},
            {id: 'orphan', prefLabel: 'An Orphan', isOrphan: true},
          ],
        ),
        false,
      ),
    ).toBe(1)
  })

  // "Small Studio Roles": nothing opens, so the orphans' grip is the whole of
  // the root's width and the top concepts hold a spacer beside it.
  it('is one for a root where nothing has children and something can be dragged', () => {
    expect(
      rootSlotCount(
        scheme(
          [{id: 'client', prefLabel: 'Client Team'}],
          [{id: 'lead', prefLabel: 'Lead', isOrphan: true}],
        ),
        false,
      ),
    ).toBe(1)
  })

  // "Topics": a root orphan that also has children is the one row asking for
  // both, which is what widens the level to two.
  it('is two where one row wants a grip and a caret at once', () => {
    expect(
      rootSlotCount(
        scheme(
          [],
          [
            {id: 'hiking', prefLabel: 'Hiking', isOrphan: true},
            {
              id: 'biking',
              prefLabel: 'Road Biking',
              isOrphan: true,
              childConcepts: [{id: 'touring', prefLabel: 'Touring', level: 1}],
            },
            {id: 'touring', prefLabel: 'Touring', isOrphan: false},
          ],
        ),
        false,
      ),
    ).toBe(2)
  })

  it('is nothing at all for a root of childless top concepts', () => {
    expect(
      rootSlotCount(
        scheme([
          {id: 'animals', prefLabel: 'Animals'},
          {id: 'plants', prefLabel: 'Plants'},
        ]),
        false,
      ),
    ).toBe(0)
  })

  it('drops a slot in an input component, which draws no grip', () => {
    const tree = scheme(
      [],
      [
        {id: 'hiking', prefLabel: 'Hiking', isOrphan: true},
        {
          id: 'biking',
          prefLabel: 'Road Biking',
          isOrphan: true,
          childConcepts: [{id: 'touring', prefLabel: 'Touring', level: 1}],
        },
      ],
    )
    expect(rootSlotCount(tree, false)).toBe(2)
    expect(rootSlotCount(tree, true)).toBe(1)
  })

  it('is nothing for no tree at all', () => {
    expect(rootSlotCount(null, false)).toBe(0)
  })
})

describe('childSlotCount', () => {
  // Children are never top concepts, so every one of them wants a grip.
  it('is one for children that open nothing', () => {
    expect(
      childSlotCount(
        [
          {id: 'kettle', prefLabel: 'Kettle', level: 2},
          {id: 'black', prefLabel: 'Black Kettle', level: 2},
        ],
        false,
      ),
    ).toBe(1)
  })

  it('is two once one of them has children of its own', () => {
    expect(
      childSlotCount(
        [
          {id: 'saucepan', prefLabel: 'Saucepan', level: 1},
          {
            id: 'skillet',
            prefLabel: 'Skillet',
            level: 1,
            childConcepts: [{id: 'iron', prefLabel: 'Iron Skillet', level: 2}],
          },
        ],
        false,
      ),
    ).toBe(2)
  })

  it('is nothing for childless children in an input component', () => {
    expect(childSlotCount([{id: 'kettle', prefLabel: 'Kettle', level: 2}], true)).toBe(0)
  })
})

describe('levelIndent', () => {
  // The ordinary case: both levels hold the same, so one control does it.
  it('steps one where a level holds what its parent did', () => {
    expect(levelIndent({parentSlots: 2, childSlots: 2})).toBe(1)
  })

  // "Product Taxonomy": the root holds a caret, its children hold a grip and a
  // caret. They have already moved a control's width by being wider, so they
  // step none — which puts a child's grip in the column of its parent's caret.
  it('steps none where a level needs a slot its parent did not', () => {
    expect(levelIndent({parentSlots: 1, childSlots: 2})).toBe(0)
  })

  it('steps two where a level needs one fewer than its parent', () => {
    expect(levelIndent({parentSlots: 2, childSlots: 1})).toBe(2)
  })

  // A parent has children to indent only if it drew a caret, so it holds at
  // least one slot, and nothing holds more than two.
  it('never steps backwards', () => {
    for (const parentSlots of [1, 2]) {
      for (const childSlots of [0, 1, 2]) {
        expect(levelIndent({parentSlots, childSlots})).toBeGreaterThanOrEqual(0)
      }
    }
  })
})

/**
 * What the rule is for: a label one control to the right of its parent's, at
 * every level of every shape of scheme. Walked here as arithmetic, since jsdom
 * has no layout engine to measure the real thing with.
 */
describe('the labels step by exactly one control', () => {
  const labelAt = (indent: number, slots: number) => indent + slots

  it('holds across a root narrower than its children — Product Taxonomy', () => {
    const rootSlots = 1 // Cookware: a caret, no grip
    const potSlots = 2 // Pot: a grip and a caret
    const kettleSlots = 1 // Black Kettle: a grip

    const root = labelAt(0, rootSlots)
    const potIndent = levelIndent({parentSlots: rootSlots, childSlots: potSlots})
    const pot = labelAt(potIndent, potSlots)
    const kettle = labelAt(
      potIndent + levelIndent({parentSlots: potSlots, childSlots: kettleSlots}),
      kettleSlots,
    )

    expect([root, pot, kettle]).toEqual([1, 2, 3])
  })

  it('holds across a root as wide as its children — Topics', () => {
    const rootSlots = 2 // Road Biking: a grip and a caret
    const touringSlots = 1 // Touring: a grip

    const root = labelAt(0, rootSlots)
    const touring = labelAt(
      levelIndent({parentSlots: rootSlots, childSlots: touringSlots}),
      touringSlots,
    )

    expect([root, touring]).toEqual([2, 3])
  })
})

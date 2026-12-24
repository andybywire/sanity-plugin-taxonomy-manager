import {describe, expect, it} from 'vitest'

import type {ChildConceptTerm} from '../../types'

import {holdsTerm, revealSelected} from './revealSelected'

const node = (id: string, childConcepts?: ChildConceptTerm[] | null): ChildConceptTerm =>
  ({id, prefLabel: id, ...(childConcepts !== undefined ? {childConcepts} : {})}) as ChildConceptTerm

describe('revealSelected', () => {
  it('opens every ancestor of a selected term, at any depth', () => {
    const tree = node('top', [node('mid', [node('leaf')])])

    const result = revealSelected(tree, new Set(['leaf']))

    expect(result.hasMatchingDescendant).toBe(true)
    expect(result.childConcepts?.[0].hasMatchingDescendant).toBe(true)
  })

  // The term is shown, not opened: its own children stay as they were.
  it('leaves the selected term itself closed', () => {
    const result = revealSelected(node('mid', [node('leaf')]), new Set(['mid']))

    expect(result.hasMatchingDescendant).toBeUndefined()
  })

  it('opens nothing on a branch with no selected term', () => {
    const result = revealSelected(node('top', [node('mid', [node('leaf')])]), new Set(['else']))

    expect(result.hasMatchingDescendant).toBeUndefined()
    expect(result.childConcepts?.[0].hasMatchingDescendant).toBeUndefined()
  })

  // A selection only ever opens a branch; it never closes one already flagged.
  it('keeps a flag already set', () => {
    const flagged = {...node('top', [node('leaf')]), hasMatchingDescendant: true}

    expect(revealSelected(flagged, new Set()).hasMatchingDescendant).toBe(true)
  })

  it('reads a draft id as its published one, as the field holds it', () => {
    const result = revealSelected(node('top', [node('drafts.leaf')]), new Set(['leaf']))

    expect(result.hasMatchingDescendant).toBe(true)
  })

  it('treats a null child list as empty', () => {
    expect(() => revealSelected(node('top', null), new Set(['leaf']))).not.toThrow()
  })

  it('returns new nodes, leaving the input as it was', () => {
    const tree = node('top', [node('leaf')])
    const before = structuredClone(tree)

    revealSelected(tree, new Set(['leaf']))

    expect(tree).toEqual(before)
  })
})

describe('holdsTerm', () => {
  const tree = node('top', [node('mid', [node('drafts.leaf')]), node('other', null)])

  it('finds a term at any depth, a draft by its published id', () => {
    expect(holdsTerm(tree, new Set(['mid']))).toBe(true)
    expect(holdsTerm(tree, new Set(['leaf']))).toBe(true)
  })

  // The branch opens to show a term beneath it, not for the term itself.
  it('doesn’t count the concept itself', () => {
    expect(holdsTerm(tree, new Set(['top']))).toBe(false)
    expect(holdsTerm(node('leaf'), new Set(['leaf']))).toBe(false)
  })
})

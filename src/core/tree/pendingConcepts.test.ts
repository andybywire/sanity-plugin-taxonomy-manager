import {describe, expect, it} from 'vitest'

import {NEW_CONCEPT_TEMPLATE_ID} from '../newConcept'
import type {DocumentConcepts} from '../../types'

import {withPendingConcepts} from './pendingConcepts'

const template = (params: Record<string, string | boolean>) => ({
  id: NEW_CONCEPT_TEMPLATE_ID,
  params,
})

/**
 * Animals ── Birds
 * Minerals (orphan)
 */
const tree = (pending: Partial<DocumentConcepts> = {}): DocumentConcepts => ({
  topConcepts: [
    {
      id: 'animals',
      prefLabel: 'Animals',
      childConcepts: [{id: 'birds', prefLabel: 'Birds', level: 1}],
    },
  ],
  concepts: [{id: 'minerals', prefLabel: 'Minerals', level: 0, isOrphan: true}],
  ...pending,
})

describe('withPendingConcepts', () => {
  it('returns the same tree when nothing is waiting to be created', () => {
    const data = tree()
    expect(withPendingConcepts(data)).toBe(data)
    const empty = tree({pendingConcepts: [], pendingTopConcepts: []})
    expect(withPendingConcepts(empty)).toBe(empty)
  })

  it('files a concept not yet created under its broader term, first among its siblings', () => {
    const result = withPendingConcepts(
      tree({pendingConcepts: [{id: 'new-1', template: template({broaderId: 'animals'})}]}),
    )

    expect(result?.topConcepts[0].childConcepts).toEqual([
      {
        id: 'new-1',
        prefLabel: '',
        level: 1,
        pending: true,
        template: template({broaderId: 'animals'}),
      },
      {id: 'birds', prefLabel: 'Birds', level: 1},
    ])
  })

  it('files it under a broader term at any depth', () => {
    const result = withPendingConcepts(
      tree({pendingConcepts: [{id: 'new-1', template: template({broaderId: 'birds'})}]}),
    )

    expect(result?.topConcepts[0].childConcepts?.[0].childConcepts).toEqual([
      expect.objectContaining({id: 'new-1', level: 2, pending: true}),
    ])
  })

  it('puts a top concept not yet created first among the top concepts', () => {
    const result = withPendingConcepts(
      tree({pendingTopConcepts: [{id: 'new-top', template: template({})}]}),
    )

    expect(result?.topConcepts.map((concept) => concept.id)).toEqual(['new-top', 'animals'])
    expect(result?.topConcepts[0]).toMatchObject({prefLabel: '', pending: true})
  })

  // No broader term, or one this tree doesn't show, is a concept at the root.
  // An older plugin's reference carries no template at all.
  it('puts a concept with no broader term in this tree at the root, as an orphan', () => {
    const result = withPendingConcepts(
      tree({
        pendingConcepts: [
          {id: 'no-broader', template: template({})},
          {id: 'elsewhere', template: template({broaderId: 'not-in-this-scheme'})},
          {id: 'no-template', template: null},
        ],
      }),
    )

    expect(result?.concepts.map((concept) => [concept.id, concept.isOrphan])).toEqual([
      ['no-broader', true],
      ['elsewhere', true],
      ['no-template', true],
      ['minerals', true],
    ])
  })

  // The listener can report the concept itself a moment before the scheme
  // stops calling it missing. One row, not two.
  it('adds nothing for an id the tree already shows', () => {
    const data = tree({
      pendingConcepts: [{id: 'birds', template: template({broaderId: 'animals'})}],
    })
    expect(withPendingConcepts(data)).toBe(data)
  })
})

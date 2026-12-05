import {describe, expect, it} from 'vitest'

import type {DocumentConcepts} from '../../types'

import {conceptLabels} from './conceptLabels'

describe('conceptLabels', () => {
  it('names every concept in the tree, at any depth, by id', () => {
    const tree = {
      topConcepts: [
        {
          id: 'top',
          prefLabel: 'Sciences',
          childConcepts: [
            {id: 'mid', prefLabel: 'Biology', childConcepts: [{id: 'leaf', prefLabel: 'Botany'}]},
          ],
        },
      ],
      concepts: [{id: 'orphan', prefLabel: 'Uncategorized'}],
    } as DocumentConcepts

    expect(conceptLabels(tree)).toEqual(
      new Map([
        ['top', 'Sciences'],
        ['mid', 'Biology'],
        ['leaf', 'Botany'],
        ['orphan', 'Uncategorized'],
      ]),
    )
  })

  // GROQ answers a list that is not there with `null`, not `[]`: a scheme with
  // no top concepts, a branch-scoped tree (which projects no `topConcepts` at
  // all), a leaf whose `childConcepts` came back empty. A default parameter
  // only covers `undefined`, which is how this crashed the reference fields.
  it('treats a null list as empty, at the root and at any depth', () => {
    const tree = {
      topConcepts: null,
      concepts: [{id: 'leaf', prefLabel: 'Botany', childConcepts: null}],
    } as unknown as DocumentConcepts

    expect(conceptLabels(tree)).toEqual(new Map([['leaf', 'Botany']]))
  })

  it('leaves out concepts without a label, and copes with no tree', () => {
    const tree = {topConcepts: [{id: 'new', prefLabel: ''}], concepts: []} as DocumentConcepts
    expect(conceptLabels(tree).has('new')).toBe(false)
    expect(conceptLabels(null).size).toBe(0)
  })
})

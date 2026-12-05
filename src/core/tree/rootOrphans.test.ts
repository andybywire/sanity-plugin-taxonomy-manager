import {describe, expect, it} from 'vitest'

import type {DocumentConcepts} from '../../types'

import {rootOrphans} from './rootOrphans'

const data = (concepts: DocumentConcepts['concepts']): DocumentConcepts => ({
  topConcepts: [{id: 'animals', prefLabel: 'Animals'}],
  concepts,
})

describe('rootOrphans', () => {
  it('keeps only the members with no broader term inside the scheme', () => {
    const tree = data([
      {id: 'unfiled', prefLabel: 'Unfiled', isOrphan: true},
      {id: 'birds', prefLabel: 'Birds', isOrphan: false},
      {id: 'strays', prefLabel: 'Strays', isOrphan: true},
    ])
    expect(rootOrphans(tree).map((c) => c.id)).toEqual(['unfiled', 'strays'])
  })

  it('returns nothing for a scheme with no members and for no tree at all', () => {
    expect(rootOrphans(data([]))).toEqual([])
    expect(rootOrphans(null)).toEqual([])
  })
})

import {describe, expect, it} from 'vitest'

import {countOf, formatCount, searchCount} from './count'

// D131: 1638 and 1,638 both showed, by where the number was written.
describe('counts in words', () => {
  it('separates thousands, and matches the noun to the number', () => {
    expect(formatCount(1638)).toBe('1,638')
    expect(countOf(1, 'document', 'documents')).toBe('1 document')
    expect(countOf(0, 'document', 'documents')).toBe('0 documents')
    expect(countOf(1638, 'document', 'documents')).toBe('1,638 documents')
  })

  it('calls what Sanity bills for a search', () => {
    expect([searchCount(1), searchCount(6500)]).toEqual(['1 search', '6,500 searches'])
  })
})

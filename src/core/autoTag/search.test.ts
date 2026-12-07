import {describe, expect, it} from 'vitest'

import {chunkScoresFrom, chunkSearch, forwardScoresFrom, forwardSearch} from './search'

describe('forwardSearch', () => {
  it("scores the types in scope and the concept's own document, the text as $searchQuery", () => {
    expect(
      forwardSearch({concept: 'c1', text: 'Kinship\n\nA definition.', scope: {types: ['article']}}),
    ).toEqual({
      query:
        '*[_id == $self || _type in $types] | score(text::semanticSimilarity($searchQuery)) {_id, _score}',
      params: {self: 'c1', searchQuery: 'Kinship\n\nA definition.', types: ['article']},
    })
  })

  it('narrows to the given documents when scoring a few rather than a pass', () => {
    expect(forwardSearch({concept: 'c1', text: 'Kinship', scope: {ids: ['d1']}})).toEqual({
      query:
        '*[_id == $self || _id in $ids] | score(text::semanticSimilarity($searchQuery)) {_id, _score}',
      params: {self: 'c1', searchQuery: 'Kinship', ids: ['d1']},
    })
  })

  it('refuses a concept with no text to query with', () => {
    expect(() => forwardSearch({concept: 'c1', text: '  ', scope: {ids: ['d1']}})).toThrow(/text/)
  })
})

describe('forwardScoresFrom', () => {
  it("separates the concept's own score from the documents'", () => {
    const rows = [
      {_id: 'd1', _score: 6.5},
      {_id: 'c1', _score: 9.4},
      {_id: 'd2', _score: 5.2},
    ]
    expect(forwardScoresFrom(rows, 'c1')).toEqual({
      self: 9.4,
      scores: new Map([
        ['d1', 6.5],
        ['d2', 5.2],
      ]),
    })
  })

  it("answers no self-match when the concept's own document wasn't scored, as a concept not yet embedded isn't", () => {
    expect(forwardScoresFrom([{_id: 'd1', _score: 6.5}], 'c1').self).toBeNull()
  })
})

describe('chunkSearch', () => {
  it("scores the scheme's concepts against the chunk", () => {
    expect(chunkSearch({text: 'A chunk.', concepts: ['c1', 'c2']})).toEqual({
      query:
        '*[_id in $concepts] | score(text::semanticSimilarity($searchQuery)) {"concept": _id, "score": _score}',
      params: {searchQuery: 'A chunk.', concepts: ['c1', 'c2']},
    })
  })

  it('refuses an empty chunk', () => {
    expect(() => chunkSearch({text: '', concepts: ['c1']})).toThrow(/text/)
  })
})

describe('chunkScoresFrom', () => {
  it('keeps the concept scores as they came', () => {
    expect(chunkScoresFrom([{concept: 'c1', score: 7.1}])).toEqual([{concept: 'c1', score: 7.1}])
  })
})

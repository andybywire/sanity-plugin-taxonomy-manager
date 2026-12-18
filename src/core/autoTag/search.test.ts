import {describe, expect, it} from 'vitest'

import {chunkScoresFrom, chunkSearch, forwardScoresFrom, forwardSearch, isScored} from './search'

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

  // #280, D62: past a search's nearest 200, a document comes back at 0, which is no score.
  it('leaves out a document scored 0 or below, and a self-match of 0 is none', () => {
    const rows = [
      {_id: 'd1', _score: 6.5},
      {_id: 'd2', _score: 0},
      {_id: 'd3', _score: -1},
      {_id: 'c1', _score: 0},
    ]
    expect(forwardScoresFrom(rows, 'c1')).toEqual({self: null, scores: new Map([['d1', 6.5]])})
  })
})

// #280: no real semantic score has been seen at or below 0 (4.8 to 9.8 measured, D62).
describe('isScored', () => {
  it('is true of a positive number only', () => {
    expect(isScored(6.5)).toBe(true)
    for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, null, undefined]) {
      expect(isScored(value)).toBe(false)
    }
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

  // #280: a scheme of more than 200 concepts leaves the rest of a chunk's at 0.
  it('leaves out a concept scored 0, which no shortlist should take', () => {
    const rows = [
      {concept: 'c1', score: 7.1},
      {concept: 'c2', score: 0},
    ]
    expect(chunkScoresFrom(rows)).toEqual([{concept: 'c1', score: 7.1}])
  })
})

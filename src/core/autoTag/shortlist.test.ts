import {describe, expect, it} from 'vitest'

import {forwardConcepts, planScoring, rankConcepts, shortlistConcepts} from './shortlist'

/** One chunk query's results: raw scores by concept. */
const chunk = (scores: Record<string, number>) =>
  Object.entries(scores).map(([concept, score]) => ({concept, score}))

// #319, D111.
describe('rankConcepts', () => {
  it('scores a concept by its best chunk, wherever that is, best first', () => {
    // B matches throughout; A is what one section is about.
    const chunks = [chunk({A: 1, B: 7}), chunk({A: 9, B: 7}), chunk({A: 1, B: 6, C: 3})]
    expect(rankConcepts(chunks)).toEqual([
      {concept: 'A', score: 9},
      {concept: 'B', score: 7},
      {concept: 'C', score: 3},
    ])
  })
})

describe('shortlistConcepts', () => {
  it('ranks concepts by their best chunk score', () => {
    const chunks = [chunk({A: 9, B: 7}), chunk({A: 1, B: 7}), chunk({A: 1, B: 7})]
    expect(shortlistConcepts(chunks, 2)).toEqual(['A', 'B'])
  })

  it("uses a one-chunk document's only score", () => {
    expect(shortlistConcepts([chunk({A: 5, B: 6, C: 4})], 3)).toEqual(['B', 'A', 'C'])
  })

  it('keeps the top `size`, ties in the order first seen', () => {
    const chunks = [chunk({A: 5, B: 6, C: 6, D: 1})]
    expect(shortlistConcepts(chunks, 2)).toEqual(['B', 'C'])
  })

  it('uses what a concept has when it missed a chunk', () => {
    const chunks = [chunk({A: 8, B: 6}), chunk({B: 6})]
    expect(shortlistConcepts(chunks, 2)).toEqual(['A', 'B'])
  })

  it('gives nothing for no chunks', () => {
    expect(shortlistConcepts([], 15)).toEqual([])
  })

  // #275: a branch's own shortlist, from the same ranking.
  it('keeps the top `size` among the concepts given, ranked as before', () => {
    const chunks = [chunk({A: 9, B: 8, C: 7, D: 6, E: 5})]
    expect(shortlistConcepts(chunks, 2, new Set(['E', 'C', 'D']))).toEqual(['C', 'D'])
  })
})

describe('forwardConcepts', () => {
  it("adds the field's existing tags that are in play, after the shortlist", () => {
    const inPlay = new Set(['A', 'B', 'C', 'E'])
    expect(forwardConcepts(['A', 'B'], ['E', 'B', 'X'], inPlay)).toEqual(['A', 'B', 'E'])
  })
})

describe('planScoring', () => {
  const plan = (over: Partial<Parameters<typeof planScoring>[0]>) =>
    planScoring({chunks: 1, concepts: 68, existing: 0, shortlistSize: 15, ...over})

  it("shortlists when that's cheaper, counting the field's existing tags at worst", () => {
    expect(plan({existing: 2})).toEqual({mode: 'shortlist', searches: 18})
  })

  it('scores every concept forward when the vocabulary is small', () => {
    expect(plan({concepts: 12})).toEqual({mode: 'forward-all', searches: 12})
  })

  it("scores every concept forward when a long document's chunks cost too much", () => {
    expect(plan({chunks: 60})).toEqual({mode: 'forward-all', searches: 68})
  })

  it('scores every concept forward when the two cost the same', () => {
    expect(plan({chunks: 3, concepts: 18})).toEqual({mode: 'forward-all', searches: 18})
  })

  it('scores every concept forward for a document with no text to chunk', () => {
    expect(plan({chunks: 0})).toEqual({mode: 'forward-all', searches: 68})
  })

  it('spends nothing with no concepts in play', () => {
    expect(plan({concepts: 0})).toEqual({mode: 'forward-all', searches: 0})
  })
})

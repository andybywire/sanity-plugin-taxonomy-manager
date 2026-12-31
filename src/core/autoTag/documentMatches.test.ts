import {describe, expect, it} from 'vitest'

import {documentMatches, MATCH_MAX, MATCH_MIN_CONCEPTS} from './documentMatches'

/** One chunk query's results: raw scores by concept. */
const chunk = (scores: Record<string, number>) =>
  Object.entries(scores).map(([concept, score]) => ({concept, score}))
/** Twenty concepts a document isn't about, scoring 5.0 to 5.19. */
const rest = Object.fromEntries(Array.from({length: 20}, (_, i) => [`r${i}`, 5 + i / 100]))
const found = (scores: Record<string, number>, among?: ReadonlySet<string>) =>
  documentMatches([chunk({...rest, ...scores})], among).map((m) => m.concept)

describe('documentMatches', () => {
  it('returns the concepts that stand out from the document’s other scores, best first', () => {
    expect(found({a: 7, b: 6.8, c: 5.3})).toEqual(['a', 'b'])
  })

  it('always returns the best, though nothing stands out', () => {
    const level = Object.fromEntries(Array.from({length: 20}, (_, i) => [`k${i}`, 5]))
    expect(documentMatches([chunk(level)]).map((m) => m.concept)).toEqual(['k0'])
  })

  it('returns six at most', () => {
    const eight = Object.fromEntries(Array.from({length: 8}, (_, i) => [`m${i}`, 8 - i / 100]))
    const many = Object.fromEntries(Array.from({length: 60}, (_, i) => [`x${i}`, 5]))
    const matches = documentMatches([chunk({...many, ...eight})])
    expect(MATCH_MAX).toBe(6)
    expect(matches.map((m) => m.concept)).toEqual(['m0', 'm1', 'm2', 'm3', 'm4', 'm5'])
  })

  it('doesn’t depend on where the raw scores sit, which differs from search to search', () => {
    const shifted = Object.fromEntries(
      Object.entries({...rest, a: 7, b: 6.8, c: 5.3}).map(([c, s]) => [c, s + 1.7]),
    )
    expect(documentMatches([chunk(shifted)]).map((m) => m.concept)).toEqual(['a', 'b'])
  })

  it('ranks by each concept’s best chunk, as the shortlist does (#319)', () => {
    const chunks = [chunk({...rest, a: 9, b: 7.5}), chunk({...rest, a: 5, b: 7.5})]
    expect(documentMatches(chunks)).toEqual([
      {concept: 'a', score: 9},
      {concept: 'b', score: 7.5},
    ])
  })

  // A branch's concepts are few and alike: judged by the whole scheme's scores, not their own.
  it('offers a branch’s field only its concepts, judged against the whole scheme', () => {
    expect(found({a: 7, b: 6.8, c: 6.7}, new Set(['b', 'c', 'r1']))).toEqual(['b', 'c'])
    // The best of a branch the document isn't about, still at least one.
    expect(found({a: 7}, new Set(['r1', 'r2']))).toEqual(['r2'])
  })

  it('returns only the best from a scheme too small to say what stands out', () => {
    const few = Object.fromEntries(
      Array.from({length: MATCH_MIN_CONCEPTS - 1}, (_, i) => [`k${i}`, i < 2 ? 8 : 5]),
    )
    expect(documentMatches([chunk(few)]).map((m) => m.concept)).toEqual(['k0'])
  })

  it('returns nothing for no scores, or a branch with none', () => {
    expect(documentMatches([])).toEqual([])
    expect(found({a: 7}, new Set(['elsewhere']))).toEqual([])
  })
})

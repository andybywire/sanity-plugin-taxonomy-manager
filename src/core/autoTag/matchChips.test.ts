import {describe, expect, it} from 'vitest'

import {CHIP_TEXT, CHIP_TIPS, matchChips, matchCount} from './matchChips'

describe('matchChips', () => {
  it('has none before a search', () => {
    expect(matchChips(null).size).toBe(0)
  })

  it('marks what Find matches found, with no strength to say', () => {
    expect([...matchChips({stage: 'found', concepts: ['a', 'b']})]).toEqual([
      ['a', 'match'],
      ['b', 'match'],
    ])
  })

  it('marks what Rank matches scored by its strength', () => {
    const chips = matchChips({
      stage: 'refined',
      matches: [
        {concept: 'a', score: 0.8, tier: 'strong'},
        {concept: 'b', score: 0.5, tier: 'good'},
      ],
    })
    expect([...chips]).toEqual([
      ['a', 'strong'],
      ['b', 'good'],
    ])
  })

  it('marks what needs review, but never over a strength', () => {
    const chips = matchChips({
      stage: 'refined',
      matches: [{concept: 'a', score: 0.8, tier: 'strong'}],
      review: [
        {concept: 'a', reason: 'unscored'},
        {concept: 'b', reason: 'mixed'},
        {concept: 'c', reason: 'unscored'},
      ],
    })
    expect(Object.fromEntries(chips)).toEqual({a: 'strong', b: 'mixed', c: 'unscored'})
  })

  it('counts only matches, not what needs review', () => {
    const review = [{concept: 'b', reason: 'mixed' as const}]
    expect(matchCount({stage: 'refined', matches: [], review})).toBe(0)
  })

  it('words each as Figma does', () => {
    expect(CHIP_TEXT).toEqual({
      strong: 'strong match',
      good: 'good match',
      match: 'match',
      mixed: 'needs review',
      unscored: 'needs review',
    })
  })

  it('explains each, in Andy’s words', () => {
    expect(CHIP_TIPS).toMatchObject({
      strong: 'AutoTag ranks this concept as one of the best matches for this document.',
      good: 'AutoTag ranks this concept as a better than average match for this document.',
      match: 'AutoTag ranks this concept as an accurate match for this document.',
    })
    expect(CHIP_TIPS.mixed).toBe(
      'This concept returned mixed results across matching algorithms and requires review to determine proper fit.',
    )
    expect(CHIP_TIPS.unscored).toBe(
      'This matching concept couldn’t be scored accurately because it is new or has changed since the scheme’s matches were last refreshed. Review its descriptions to determine if it is a proper fit.',
    )
  })
})

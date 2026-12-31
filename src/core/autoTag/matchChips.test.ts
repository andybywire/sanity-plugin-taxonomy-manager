import {describe, expect, it} from 'vitest'

import {CHIP_TEXT, CHIP_TIPS, matchChips, matchCount, withoutBlocked} from './matchChips'

describe('matchChips', () => {
  it('has none before a search', () => {
    expect(matchChips(null, true).size).toBe(0)
  })

  it('marks what Find matches found, with no strength to say', () => {
    expect([...matchChips({stage: 'found', concepts: ['a', 'b']}, true)]).toEqual([
      ['a', 'match'],
      ['b', 'match'],
    ])
  })

  // Its tooltip can't send an author to a button that isn't there.
  it('tells apart what can’t be ranked, on a scheme with no calibration', () => {
    expect([...matchChips({stage: 'found', concepts: ['a']}, false)]).toEqual([['a', 'unranked']])
  })

  it('marks what Rank matches scored by its strength', () => {
    const chips = matchChips(
      {
        stage: 'refined',
        matches: [
          {concept: 'a', score: 0.8, tier: 'strong'},
          {concept: 'b', score: 0.5, tier: 'good'},
        ],
      },
      true,
    )
    expect([...chips]).toEqual([
      ['a', 'strong'],
      ['b', 'good'],
    ])
  })

  it('marks what needs review, but never over a strength', () => {
    const chips = matchChips(
      {
        stage: 'refined',
        matches: [{concept: 'a', score: 0.8, tier: 'strong'}],
        review: [
          {concept: 'a', reason: 'unscored'},
          {concept: 'b', reason: 'mixed'},
          {concept: 'c', reason: 'unscored'},
        ],
      },
      true,
    )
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
      unranked: 'match',
      mixed: 'needs review',
      unscored: 'needs review',
    })
  })

  it('explains each, in Andy’s words', () => {
    expect(CHIP_TIPS).toMatchObject({
      strong: 'AutoTag ranks this concept as one of the best matches for this document.',
      good: 'AutoTag ranks this concept as a better than average match for this document.',
      match:
        'AutoTag matched this concept to the document’s text. Rank matches to determine the strength of fit.',
      unranked: 'AutoTag matched this concept to the document’s text.',
    })
    expect(CHIP_TIPS.mixed).toBe(
      'This concept returned mixed results across matching algorithms and requires review to determine proper fit.',
    )
    expect(CHIP_TIPS.unscored).toBe(
      'This matching concept couldn’t be scored accurately because it is new or has changed since the scheme’s matches were last refreshed. Review its descriptions to determine if it is a proper fit.',
    )
  })
})

// #306: filtered as they're shown, so unblocking brings one straight back.
describe('withoutBlocked', () => {
  const blocked = new Set(['b'])

  it('leaves out what the field has blocked, found, ranked or in doubt', () => {
    expect(withoutBlocked({stage: 'found', concepts: ['a', 'b']}, blocked)).toEqual({
      stage: 'found',
      concepts: ['a'],
    })
    const match = (concept: string) => ({concept, score: 0.8, tier: 'strong' as const})
    const doubt = (concept: string) => ({concept, reason: 'mixed' as const})
    expect(
      withoutBlocked(
        {stage: 'refined', matches: [match('a'), match('b')], review: [doubt('b'), doubt('c')]},
        blocked,
      ),
    ).toEqual({stage: 'refined', matches: [match('a')], review: [doubt('c')]})
  })

  it('changes nothing with none blocked, or none found', () => {
    const found = {stage: 'found', concepts: ['a']} as const
    const matches = {...found, concepts: [...found.concepts]}
    expect(withoutBlocked(matches, new Set())).toBe(matches)
    expect(withoutBlocked(null, blocked)).toBeNull()
  })
})

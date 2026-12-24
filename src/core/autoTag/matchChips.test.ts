import {describe, expect, it} from 'vitest'

import {CHIP_TEXT, matchChips} from './matchChips'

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

  it('marks what Refine matches scored by its strength', () => {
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

  it('words each as Figma does', () => {
    expect(CHIP_TEXT).toEqual({strong: 'strong match', good: 'good match', match: 'match'})
  })
})

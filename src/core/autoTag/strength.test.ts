import {describe, expect, it} from 'vitest'

import {DEFAULT_SELECTION_RULES, type SelectionRules} from './selection'
import {strengthTier} from './strength'

describe('strengthTier', () => {
  it("is Strong at or above the highest band's minimum, Good at or above the lowest's", () => {
    expect(strengthTier(0.7, DEFAULT_SELECTION_RULES)).toBe('strong')
    expect(strengthTier(0.54, DEFAULT_SELECTION_RULES)).toBe('strong')
    expect(strengthTier(0.53, DEFAULT_SELECTION_RULES)).toBe('good')
    expect(strengthTier(0.45, DEFAULT_SELECTION_RULES)).toBe('good')
  })

  it('has no tier below every band, or for a tag the run did not score', () => {
    expect(strengthTier(0.4499, DEFAULT_SELECTION_RULES)).toBeNull()
    expect(strengthTier(-0.1, DEFAULT_SELECTION_RULES)).toBeNull()
    expect(strengthTier(null, DEFAULT_SELECTION_RULES)).toBeNull()
  })

  it('keeps two tiers however many bands there are', () => {
    const three: SelectionRules = {
      ...DEFAULT_SELECTION_RULES,
      bands: [
        {count: 2, min: 0.4, share: 0.2},
        {count: 2, min: 0.5, share: 0.1},
        {count: 2, min: 0.6, share: 0.05},
      ],
    }
    expect(strengthTier(0.55, three)).toBe('good')
    expect(strengthTier(0.6, three)).toBe('strong')
    expect(strengthTier(0.39, three)).toBeNull()
  })

  it('moves with the bands, so a recalibration moves the tiers', () => {
    const calibrated: SelectionRules = {
      ...DEFAULT_SELECTION_RULES,
      bands: [
        {count: 3, min: 0.43, share: 0.15},
        {count: 3, min: 0.51, share: 0.05},
      ],
    }
    expect(strengthTier(0.52, calibrated)).toBe('strong')
    expect(strengthTier(0.44, calibrated)).toBe('good')
  })
})

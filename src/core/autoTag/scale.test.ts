import {describe, expect, it} from 'vitest'

import {anchored} from './scale'

describe('anchored', () => {
  it("puts the floor at 0 and the concept's own score at 1", () => {
    expect(anchored(4.9, 9.9, 4.9)).toBe(0)
    expect(anchored(9.9, 9.9, 4.9)).toBe(1)
    expect(anchored(7.4, 9.9, 4.9)).toBeCloseTo(0.5, 10)
  })

  it('is not clamped: below the floor is negative, past the self-match is above 1', () => {
    expect(anchored(3.9, 9.9, 4.9)).toBeCloseTo(-0.2, 10)
    expect(anchored(10.9, 9.9, 4.9)).toBeCloseTo(1.2, 10)
  })

  it('refuses a self-match at or below the floor, which cannot anchor anything', () => {
    expect(() => anchored(7, 4.9, 4.9)).toThrow(RangeError)
    expect(() => anchored(7, 4.5, 4.9)).toThrow(RangeError)
  })
})

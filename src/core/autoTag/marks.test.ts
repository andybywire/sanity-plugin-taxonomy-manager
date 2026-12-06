import {describe, expect, it} from 'vitest'

import {staleMarks} from './marks'

const marks = (sticky: string[] = [], excluded: string[] = []) => ({
  sticky: new Set(sticky),
  excluded: new Set(excluded),
})

describe('staleMarks', () => {
  it('finds nothing stale when every mark agrees with the field', () => {
    expect(staleMarks(['A', 'B'], marks(['A'], ['X']))).toEqual({sticky: [], excluded: []})
  })

  it('clears the sticky mark of a term removed from the field', () => {
    expect(staleMarks(['B'], marks(['A', 'B']))).toEqual({sticky: ['A'], excluded: []})
  })

  it('clears the exclusion of a term applied to the field, and makes it nothing else', () => {
    expect(staleMarks(['A', 'X'], marks([], ['X', 'Y']))).toEqual({sticky: [], excluded: ['X']})
  })

  it('finds both at once, each in the order its marks were given', () => {
    expect(staleMarks(['X', 'Z'], marks(['B', 'A', 'Z'], ['Z', 'X', 'Y']))).toEqual({
      sticky: ['B', 'A'],
      excluded: ['Z', 'X'],
    })
  })

  it('reads an empty field as holding nothing', () => {
    expect(staleMarks([], marks(['A'], ['X']))).toEqual({sticky: ['A'], excluded: []})
  })
})

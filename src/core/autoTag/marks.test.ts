import {describe, expect, it} from 'vitest'

import {markFailed, rowMark, settledTerms, staleMarks, withFieldMark} from './marks'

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

// #306: what AutoTag has nothing left to decide.
describe('settledTerms', () => {
  it('is what’s pinned and held, and what’s blocked and isn’t', () => {
    expect(settledTerms(['A', 'B'], marks(['A'], ['X']))).toEqual(new Set(['A', 'X']))
  })

  it('isn’t a mark the field has outgrown', () => {
    expect(settledTerms(['X'], marks(['A'], ['X']))).toEqual(new Set())
  })
})

describe('withFieldMark', () => {
  it('sets one, clears either, and leaves the marks it was given alone', () => {
    const before = marks(['A'], ['X'])
    expect(withFieldMark(before, 'B', 'sticky')).toEqual(marks(['A', 'B'], ['X']))
    expect(withFieldMark(before, 'Y', 'excluded')).toEqual(marks(['A'], ['X', 'Y']))
    expect(withFieldMark(before, 'X', null)).toEqual(marks(['A']))
    expect(before).toEqual(marks(['A'], ['X']))
  })

  it('holds one mark a concept: the last', () => {
    expect(withFieldMark(marks(['A']), 'A', 'excluded')).toEqual(marks([], ['A']))
  })
})

// #306 (Andy): a tag is applied or it isn't, so a row needs one button.
describe('rowMark', () => {
  const row = (over: Partial<Parameters<typeof rowMark>[0]>) =>
    rowMark({concept: 'A', applied: false, matched: false, marks: marks(), ...over})

  it('offers Pin on a tag that’s applied, matched or not', () => {
    expect(row({applied: true})).toEqual({kind: 'sticky', marked: false})
    expect(row({applied: true, matched: true, marks: marks(['A'])})).toEqual({
      kind: 'sticky',
      marked: true,
    })
  })

  it('offers Block on a match that isn’t applied, and on nothing else', () => {
    expect(row({matched: true})).toEqual({kind: 'excluded', marked: false})
    expect(row({})).toBeNull()
  })

  it('keeps Unblock on what’s blocked, which has no chip left to go by', () => {
    expect(row({marks: marks([], ['A'])})).toEqual({kind: 'excluded', marked: true})
  })

  // For the moment before the change clears it (`staleMarks`).
  it('reads nothing into a mark the field has outgrown', () => {
    expect(row({applied: true, marks: marks([], ['A'])})).toEqual({kind: 'sticky', marked: false})
    expect(row({marks: marks(['A'])})).toBeNull()
  })
})

describe('markFailed', () => {
  it('says which one didn’t work, and why', () => {
    expect(markFailed('Themes', 'sticky', true, new Error('Failed to fetch'))).toEqual({
      title: 'Couldn’t pin “Themes”',
      text: 'Failed to fetch.',
    })
    expect(markFailed('Themes', 'excluded', false, new Error('No.')).title).toBe(
      'Couldn’t unblock “Themes”',
    )
  })

  it('says who can help when the role isn’t allowed', () => {
    const refusal = Object.assign(new Error('No.'), {
      details: {type: 'insufficientPermissionsError'},
    })
    expect(markFailed('Themes', 'excluded', true, refusal).text).toBe(
      'Your role can’t save pinned or blocked concepts. Ask an administrator to give it Publish access to skosConceptAutoTag documents.',
    )
  })
})

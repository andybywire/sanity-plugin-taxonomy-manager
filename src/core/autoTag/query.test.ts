import {describe, expect, it} from 'vitest'

import {QUERY_FIELDS, QUERY_READ_CHARS, conceptQueryText, conceptTextNotes} from './query'

describe('conceptQueryText', () => {
  it("joins the research's fields, in its order, by blank lines", () => {
    expect(QUERY_FIELDS).toEqual(['prefLabel', 'definition', 'scopeNote', 'example'])
    expect(
      conceptQueryText({
        example: 'An example.',
        scopeNote: 'A scope note.',
        definition: 'A definition.',
        prefLabel: 'Label',
      }),
    ).toBe('Label\n\nA definition.\n\nA scope note.\n\nAn example.')
  })

  it('leaves out empty fields, so a label alone is a query', () => {
    expect(conceptQueryText({prefLabel: ' Label ', definition: '', scopeNote: null})).toBe('Label')
    expect(conceptQueryText({prefLabel: 'Label', example: 'An example.'})).toBe(
      'Label\n\nAn example.',
    )
  })

  it('gives nothing for a concept with no text', () => {
    expect(conceptQueryText({})).toBe('')
  })
})

describe('conceptTextNotes', () => {
  it('notes a missing definition and a missing example', () => {
    expect(conceptTextNotes({prefLabel: 'Label'})).toEqual(['no-definition', 'no-example'])
    expect(
      conceptTextNotes({prefLabel: 'Label', definition: 'A definition.', example: 'One.'}),
    ).toEqual([])
  })

  it(`notes a query longer than the ${QUERY_READ_CHARS} characters a query is read to`, () => {
    expect(QUERY_READ_CHARS).toBe(2500)
    const long = {prefLabel: 'Label', definition: 'd'.repeat(2490), example: 'An example.'}
    expect(conceptTextNotes(long)).toEqual(['too-long'])
  })
})

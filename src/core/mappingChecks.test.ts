import {describe, expect, it} from 'vitest'

import {checkMappings, mappedUris, sameSchemeProblems} from './mappingChecks'

const A = 'http://example.org/a'
const B = 'http://example.org/b'

describe('checkMappings', () => {
  it('finds nothing wrong with a concept that has no mappings', () => {
    expect(checkMappings({})).toEqual({errors: [], warnings: []})
    expect(checkMappings({exactMatch: []})).toEqual({errors: [], warnings: []})
  })

  it('allows several outside concepts, each under one property', () => {
    expect(
      checkMappings({
        exactMatch: [A],
        narrowMatch: [B, 'http://example.org/c'],
        relatedMatch: ['http://example.org/d'],
      }),
    ).toEqual({errors: [], warnings: []})
  })

  // S46: an exact match can't also be a broader, narrower or related one.
  it.each([
    ['broadMatch', 'Also a broader match.'],
    ['narrowMatch', 'Also a narrower match.'],
    ['relatedMatch', 'Also a related match.'],
  ])('refuses one URI in exactMatch and %s, on both', (other, also) => {
    const {errors, warnings} = checkMappings({exactMatch: [B, A], [other]: [A]})
    const why = 'An exact match can’t also be broader, narrower, or related.'

    expect(errors).toEqual([
      {path: ['exactMatch', 1], message: `${also} ${why}`},
      {path: [other, 0], message: `Also an exact match. ${why}`},
    ])
    expect(warnings).toEqual([])
  })

  // S27, which reaches the mapping properties through §10.6.2.
  it.each(['broadMatch', 'narrowMatch'])('refuses one URI in relatedMatch and %s', (other) => {
    const {errors} = checkMappings({relatedMatch: [A], [other]: [A]})

    expect(errors.map(({path}) => path)).toEqual(
      expect.arrayContaining([
        ['relatedMatch', 0],
        [other, 0],
      ]),
    )
    expect(errors).toHaveLength(2)
  })

  it('warns when one URI is both broader and narrower', () => {
    const {errors, warnings} = checkMappings({broadMatch: [A], narrowMatch: [A]})

    expect(errors).toEqual([])
    expect(warnings.map(({path}) => path)).toEqual([
      ['broadMatch', 0],
      ['narrowMatch', 0],
    ])
  })

  it('warns when one URI is both exact and close', () => {
    const {errors, warnings} = checkMappings({exactMatch: [A], closeMatch: [A]})

    expect(errors).toEqual([])
    expect(warnings).toHaveLength(2)
    expect(warnings[0].message).toContain('Also a close match.')
  })

  it('warns when a concept is mapped to itself', () => {
    const self = {baseIri: 'http://example.org/', conceptId: 'a'}

    expect(checkMappings({...self, closeMatch: [B, A]}).warnings).toEqual([
      {path: ['closeMatch', 1], message: 'This is the URI of this concept.'},
    ])
  })

  it('compares URIs exactly as they are written', () => {
    const https = A.replace('http:', 'https:')

    expect(checkMappings({exactMatch: [A], broadMatch: [https]}).errors).toEqual([])
  })

  // An older custom field's value, or a list item just added and still empty.
  it('leaves values that are not lists of URIs to the field’s own validation', () => {
    expect(checkMappings({exactMatch: A, broadMatch: [A]})).toEqual({errors: [], warnings: []})
    expect(checkMappings({exactMatch: [null, ''], broadMatch: [null, '']})).toEqual({
      errors: [],
      warnings: [],
    })
  })
})

describe('mappedUris', () => {
  it('lists each mapped URI once', () => {
    expect(mappedUris({exactMatch: [A], closeMatch: [A, B], prefLabel: 'Birds'})).toEqual([A, B])
    expect(mappedUris({prefLabel: 'Birds'})).toEqual([])
  })
})

describe('sameSchemeProblems', () => {
  it('names the concept, at each place it is mapped', () => {
    const document = {exactMatch: [B], relatedMatch: [A]}

    expect(sameSchemeProblems(document, [{uri: A, prefLabel: 'Birds'}])).toEqual([
      {
        path: ['relatedMatch', 0],
        message: '“Birds” is in the same scheme. Use Broader or Related Concepts to link them.',
      },
    ])
  })

  it('still warns about a concept that has no label yet', () => {
    const [problem] = sameSchemeProblems({exactMatch: [A]}, [{uri: A, prefLabel: null}])

    expect(problem.message).toMatch(/^This concept is in the same scheme\./)
  })
})

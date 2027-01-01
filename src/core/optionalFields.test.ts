import {describe, expect, it} from 'vitest'

import {hiddenUntilUsed, replaceCustomFields, replacedFieldsMessage} from './optionalFields'

describe('hiddenUntilUsed', () => {
  const names = ['exactMatch', 'closeMatch']

  it('hides the fields while they are off and empty', () => {
    const hidden = hiddenUntilUsed(names, false)

    expect(hidden({document: {_id: 'a'}})).toBe(true)
    expect(hidden({document: {exactMatch: []}})).toBe(true)
    expect(hidden({document: {exactMatch: null}})).toBe(true)
    expect(hidden({document: undefined})).toBe(true)
  })

  it('shows them once one holds a value, so that stored data is never invisible', () => {
    const hidden = hiddenUntilUsed(names, false)

    expect(hidden({document: {closeMatch: ['http://example.org/a']}})).toBe(false)
    // A custom field's older shape still shows, so its error can be seen and fixed.
    expect(hidden({document: {exactMatch: 'http://example.org/a'}})).toBe(false)
  })

  it('shows them on every document once turned on', () => {
    expect(hiddenUntilUsed(names, true)({document: {}})).toBe(false)
  })
})

describe('replaceCustomFields', () => {
  it('leaves out custom fields named like ours, and keeps the rest in order', () => {
    const warrant = {name: 'warrant', type: 'text'}
    const exactMatch = {name: 'exactMatch', type: 'array'}
    const sameAs = {name: 'sameAs', type: 'url'}

    expect(
      replaceCustomFields([warrant, exactMatch, sameAs], ['exactMatch', 'closeMatch']),
    ).toEqual({kept: [warrant, sameAs], replaced: ['exactMatch']})
  })

  it('replaces nothing when no name clashes', () => {
    expect(replaceCustomFields([{name: 'sameAs'}], ['exactMatch'])).toEqual({
      kept: [{name: 'sameAs'}],
      replaced: [],
    })
  })
})

describe('replacedFieldsMessage', () => {
  it('names the fields, where they were defined, and what to do', () => {
    const message = replacedFieldsMessage(['exactMatch', 'closeMatch'], {
      definedIn: 'customConceptFields',
      option: 'mapping',
    })

    expect(message).toContain('exactMatch, closeMatch')
    expect(message).toContain('customConceptFields')
    expect(message).toContain('optionalFields: {mapping: true}')
  })
})

import {describe, expect, it} from 'vitest'

import {DEFAULT_SEARCH_CAP, mergeRules, resolveAutoTag} from './config'
import {DEFAULT_SELECTION_RULES} from './selection'

describe('resolveAutoTag', () => {
  it('is off when the option is absent or false', () => {
    expect(resolveAutoTag(undefined)).toEqual({enabled: false})
    expect(resolveAutoTag(false)).toEqual({enabled: false})
  })

  it('is on with the default rules and cap for true, or an object with neither', () => {
    const defaults = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}
    expect(DEFAULT_SEARCH_CAP).toBe(100)
    expect(resolveAutoTag(true)).toEqual(defaults)
    expect(resolveAutoTag({})).toEqual(defaults)
  })

  it("takes the project's rules over the defaults", () => {
    expect(resolveAutoTag({rules: {minimum: 2, topConcepts: 'never'}})).toEqual({
      enabled: true,
      rules: {...DEFAULT_SELECTION_RULES, minimum: 2, topConcepts: 'never'},
      searchCap: 100,
    })
  })

  it("takes the project's search cap, refusing one that isn't a whole number of at least one", () => {
    expect(resolveAutoTag({searchCap: 40})).toMatchObject({searchCap: 40})
    expect(() => resolveAutoTag({searchCap: 0})).toThrow(/searchCap/)
    expect(() => resolveAutoTag({searchCap: 2.5})).toThrow(/searchCap/)
  })

  it('refuses rules with problems, naming them, so a misconfigured Studio fails at start', () => {
    expect(() => resolveAutoTag({rules: {shortlistSize: 0}})).toThrow(/autoTag.*shortlist-size/)
  })
})

describe('mergeRules', () => {
  it('keeps the base where nothing overrides it', () => {
    expect(mergeRules(DEFAULT_SELECTION_RULES, null)).toEqual(DEFAULT_SELECTION_RULES)
    expect(mergeRules(DEFAULT_SELECTION_RULES, {})).toEqual(DEFAULT_SELECTION_RULES)
  })

  it('replaces the bands whole, since bands only make sense together', () => {
    const bands = [{count: 2, min: 0.5, share: 0.1}]
    expect(mergeRules(DEFAULT_SELECTION_RULES, {bands}).bands).toEqual(bands)
  })

  it('ignores an override left undefined', () => {
    expect(mergeRules(DEFAULT_SELECTION_RULES, {minimum: undefined}).minimum).toBe(1)
  })
})

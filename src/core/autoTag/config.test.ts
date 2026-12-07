import {describe, expect, it} from 'vitest'

import {mergeRules, resolveAutoTag} from './config'
import {DEFAULT_SELECTION_RULES} from './selection'

describe('resolveAutoTag', () => {
  it('is off when the option is absent or false', () => {
    expect(resolveAutoTag(undefined)).toEqual({enabled: false})
    expect(resolveAutoTag(false)).toEqual({enabled: false})
  })

  it('is on with the default rules for true, or an object with no rules', () => {
    expect(resolveAutoTag(true)).toEqual({enabled: true, rules: DEFAULT_SELECTION_RULES})
    expect(resolveAutoTag({})).toEqual({enabled: true, rules: DEFAULT_SELECTION_RULES})
  })

  it("takes the project's rules over the defaults", () => {
    expect(resolveAutoTag({rules: {minimum: 2, topConcepts: 'never'}})).toEqual({
      enabled: true,
      rules: {...DEFAULT_SELECTION_RULES, minimum: 2, topConcepts: 'never'},
    })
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

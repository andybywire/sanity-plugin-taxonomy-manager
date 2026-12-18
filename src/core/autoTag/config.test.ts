import {describe, expect, it} from 'vitest'

import {
  autoTagRulesProblems,
  DEFAULT_AUTO_TAG_RULES,
  DEFAULT_SEARCH_CAP,
  mergeRules,
  resolveAutoTag,
} from './config'

describe('DEFAULT_AUTO_TAG_RULES', () => {
  // #268: the panel's settings and the floors replaced the bands, minimum and max (D46, D50).
  it('holds only what still changes selection: specificity, top concepts and the shortlist', () => {
    expect(DEFAULT_AUTO_TAG_RULES).toEqual({
      specificity: 'narrower-wins',
      topConcepts: 'leaves',
      shortlistSize: 15,
    })
    expect(Object.isFrozen(DEFAULT_AUTO_TAG_RULES)).toBe(true)
  })
})

describe('resolveAutoTag', () => {
  it('is off when the option is absent or false', () => {
    expect(resolveAutoTag(undefined)).toEqual({enabled: false})
    expect(resolveAutoTag(false)).toEqual({enabled: false})
  })

  it('is on with the default rules and cap for true, or an object with neither', () => {
    const defaults = {enabled: true, rules: DEFAULT_AUTO_TAG_RULES, searchCap: 1000}
    // #281: a first pass costs one search per concept for every 199 documents (Andy, 2026-12-18).
    expect(DEFAULT_SEARCH_CAP).toBe(1000)
    expect(resolveAutoTag(true)).toEqual(defaults)
    expect(resolveAutoTag({})).toEqual(defaults)
  })

  it("takes the project's rules over the defaults", () => {
    expect(resolveAutoTag({rules: {shortlistSize: 20, topConcepts: 'never'}})).toEqual({
      enabled: true,
      rules: {...DEFAULT_AUTO_TAG_RULES, shortlistSize: 20, topConcepts: 'never'},
      searchCap: 1000,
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

describe('autoTagRulesProblems', () => {
  it('finds nothing wrong with the defaults', () => {
    expect(autoTagRulesProblems(DEFAULT_AUTO_TAG_RULES)).toEqual([])
  })

  it('reports a shortlist size that is not a whole number of at least one', () => {
    expect(autoTagRulesProblems({...DEFAULT_AUTO_TAG_RULES, shortlistSize: 0})).toEqual([
      {code: 'shortlist-size'},
    ])
    expect(autoTagRulesProblems({...DEFAULT_AUTO_TAG_RULES, shortlistSize: 1.5})).toEqual([
      {code: 'shortlist-size'},
    ])
  })

  it('reports a specificity or top-concepts value it does not know', () => {
    const odd = {...DEFAULT_AUTO_TAG_RULES, specificity: 'broader', topConcepts: 'some'}
    expect(autoTagRulesProblems(odd as never)).toEqual([
      {code: 'specificity'},
      {code: 'top-concepts'},
    ])
  })
})

describe('mergeRules', () => {
  it('keeps the base where nothing overrides it', () => {
    expect(mergeRules(DEFAULT_AUTO_TAG_RULES, null)).toEqual(DEFAULT_AUTO_TAG_RULES)
    expect(mergeRules(DEFAULT_AUTO_TAG_RULES, {})).toEqual(DEFAULT_AUTO_TAG_RULES)
  })

  it('ignores an override left undefined', () => {
    expect(mergeRules(DEFAULT_AUTO_TAG_RULES, {shortlistSize: undefined}).shortlistSize).toBe(15)
  })

  // #268: a scheme's stored rules may predate the cleanup, with bands, a minimum or a max.
  it('takes only the three rules, ignoring anything else an override carries', () => {
    const older = {specificity: 'off', bands: [{count: 2, min: 0.5}], minimum: 2, max: 6}
    expect(mergeRules(DEFAULT_AUTO_TAG_RULES, older as never)).toEqual({
      ...DEFAULT_AUTO_TAG_RULES,
      specificity: 'off',
    })
  })
})

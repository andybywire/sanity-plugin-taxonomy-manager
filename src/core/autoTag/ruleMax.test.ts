import {describe, expect, it} from 'vitest'

import {readRuleMax} from './ruleMax'

/** Validation as a schema holds it once compiled: the function written. */
type Builder = {
  max: (n: unknown) => Builder
  min: (n: unknown) => Builder
  length: (n: unknown) => Builder
  required: () => Builder
  warning: (message?: string) => Builder
  error: (message?: string) => Builder
  unique: () => Builder
  custom: (fn: unknown) => Builder
  valueOfField: (path: string) => unknown
}

describe('readRuleMax', () => {
  it('reads no limit from a field with no validation', () => {
    expect(readRuleMax(undefined)).toBeNull()
  })

  it('reads the number given to max()', () => {
    expect(readRuleMax((rule: Builder) => rule.max(6))).toBe(6)
  })

  it('reads it through a chain, in any order', () => {
    expect(readRuleMax((rule: Builder) => rule.required().max(2).error('Max 2.'))).toBe(2)
    expect(readRuleMax((rule: Builder) => rule.unique().min(1).max(4))).toBe(4)
  })

  it('reads a warning-level max too, as the limit the author set', () => {
    expect(readRuleMax((rule: Builder) => rule.max(3).warning('Three is plenty.'))).toBe(3)
  })

  it('reads length() as the limit, since it caps the count too', () => {
    expect(readRuleMax((rule: Builder) => rule.length(2))).toBe(2)
  })

  it('takes the smallest of several limits, across an array of chains', () => {
    const validation = (rule: Builder) => [rule.required(), rule.max(5), rule.max(3).warning()]
    expect(readRuleMax(validation)).toBe(3)
  })

  it('reads no limit from max() given a field reference, or anything not a whole number', () => {
    expect(readRuleMax((rule: Builder) => rule.max(rule.valueOfField('cap')))).toBeNull()
    expect(readRuleMax((rule: Builder) => rule.max('6'))).toBeNull()
    expect(readRuleMax((rule: Builder) => rule.max(2.5))).toBeNull()
  })

  it('reads no limit from validation it cannot follow, such as one that needs its context', () => {
    const contextual = (rule: Builder, context: {document: {cap: number}}) =>
      rule.max(context.document.cap)
    expect(readRuleMax(contextual)).toBeNull()
  })

  it('ignores custom validators, which it cannot read', () => {
    expect(readRuleMax((rule: Builder) => rule.custom(() => true))).toBeNull()
  })

  it('reads Rule objects that already hold their rules, as Studio normalizes them', () => {
    const normalized = [
      {
        _rules: [
          {flag: 'presence', constraint: 'required'},
          {flag: 'max', constraint: 4},
        ],
      },
    ]
    expect(readRuleMax(normalized)).toBe(4)
  })
})

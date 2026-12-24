import {describe, expect, it} from 'vitest'

import {fieldReaches, reachable, type ReachField} from './reach'

const CANDIDATES = ['a', 'b', 'c', 'b1', 'b2']
const members = (branchId: string) => new Set(branchId === 'br' ? ['b1', 'b2', 'elsewhere'] : [])
const field = (settled: string[] = [], branchId?: string): ReachField => ({
  settled: new Set(settled),
  ...(branchId ? {branchId} : {}),
})
const of = (...fields: ReachField[]) =>
  fieldReaches(fields, CANDIDATES, members).map(({branch, concepts}) => [branch, [...concepts]])

describe('fieldReaches', () => {
  it('is what each field could take: every candidate, or its branch’s', () => {
    expect(of(field(), field([], 'br'))).toEqual([
      [false, CANDIDATES],
      [true, ['b1', 'b2']],
    ])
  })

  it('leaves out what an author has settled for the field', () => {
    expect(of(field(['a', 'b1']))).toEqual([[false, ['b', 'c', 'b2']]])
  })

  it('counts fields that could take the same once', () => {
    expect(of(field(), field(), field([], 'br'), field([], 'br'))).toHaveLength(2)
    expect(of(field(), field(['a']))).toHaveLength(2)
  })
})

describe('reachable', () => {
  // One search serves every field, so only what all of them have settled is left out.
  it('is what any field could take', () => {
    const concepts = (...fields: ReachField[]) => [
      ...reachable(fieldReaches(fields, CANDIDATES, members)),
    ]
    expect(concepts(field(['a']), field(['a', 'b']))).toEqual(['b', 'c', 'b1', 'b2'])
    expect(concepts(field(['a']), field())).toHaveLength(5)
    expect(concepts(field(['b1'], 'br'))).toEqual(['b2'])
  })
})

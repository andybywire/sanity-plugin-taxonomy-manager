import {describe, expect, it} from 'vitest'

import {hierarchyFieldFilter, hierarchyFieldKind, hierarchyFieldProblem} from './hierarchyField'

// A resolved `schemeFilter()`/`branchFilter()` is arity 1; zero arity means the
// helper was referenced rather than called.
const filter = (_opts: unknown) => Promise.resolve({filter: '', params: {schemeId: 's'}})
const uncalledFilter = () => Promise.resolve({filter: '', params: {schemeId: 's'}})

const referenceType = (options: Record<string, unknown> = {filter}) => ({
  jsonType: 'object',
  options,
})
const arrayType = (...members: Array<Record<string, unknown>>) => ({
  jsonType: 'array',
  of: members.length ? members : [{options: {filter}}],
})

describe('hierarchyFieldKind', () => {
  it('reads an array field as an array', () => {
    expect(hierarchyFieldKind(arrayType())).toBe('array')
  })

  it('reads anything else as a reference', () => {
    expect(hierarchyFieldKind(referenceType())).toBe('reference')
  })
})

describe('hierarchyFieldFilter', () => {
  it("finds a reference field's filter on its own options", () => {
    expect(hierarchyFieldFilter(referenceType())).toBe(filter)
  })

  it("finds an array field's filter on its member type's options", () => {
    expect(hierarchyFieldFilter(arrayType())).toBe(filter)
  })

  it('is undefined when the field has none', () => {
    expect(hierarchyFieldFilter(referenceType({}))).toBeUndefined()
    expect(hierarchyFieldFilter(arrayType({options: {}}))).toBeUndefined()
  })
})

describe('hierarchyFieldProblem', () => {
  it('is null for a correctly configured field of either kind', () => {
    expect(hierarchyFieldProblem(referenceType())).toBeNull()
    expect(hierarchyFieldProblem(arrayType())).toBeNull()
  })

  it('reports a missing filter', () => {
    expect(hierarchyFieldProblem(referenceType({}))).toBe('missing-filter')
    expect(hierarchyFieldProblem(arrayType({options: {}}))).toBe('missing-filter')
  })

  it('reports a filter helper that was referenced rather than called', () => {
    expect(hierarchyFieldProblem(referenceType({filter: uncalledFilter}))).toBe(
      'misconfigured-filter',
    )
    expect(hierarchyFieldProblem(arrayType({options: {filter: uncalledFilter}}))).toBe(
      'misconfigured-filter',
    )
  })

  it('reports an array of more than one member type', () => {
    expect(hierarchyFieldProblem(arrayType({options: {filter}}, {options: {}}))).toBe(
      'multi-schema',
    )
  })

  it('checks the filter first, as the array input always has: a multi-schema array whose first member has no filter is missing one', () => {
    expect(hierarchyFieldProblem(arrayType({options: {}}, {options: {filter}}))).toBe(
      'missing-filter',
    )
  })
})

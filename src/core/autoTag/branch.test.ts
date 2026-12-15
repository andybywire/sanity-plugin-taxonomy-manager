import {describe, expect, it} from 'vitest'

import {branchMembers} from './branch'
import type {RunConcept} from './run'

const concept = (
  id: string,
  broader: string[] = [],
  over: Partial<RunConcept> = {},
): RunConcept => ({
  id,
  conceptId: `${id}-cid`,
  prefLabel: id.toUpperCase(),
  top: false,
  hasNarrower: false,
  broader,
  ...over,
})

// T is a top concept; B, its branch, sits under it; L1 to L6 descend from B, one level each.
const T = concept('t', [], {top: true})
const B = concept('b', ['t'])
const levels = Array.from({length: 6}, (_, i) => concept(`l${i + 1}`, [i === 0 ? 'b' : `l${i}`]))
const SIBLING = concept('s', ['t'])
const SCHEME = [T, B, ...levels, SIBLING]

// #256: a branch-filtered field's terms, as `branchFilter`'s own query finds them.
describe('branchMembers', () => {
  it("lists the branch's narrower concepts to five levels, as branchFilter does", () => {
    expect([...branchMembers(SCHEME, 'b-cid')]).toEqual(['l1', 'l2', 'l3', 'l4', 'l5'])
  })

  it('leaves out the branch concept itself, its siblings and the top concepts', () => {
    const members = branchMembers(SCHEME, 'b-cid')
    expect(members.has('b')).toBe(false)
    expect(members.has('s')).toBe(false)
    expect(members.has('t')).toBe(false)
  })

  it('takes a concept with several broader concepts when any of them is in the branch', () => {
    const both = concept('both', ['s', 'l2'])
    expect(branchMembers([...SCHEME, both], 'b-cid').has('both')).toBe(true)
  })

  it('finds nothing for a branch no concept in the scheme carries', () => {
    expect(branchMembers(SCHEME, 'nowhere').size).toBe(0)
  })
})

import {describe, expect, it} from 'vitest'

import {
  CONCEPT_MEMBERS_QUERY,
  conceptDrafts,
  hasUnevaluated,
  memberParams,
  presenceParams,
  unevaluatedText,
  type ConceptDrafts,
} from './published'

describe('the reads', () => {
  it('asks for the scheme’s members as published, drafted and in the release, under raw', () => {
    expect(memberParams('s1', null)).toEqual({
      scheme: 's1',
      draftScheme: 'drafts.s1',
      versionScheme: '',
    })
    expect(memberParams('s1', 'rA')).toMatchObject({versionScheme: 'versions.rA.s1'})
    expect(CONCEPT_MEMBERS_QUERY).toContain('topConcepts[]._ref')
    expect(CONCEPT_MEMBERS_QUERY).toContain('concepts[]._ref')
  })

  it('then asks which of them are published, drafted, or in the release', () => {
    const members = {members: ['a', 'b'], drafted: ['a', 'b', 'c'], versioned: []}
    expect(presenceParams(members, null)).toEqual({
      ids: ['a', 'b', 'c'],
      draftIds: ['drafts.a', 'drafts.b'],
      versionIds: [],
    })
    expect(presenceParams({...members, versioned: ['d']}, 'rA').versionIds).toEqual([
      'versions.rA.a',
      'versions.rA.b',
      'versions.rA.d',
    ])
  })
})

describe('conceptDrafts', () => {
  const read = (over: Partial<Parameters<typeof conceptDrafts>[0]> = {}) => ({
    members: ['a', 'b', 'c'],
    drafted: [],
    versioned: [],
    published: ['a', 'b', 'c'],
    drafts: [],
    versions: [],
    ...over,
  })

  it('counts nothing when every member is published and nothing waits', () => {
    expect(conceptDrafts(read(), null)).toEqual({edited: [], unpublished: [], inRelease: []})
  })

  it('counts published members with unpublished changes, evaluated as published', () => {
    expect(conceptDrafts(read({drafts: ['drafts.b']}), null).edited).toEqual(['b'])
  })

  it('counts members only the scheme’s draft names, and members never published, as left out', () => {
    const drafts = conceptDrafts(
      read({
        drafted: ['a', 'b', 'c', 'd'],
        members: ['a', 'b', 'c', 'e'],
        published: ['a', 'b', 'c', 'd'],
      }),
      null,
    )
    expect(drafts.unpublished).toEqual(['d', 'e'])
  })

  it('in a release’s view, counts concepts changed or added in it, and not drafts', () => {
    const drafts = conceptDrafts(
      read({
        versioned: ['a', 'b', 'c', 'f'],
        versions: ['versions.rA.a', 'versions.rA.f'],
        drafts: ['drafts.b'],
      }),
      'rA',
    )
    expect(drafts).toEqual({edited: [], unpublished: [], inRelease: ['a', 'f']})
  })
})

describe('what isn’t evaluated, in words', () => {
  const none: ConceptDrafts = {edited: [], unpublished: [], inRelease: []}

  it('says nothing when everything is evaluated', () => {
    expect(hasUnevaluated(none)).toBe(false)
    expect(unevaluatedText(none)).toBeNull()
  })

  it('says what’s evaluated as published, and what’s left out', () => {
    const drafts = {...none, edited: ['a', 'b'], unpublished: ['c']}
    expect(hasUnevaluated(drafts)).toBe(true)
    expect(unevaluatedText(drafts)).toBe(
      '2 concepts have unpublished changes: their published versions are evaluated. 1 concept isn’t published yet, so it’s left out. Publish them to include them.',
    )
  })

  it('says a release’s changes are evaluated once it’s published', () => {
    expect(unevaluatedText({...none, inRelease: ['a']})).toBe(
      '1 concept changed or added in this release is evaluated only once the release is published.',
    )
  })
})

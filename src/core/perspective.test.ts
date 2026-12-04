import {describe, expect, it} from 'vitest'

import {inputTreePerspective, perspectiveOption} from './perspective'

describe('perspectiveOption', () => {
  it('maps the default view to the drafts perspective', () => {
    expect(perspectiveOption(undefined)).toBe('drafts')
  })

  it('maps a named perspective to a single-layer stack', () => {
    expect(perspectiveOption('published')).toEqual(['published'])
    expect(perspectiveOption('rMyRelease')).toEqual(['rMyRelease'])
  })

  // `undefined` is the sentinel ReleaseContext documents for "no perspective
  // selected". Testing truthiness instead would send an empty string to
  // `drafts` at one call site and to `['']` at another — the kind of quiet
  // divergence between two queries that this function exists to prevent.
  it('keys on undefined rather than on falsiness', () => {
    expect(perspectiveOption('')).toEqual([''])
  })
})

describe('inputTreePerspective', () => {
  // The default view is drafts, which would offer terms nobody has published.
  it('offers published terms in the default view', () => {
    expect(inputTreePerspective(undefined)).toBe('published')
  })

  // A release stack layers over published and never shows drafts, so a term
  // there is either established or shipping with the content that uses it.
  it("offers the release's terms when a release is selected", () => {
    expect(inputTreePerspective('rMyRelease')).toBe('rMyRelease')
  })

  it('keeps the published view as it is', () => {
    expect(inputTreePerspective('published')).toBe('published')
  })

  it('keys on undefined rather than on falsiness, as perspectiveOption does', () => {
    expect(inputTreePerspective('')).toBe('')
  })
})

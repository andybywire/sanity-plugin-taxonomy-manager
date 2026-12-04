import {describe, expect, it} from 'vitest'

import {
  conceptStatusMarkers,
  hasDraftVersion,
  markersForPerspective,
  rowVersionFacts,
} from './publicationStatus'

describe('hasDraftVersion', () => {
  it('reads a draft original id as having a draft', () => {
    expect(hasDraftVersion('drafts.concept-1')).toBe(true)
  })

  it('reads a published original id as having none', () => {
    expect(hasDraftVersion('concept-1')).toBe(false)
  })

  it('reads a release version as having no draft', () => {
    // A version is not a draft, and `!isPublishedId` would have called it one.
    // It matters while a row reads its facts from its own id (`rowVersionFacts`).
    expect(hasDraftVersion('versions.autumn.concept-1')).toBe(false)
  })

  it('returns false when the node carries no original id', () => {
    expect(hasDraftVersion(undefined)).toBe(false)
  })
})

describe('conceptStatusMarkers', () => {
  it('shows the draft ring before the published dot when both exist', () => {
    expect(conceptStatusMarkers({hasDraft: true, hasPublished: true})).toEqual([
      'draft',
      'published',
    ])
  })

  it('shows the published dot alone for a concept with no draft', () => {
    expect(conceptStatusMarkers({hasDraft: false, hasPublished: true})).toEqual(['published'])
  })

  it('shows the draft ring alone for a concept that has never been published', () => {
    expect(conceptStatusMarkers({hasDraft: true, hasPublished: false})).toEqual(['draft'])
  })

  it('shows nothing when neither version exists', () => {
    expect(conceptStatusMarkers({hasDraft: false, hasPublished: false})).toEqual([])
  })

  it('returns the same array for the same outcome, so a row can render it directly', () => {
    const first = conceptStatusMarkers({hasDraft: true, hasPublished: true})
    const second = conceptStatusMarkers({hasDraft: true, hasPublished: true})

    expect(first).toBe(second)
  })
})

describe('markersForPerspective', () => {
  // Studio's rule (`resolveDocumentStatusIcons`, sanity 6.20): the drafts and
  // published views describe a document's draft and published versions; a
  // release describes membership in that release, and nothing else.
  const facts = {
    hasDraft: true,
    hasPublished: true,
    inSelectedRelease: false,
    selectedReleaseType: undefined,
  }

  it('draws the publication markers in the drafts view', () => {
    expect(markersForPerspective({...facts, perspective: undefined})).toEqual([
      'draft',
      'published',
    ])
  })

  it('draws the same publication markers in the published view, as Studio does', () => {
    expect(markersForPerspective({...facts, perspective: 'published'})).toEqual([
      'draft',
      'published',
    ])
  })

  it('draws the release’s type alone for a concept with a version in the selected release', () => {
    expect(
      markersForPerspective({
        ...facts,
        perspective: 'rAsap',
        inSelectedRelease: true,
        selectedReleaseType: 'asap',
      }),
    ).toEqual(['asap'])
    expect(
      markersForPerspective({
        ...facts,
        perspective: 'rSchd',
        inSelectedRelease: true,
        selectedReleaseType: 'scheduled',
      }),
    ).toEqual(['scheduled'])
  })

  it('draws nothing in a release for a concept with no version in it, drafted or not', () => {
    expect(
      markersForPerspective({...facts, perspective: 'rAsap', selectedReleaseType: 'asap'}),
    ).toEqual([])
  })

  it('draws nothing until the selected release’s type is known, rather than guess an icon', () => {
    expect(
      markersForPerspective({...facts, perspective: 'rAsap', inSelectedRelease: true}),
    ).toEqual([])
  })

  it('returns the same array for the same outcome, so a row can render it directly', () => {
    const inRelease = {
      ...facts,
      perspective: 'rAsap',
      inSelectedRelease: true,
      selectedReleaseType: 'asap' as const,
    }
    expect(markersForPerspective(inRelease)).toBe(markersForPerspective(inRelease))
  })
})

describe('rowVersionFacts', () => {
  const versions = {
    published: {updatedAt: '2025-11-17T10:00:00Z'},
    draft: {updatedAt: '2026-02-08T09:00:00Z'},
    releases: [{release: 'rAsap', updatedAt: '2026-12-04T19:00:00Z'}],
  }

  it('reads every fact from the versions once they have landed, in any perspective', () => {
    expect(rowVersionFacts({perspective: undefined, originalId: 'drafts.c1', versions})).toEqual({
      hasDraft: true,
      hasPublished: true,
      inSelectedRelease: false,
    })
    expect(rowVersionFacts({perspective: 'rAsap', originalId: 'c1', versions})).toMatchObject({
      inSelectedRelease: true,
    })
    expect(rowVersionFacts({perspective: 'rOther', originalId: 'c1', versions})).toMatchObject({
      inSelectedRelease: false,
    })
  })

  // Until the versions land, the row's own `_originalId` already says what
  // the perspective the tree was read under knows, so no row starts unmarked.
  describe('before the versions land', () => {
    it('reads a draft in the drafts view from a drafts id, and calls anything else published', () => {
      expect(
        rowVersionFacts({perspective: undefined, originalId: 'drafts.c1', versions: undefined}),
      ).toMatchObject({hasDraft: true, hasPublished: false})
      expect(
        rowVersionFacts({perspective: undefined, originalId: 'c1', versions: undefined}),
      ).toMatchObject({hasDraft: false, hasPublished: true})
    })

    // The published view reads published documents only, so each one is.
    it('calls every row published in the published view', () => {
      expect(
        rowVersionFacts({perspective: 'published', originalId: 'c1', versions: undefined}),
      ).toMatchObject({hasDraft: false, hasPublished: true})
    })

    it('reads membership of the selected release from a version id naming it', () => {
      expect(
        rowVersionFacts({
          perspective: 'rAsap',
          originalId: 'versions.rAsap.c1',
          versions: undefined,
        }).inSelectedRelease,
      ).toBe(true)
      expect(
        rowVersionFacts({perspective: 'rAsap', originalId: 'c1', versions: undefined})
          .inSelectedRelease,
      ).toBe(false)
    })
  })
})

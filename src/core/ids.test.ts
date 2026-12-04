import {describe, expect, it} from 'vitest'

import {
  conceptReferenceStrength,
  deriveNewConceptId,
  deriveSchemeMutationTarget,
  SKOS_CONCEPT_STRENGTHEN,
} from './ids'

describe('deriveSchemeMutationTarget', () => {
  it('targets the draft id for a published scheme in the drafts view', () => {
    expect(deriveSchemeMutationTarget('scheme-1', undefined)).toEqual({
      isInRelease: false,
      releaseName: undefined,
      schemeId: 'drafts.scheme-1',
      publishedId: 'scheme-1',
    })
  })

  it('targets the draft id for a scheme that is already a draft', () => {
    expect(deriveSchemeMutationTarget('drafts.scheme-1', undefined)).toEqual({
      isInRelease: false,
      releaseName: undefined,
      schemeId: 'drafts.scheme-1',
      publishedId: 'scheme-1',
    })
  })

  it('targets the version id for a scheme already in the selected release', () => {
    expect(deriveSchemeMutationTarget('versions.rel1.scheme-1', 'rel1')).toEqual({
      isInRelease: true,
      releaseName: 'rel1',
      schemeId: 'versions.rel1.scheme-1',
      publishedId: 'scheme-1',
    })
  })

  // The case #173 found. A scheme with no version in the selected release is
  // displayed by its draft or published id, not by the version id ADR 0005
  // expected, and deriving the release from that id sent every edit made in a
  // release to drafts. The release comes from the perspective.
  it('targets the selected release when the scheme has no version in it yet', () => {
    const inRelease = {
      isInRelease: true,
      releaseName: 'rel1',
      schemeId: 'versions.rel1.scheme-1',
      publishedId: 'scheme-1',
    }
    expect(deriveSchemeMutationTarget('scheme-1', 'rel1')).toEqual(inRelease)
    expect(deriveSchemeMutationTarget('drafts.scheme-1', 'rel1')).toEqual(inRelease)
  })

  it('targets the selected release, not one the displayed id happens to name', () => {
    expect(deriveSchemeMutationTarget('versions.other.scheme-1', 'rel1').schemeId).toBe(
      'versions.rel1.scheme-1',
    )
  })

  it('targets drafts in the drafts view even when the displayed id is a version', () => {
    expect(deriveSchemeMutationTarget('versions.rel1.scheme-1', undefined).schemeId).toBe(
      'drafts.scheme-1',
    )
  })

  it('refuses to plan an edit in the published view, where editing is off', () => {
    expect(() => deriveSchemeMutationTarget('scheme-1', 'published')).toThrow(/published/)
  })
})

describe('deriveNewConceptId', () => {
  it('creates a draft id when not in a release', () => {
    expect(deriveNewConceptId('new-1', {isInRelease: false, releaseName: undefined})).toBe(
      'drafts.new-1',
    )
  })

  it('creates a version id when in a release', () => {
    expect(deriveNewConceptId('new-1', {isInRelease: true, releaseName: 'rel1'})).toBe(
      'versions.rel1.new-1',
    )
  })
})

describe('conceptReferenceStrength', () => {
  it('is a strong (non-weak) reference when the concept is published', () => {
    expect(conceptReferenceStrength('concept-1')).toEqual({_weak: false})
  })

  it('is weak + strengthen-on-publish when the concept is a draft', () => {
    expect(conceptReferenceStrength('drafts.concept-1')).toEqual({
      _weak: true,
      _strengthenOnPublish: SKOS_CONCEPT_STRENGTHEN,
    })
  })

  it('is weak + strengthen-on-publish when the concept is in a release', () => {
    expect(conceptReferenceStrength('versions.rel1.concept-1')).toEqual({
      _weak: true,
      _strengthenOnPublish: {type: 'skosConcept', template: {id: 'skosConcept'}},
    })
  })
})

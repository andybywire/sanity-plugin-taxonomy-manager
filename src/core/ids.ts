import {DocumentId, getDraftId, getPublishedId, getVersionId, isPublishedId} from '@sanity/id-utils'

import type {TaxonomyPerspective} from './ports'

/** The `_strengthenOnPublish` template applied to weak skosConcept references. */
export const SKOS_CONCEPT_STRENGTHEN = {type: 'skosConcept', template: {id: 'skosConcept'}} as const

export type SchemeMutationTarget = {
  isInRelease: boolean
  releaseName: string | undefined
  schemeId: string
  /** The scheme's published id — the Actions API `publishedId`. */
  publishedId: string
}

/**
 * Resolve the document id a scheme mutation should write to: the scheme's
 * version in the selected release, or its draft in the drafts view. Shared by
 * every concept mutation.
 *
 * The release comes from the **perspective**, the same `ReleaseContext` the
 * tree is queried under, so an edit lands in the world the editor is looking
 * at. The displayed id contributes only the scheme's identity.
 *
 * It used to come from the displayed id. ADR 0005 recorded that Studio names
 * the version in `displayed._id` before any version document exists, and on
 * Studio 6.20 it does not: a scheme with no version in the selected release is
 * displayed by its draft or published id. Every structural edit made in such a
 * release went to drafts, the new concept included
 * ([#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173)).
 * Nothing in the id said so, which is the reason not to ask it.
 *
 * The published view offers no editing, so a plan asked for there is a bug in
 * the caller. It throws rather than guess a target, since guessing wrong is how
 * an edit ends up somewhere the editor cannot see.
 */
export function deriveSchemeMutationTarget(
  displayedId: string,
  perspective: TaxonomyPerspective,
): SchemeMutationTarget {
  if (perspective === 'published') {
    throw new Error('Concept edits are not available in the published perspective')
  }
  const publishedId = getPublishedId(DocumentId(displayedId))
  const releaseName = perspective
  const isInRelease = releaseName !== undefined
  const schemeId = isInRelease ? getVersionId(publishedId, releaseName) : getDraftId(publishedId)
  return {isInRelease, releaseName, schemeId, publishedId}
}

/**
 * The id for a newly created concept, in the same release/draft context as its
 * scheme. `uuid` is supplied by the caller (kept pure/deterministic here).
 */
export function deriveNewConceptId(
  uuid: string,
  context: {isInRelease: boolean; releaseName: string | undefined},
): string {
  const docId = DocumentId(uuid)
  return context.isInRelease
    ? getVersionId(docId, context.releaseName as string)
    : getDraftId(docId)
}

export type ReferenceStrength = {
  _weak: boolean
  _strengthenOnPublish?: typeof SKOS_CONCEPT_STRENGTHEN
}

/**
 * Weak-reference flags for a reference to a concept that may not be published
 * yet. When the referenced concept is a draft or version (not published), the
 * reference must be weak and strengthened on publish so it survives until the
 * target is published.
 */
export function conceptReferenceStrength(referencedOriginalId: string): ReferenceStrength {
  const published = isPublishedId(DocumentId(referencedOriginalId))
  return published ? {_weak: false} : {_weak: true, _strengthenOnPublish: SKOS_CONCEPT_STRENGTHEN}
}

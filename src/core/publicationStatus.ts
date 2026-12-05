import {
  DocumentId,
  getVersionNameFromId,
  isDraftId,
  isVersionId,
  type VersionId,
} from '@sanity/id-utils'

import type {TaxonomyPerspective} from './ports'
import type {ReleaseType} from './releases'
import type {ConceptVersions} from './versionStatus'

/**
 * One glyph beside a row: the caution ring for a draft, the positive dot for a
 * published version. Named for what they mean, not what they look like — the
 * drawing lives in `components/interactions/ConceptStatusMarkers`.
 */
export type ConceptStatusMarker = 'draft' | 'published'

// The four outcomes, shared rather than rebuilt per call, so a row can render
// the result without it changing identity on every pass.
const DRAFT_AND_PUBLISHED: readonly ConceptStatusMarker[] = Object.freeze([
  'draft',
  'published',
] as const)
const PUBLISHED_ONLY: readonly ConceptStatusMarker[] = Object.freeze(['published'] as const)
const DRAFT_ONLY: readonly ConceptStatusMarker[] = Object.freeze(['draft'] as const)
const NEITHER: readonly ConceptStatusMarker[] = Object.freeze([] as const)

/**
 * #### Has Draft Version
 * Whether the version of a concept on screen is a draft.
 *
 * The tree is queried through the drafts perspective, which normalizes `_id` to
 * the published id and leaves the document actually read in `_originalId` — so
 * a `drafts.` prefix there is the whole fact, and no extra query is needed to
 * learn it. `conceptReferenceStrength` already reads the field this way.
 *
 * `isDraftId` rather than `!isPublishedId`: a release version is neither draft
 * nor published, and the negation would file it under drafts.
 *
 * Presence is guarded because `DocumentId` throws on an empty string; a bare
 * `drafts.` prefix would throw too, but ids come from the Content Lake, which
 * never emits one.
 *
 * Pure: reads its argument and returns a boolean.
 */
export function hasDraftVersion(originalId: string | undefined): boolean {
  if (!originalId) return false
  return isDraftId(DocumentId(originalId))
}

/**
 * #### Concept Status Markers
 * Which glyphs a row shows, in the order they are drawn.
 *
 * This is Studio's own rule for the default perspective, from
 * `resolveDocumentStatusIcons` in the `sanity` bundle: draft before published,
 * and nothing at all when neither version exists. Reproduced rather than
 * imported — the function is `@internal`, and the icons it draws with are
 * marked temporary in Studio's own source.
 *
 * Pure: reads its argument and returns one of four shared arrays.
 */
export function conceptStatusMarkers({
  hasDraft,
  hasPublished,
}: {
  hasDraft: boolean
  hasPublished: boolean
}): readonly ConceptStatusMarker[] {
  if (hasDraft && hasPublished) return DRAFT_AND_PUBLISHED
  if (hasPublished) return PUBLISHED_ONLY
  if (hasDraft) return DRAFT_ONLY
  return NEITHER
}

/**
 * A version in a release, drawn as that release's type: a bolt for ASAP, a
 * clock for scheduled, a dot for undecided. Named for the release type rather
 * than the glyph, as the publication markers are.
 */
export type ReleaseMarker = ReleaseType

/** Any glyph beside a row: a publication marker, or a release's. */
export type VersionMarker = ConceptStatusMarker | ReleaseMarker

// One shared array per release outcome, for the reason the publication
// outcomes are shared: a row renders the result without its identity changing.
const RELEASE_MARKERS: Record<ReleaseType, readonly ReleaseMarker[]> = {
  asap: Object.freeze(['asap'] as const),
  scheduled: Object.freeze(['scheduled'] as const),
  undecided: Object.freeze(['undecided'] as const),
}

/**
 * #### Markers For Perspective
 * Which glyphs a row shows in the perspective the tree is rendering.
 *
 * Studio's rule, from `resolveDocumentStatusIcons` (sanity 6.20), which splits
 * the same way. The drafts and published views describe a concept's draft and
 * published versions: {@link conceptStatusMarkers}. A release describes
 * membership in that release and nothing else: its type's marker when the
 * concept has a version in it, and no marker when it has none, whatever its
 * draft and published versions are doing. The published view is not where
 * the plugin used to stop: Studio draws the dots there too.
 *
 * Nothing is drawn in a release until the release's type is known, which
 * arrives with the release documents rather than with the tree. Guessing would
 * draw the wrong glyph and then swap it.
 *
 * Takes facts, not documents, so a row can supply them from whatever it has
 * already: a concept's `_originalId` says whether it has a draft, or a version
 * in the selected release, before any other query lands.
 *
 * Pure: reads its argument and returns one of the shared arrays.
 */
export function markersForPerspective({
  perspective,
  hasDraft,
  hasPublished,
  inSelectedRelease,
  selectedReleaseType,
}: {
  perspective: TaxonomyPerspective
  hasDraft: boolean
  hasPublished: boolean
  /** Whether the concept has a version in the selected release. */
  inSelectedRelease: boolean
  /** The selected release's type, once its document has been read. */
  selectedReleaseType: ReleaseType | undefined
}): readonly VersionMarker[] {
  if (perspective === undefined || perspective === 'published') {
    return conceptStatusMarkers({hasDraft, hasPublished})
  }
  if (!inSelectedRelease || !selectedReleaseType) return NEITHER
  return RELEASE_MARKERS[selectedReleaseType]
}

/**
 * #### Row Version Facts
 * What {@link markersForPerspective} needs to know about one row: whether the
 * concept has a draft, a published version, and a version in the selected
 * release.
 *
 * From its versions once the versions watch has answered for it — every fact,
 * in every perspective. Until then, from the row's own `_originalId`, which
 * already says what the perspective the tree was read under knows, so no row
 * starts unmarked and then gains its marker:
 *
 * - **drafts view** — a `drafts.` id is a draft, and anything else is the
 *   published document, which the drafts perspective returned for want of a
 *   draft. A drafted concept shows its ring alone until the versions say
 *   whether it was ever published, as it did before.
 * - **published view** — every row is a published document.
 * - **a release** — a `versions.<release>.` id naming the selected release is
 *   a version in it ([ADR 0005](../../docs/development/decisions/0005-hierarchy-editing.md)
 *   recorded the parallel with `drafts.`).
 *
 * Pure: reads its argument and returns the facts.
 */
export function rowVersionFacts({
  perspective,
  originalId,
  versions,
}: {
  perspective: TaxonomyPerspective
  originalId: string | undefined
  /** The concept's versions, or undefined while the watch has not answered for it. */
  versions: ConceptVersions | undefined
}): {hasDraft: boolean; hasPublished: boolean; inSelectedRelease: boolean} {
  const isRelease = perspective !== undefined && perspective !== 'published'
  if (versions) {
    return {
      hasDraft: !!versions.draft,
      hasPublished: !!versions.published,
      inSelectedRelease:
        isRelease && (versions.releases ?? []).some(({release}) => release === perspective),
    }
  }
  if (perspective === 'published') {
    return {hasDraft: false, hasPublished: true, inSelectedRelease: false}
  }
  if (isRelease) {
    const id = originalId ? DocumentId(originalId) : undefined
    return {
      hasDraft: false,
      hasPublished: false,
      inSelectedRelease:
        !!id && isVersionId(id) && getVersionNameFromId(id as VersionId) === perspective,
    }
  }
  const hasDraft = hasDraftVersion(originalId)
  return {hasDraft, hasPublished: !hasDraft, inSelectedRelease: false}
}

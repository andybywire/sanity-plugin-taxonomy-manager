/**
 * #### Published Concepts
 * AutoTag matches on published concepts only (Andy, 2026-12-18, #289), as the
 * field input offers only published concepts: the published scheme's members,
 * with their published text, whatever the panel's perspective. Sanity's docs
 * don't say whether drafts or release versions are embedded, and reading text
 * and anchor from the same published document keeps a run coherent.
 *
 * What isn't evaluated is counted here, so the panel can say so: published
 * members with unpublished changes (their published versions are evaluated),
 * members only the scheme's draft names or with no published document (left
 * out), and, in a release's view, concepts changed or added in that release.
 *
 * Two one-shot reads under `raw`: the members, then which of them exist as
 * published documents, drafts and release versions. Pure: the queries, their
 * parameters, and what they mean.
 */

import {countOf} from './count'

/** The scheme's members as published, as its draft names them, and as a release's version does. */
export const CONCEPT_MEMBERS_QUERY = `{
  "members": coalesce(*[_id == $scheme][0].topConcepts[]._ref, []) + coalesce(*[_id == $scheme][0].concepts[]._ref, []),
  "drafted": coalesce(*[_id == $draftScheme][0].topConcepts[]._ref, []) + coalesce(*[_id == $draftScheme][0].concepts[]._ref, []),
  "versioned": coalesce(*[_id == $versionScheme][0].topConcepts[]._ref, []) + coalesce(*[_id == $versionScheme][0].concepts[]._ref, [])
}`

/** What {@link CONCEPT_MEMBERS_QUERY} answers. */
export type SchemeMembers = {members: string[]; drafted: string[]; versioned: string[]}

/** Which of the members exist as published documents, drafts and release versions. */
export const CONCEPT_PRESENCE_QUERY = `{
  "published": *[_id in $ids]._id,
  "drafts": *[_id in $draftIds]._id,
  "versions": *[_id in $versionIds]._id
}`

/** What {@link CONCEPT_PRESENCE_QUERY} answers. */
export type ConceptPresence = {published: string[]; drafts: string[]; versions: string[]}

/** The members query's parameters: no release asks for no version. */
export const memberParams = (scheme: string, release: string | null) => ({
  scheme,
  draftScheme: `drafts.${scheme}`,
  versionScheme: release ? `versions.${release}.${scheme}` : '',
})

const unique = (ids: Iterable<string>) => [...new Set(ids)]

/** The presence query's parameters, from what the members query answered. */
export function presenceParams(members: SchemeMembers, release: string | null) {
  return {
    ids: unique([...members.members, ...members.drafted, ...members.versioned]),
    draftIds: unique(members.members).map((id) => `drafts.${id}`),
    versionIds: release
      ? unique([...members.members, ...members.versioned]).map((id) => `versions.${release}.${id}`)
      : [],
  }
}

/** The concepts a run doesn't evaluate as they stand, by why (#289). */
export type ConceptDrafts = {
  /** Published members with unpublished changes: their published versions are evaluated. */
  edited: string[]
  /** Members only the scheme's draft names, or with no published document: left out. */
  unpublished: string[]
  /** In a release's view: members changed in it, and concepts it adds to the scheme. */
  inRelease: string[]
}

/** Nothing waiting: every member published, and nothing pending. */
export const NO_DRAFTS: ConceptDrafts = Object.freeze({edited: [], unpublished: [], inRelease: []})

/**
 * #### Concept Drafts
 * What the two reads mean. In the default view, drafts count; in a release's
 * view, the release's versions do, and drafts don't, since the release never
 * shows them.
 *
 * @param release - the panel's release, or `null` for the default view
 */
export function conceptDrafts(
  read: SchemeMembers & ConceptPresence,
  release: string | null,
): ConceptDrafts {
  const members = unique(read.members)
  const membership = new Set(members)
  const published = new Set(read.published)
  const neverPublished = members.filter((id) => !published.has(id))
  if (release) {
    const versioned = new Set(read.versions)
    const changed = members.filter((id) => versioned.has(`versions.${release}.${id}`))
    const added = unique(read.versioned).filter((id) => !membership.has(id))
    return {edited: [], unpublished: neverPublished, inRelease: unique([...changed, ...added])}
  }
  const drafted = new Set(read.drafts)
  return {
    edited: members.filter((id) => published.has(id) && drafted.has(`drafts.${id}`)),
    unpublished: unique([
      ...unique(read.drafted).filter((id) => !membership.has(id)),
      ...neverPublished,
    ]),
    inRelease: [],
  }
}

/** Whether a run would leave anything as it stands unevaluated. */
export const hasUnevaluated = (drafts: ConceptDrafts): boolean =>
  drafts.edited.length + drafts.unpublished.length + drafts.inRelease.length > 0

const concepts = (n: number) => countOf(n, 'concept', 'concepts')

/**
 * #### Unevaluated Text
 * What a run doesn't evaluate as it stands, for the Concepts tile and the
 * confirmation before a run (#289). `null` when it evaluates everything.
 */
export function unevaluatedText(drafts: ConceptDrafts): string | null {
  const parts: string[] = []
  const {edited, unpublished, inRelease} = drafts
  if (edited.length > 0) {
    parts.push(
      `${concepts(edited.length)} ${edited.length === 1 ? 'has' : 'have'} unpublished changes: ${edited.length === 1 ? 'its published version is' : 'their published versions are'} evaluated.`,
    )
  }
  if (unpublished.length > 0) {
    parts.push(
      `${concepts(unpublished.length)} ${unpublished.length === 1 ? 'isn’t' : 'aren’t'} published yet, so ${unpublished.length === 1 ? 'it’s' : 'they’re'} left out.`,
    )
  }
  if (edited.length + unpublished.length > 0) parts.push('Publish them to include them.')
  if (inRelease.length > 0) {
    parts.push(
      `${concepts(inRelease.length)} changed or added in this release ${inRelease.length === 1 ? 'is' : 'are'} evaluated only once the release is published.`,
    )
  }
  return parts.length > 0 ? parts.join(' ') : null
}

/**
 * The release a panel perspective names, or `null` for the default view and
 * for published: the release's own changes count only in its view.
 */
export const releaseOf = (perspective: string | undefined): string | null =>
  perspective !== undefined && perspective !== 'published' ? perspective : null

/**
 * The perspective a run and the status read the scheme's concepts in: always
 * published (#289), whatever the panel's.
 */
export const CONCEPTS_PERSPECTIVE = 'published'

/** The title the tile gives it. */
export const UNEVALUATED_TITLE = 'Only published concepts are evaluated'

/** The title of the confirmation before a run that leaves some (#289). */
export const UNEVALUATED_CONFIRM_TITLE = 'Only published concepts will be evaluated'

/**
 * #### Staging Target
 * Where AutoTag stages a run's tags (#270): to a release where the project
 * has Content Releases, and to drafts otherwise.
 *
 * Sanity confirmed (relayed by Andy, 2026-12-17) that creating releases
 * through the API on a plan without Content Releases is a bug, not something
 * to rely on. The plugin had done so on the dev project (D27, ADR 0008).
 *
 * **Studio's own check, reproduced:** releases are available when the
 * project's `/features` list includes `contentReleases`, and the workspace
 * hasn't turned them off with `releases: {enabled: false}`. A list that
 * couldn't be read means drafts, as Studio treats a failed check. Studio's
 * other checks, a dry-run of the user's permission and the plan's limit on
 * active releases, are left to staging, which reports a refusal (D27).
 *
 * Pure.
 */

/** Where a run's tags are staged. */
export type StagingTarget = 'release' | 'drafts'

/** The `/features` entry Studio reads to offer releases. */
export const RELEASES_FEATURE = 'contentReleases'

/** What the check reads: the project's features, and the workspace's releases option. */
export type ReleaseSupport = {
  /** The project's `/features` list; `null` when it couldn't be read. */
  features: readonly string[] | null
  /** The workspace's `releases.enabled`, which Studio takes as true when it's left out. */
  releasesEnabled: boolean
}

/** #### Staging Target: a release when the project and workspace allow one, drafts otherwise. */
export function stagingTarget(support: ReleaseSupport): StagingTarget {
  return support.releasesEnabled && (support.features?.includes(RELEASES_FEATURE) ?? false)
    ? 'release'
    : 'drafts'
}

/**
 * #### Parse Features
 * The `/features` answer as a list of names; `null` for anything else, so an
 * answer of another shape reads as a failed check, never as releases.
 */
export function parseFeatures(raw: unknown): string[] | null {
  return Array.isArray(raw) && raw.every((name) => typeof name === 'string') ? raw : null
}

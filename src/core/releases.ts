/**
 * A Content Release's type, from its `metadata.releaseType`: published as soon
 * as it is ready, at a set time, or when somebody decides.
 */
export type ReleaseType = 'asap' | 'scheduled' | 'undecided'

/**
 * What the Tree View needs to know about an active release to mark and
 * describe a concept's version in it. Read from the release's system document
 * (`_.releases.<name>`), flattened.
 */
export type ReleaseSummary = {
  /**
   * The release's name: the `<name>` in `versions.<name>.<id>`, and the value
   * `ReleaseContext` holds when the release is the selected perspective.
   */
  name: string
  title: string | undefined
  releaseType: ReleaseType | undefined
  /** When the release was made: how undecided and ASAP releases are ordered. */
  createdAt: string
  /** When a scheduled release is set to publish, once it has been scheduled. */
  publishAt: string | undefined
  /** When a scheduled release is meant to publish, before it is scheduled. */
  intendedPublishAt: string | undefined
}

const time = (at: string) => new Date(at).getTime()

/**
 * #### Compare Releases
 * The order Studio lists releases in, as an `Array.prototype.sort` comparator:
 * undecided releases first, newest first; then scheduled ones, latest publish
 * date first, with any not yet dated after the rest; then ASAP releases,
 * newest first.
 *
 * Reproduced from `sortReleases` in the `sanity` bundle (6.20) rather than
 * imported: it is not exported. Studio's version tooltip orders a document's
 * release versions by it, so the Tree View's tooltip has to as well, or the
 * two would list the same versions in different orders.
 *
 * Pure: reads its arguments and returns a number.
 */
export function compareReleases(a: ReleaseSummary, b: ReleaseSummary): number {
  const aUndecided = a.releaseType === 'undecided'
  const bUndecided = b.releaseType === 'undecided'
  if (aUndecided !== bUndecided) return aUndecided ? -1 : 1
  if (aUndecided) return time(b.createdAt) - time(a.createdAt)

  if (a.releaseType === 'scheduled' && b.releaseType === 'scheduled') {
    const aAt = a.publishAt || a.intendedPublishAt
    const bAt = b.publishAt || b.intendedPublishAt
    if (!aAt) return 1
    if (!bAt) return -1
    return time(bAt) - time(aAt)
  }

  const aAsap = a.releaseType === 'asap'
  const bAsap = b.releaseType === 'asap'
  if (aAsap !== bAsap) return aAsap ? 1 : -1
  if (aAsap) return time(b.createdAt) - time(a.createdAt)
  return 0
}

/** The `@sanity/ui` tone a release's marker is drawn in. */
export type ReleaseTone = 'caution' | 'suggest' | 'neutral' | 'default'

/**
 * #### Release Tone
 * The tone Studio badges a release's type with — `RELEASE_TYPES_TONES` in the
 * `sanity` bundle: caution for ASAP, suggest for scheduled, neutral for
 * undecided. A release with no type gets the default tone, as Studio's
 * `getReleaseTone` gives it.
 *
 * Pure: reads its argument and returns the tone.
 */
export function releaseTone(releaseType: ReleaseType | undefined): ReleaseTone {
  switch (releaseType) {
    case 'asap':
      return 'caution'
    case 'scheduled':
      return 'suggest'
    case 'undecided':
      return 'neutral'
    default:
      return 'default'
  }
}

/** Studio's cut-off for a release title (`getReleaseTitleDetails`). */
const TITLE_LIMIT = 50

/**
 * #### Release Title
 * A release's title as Studio shows it in a version tooltip: its own title, or
 * "Untitled release"; cut at fifty characters with an ellipsis, with the whole
 * title alongside for a `title` attribute to carry.
 *
 * Counted in code points, so a title is never cut through the middle of a
 * character that takes two UTF-16 units.
 *
 * Pure: reads its argument and returns both forms.
 */
export function releaseTitle(title: string | undefined): {title: string; fullTitle: string} {
  const fullTitle = title || 'Untitled release'
  const characters = Array.from(fullTitle)
  return {
    title:
      characters.length > TITLE_LIMIT ? `${characters.slice(0, TITLE_LIMIT).join('')}…` : fullTitle,
    fullTitle,
  }
}

/** One active release as `releasesBuilder` projects it. */
export type ReleaseRow = {
  _id: string
  _createdAt: string
  publishAt?: string | null
  title?: string | null
  releaseType?: string | null
  intendedPublishAt?: string | null
}

const RELEASE_TYPES: readonly string[] = ['asap', 'scheduled', 'undecided']
const RELEASE_ID_PREFIX = '_.releases.'

/**
 * #### Releases From Rows
 * The releases query's rows as a map from each release's name to its summary.
 *
 * The name is the release document's id without its `_.releases.` prefix: the
 * `<name>` in its versions' ids, and the value `ReleaseContext` holds when it
 * is selected. Nulls become `undefined`, and a type outside the three Studio
 * makes becomes no type, which the marker and line rules leave undrawn.
 *
 * Pure: reads its argument and returns a new Map.
 */
export function releasesFromRows(rows: readonly ReleaseRow[]): Map<string, ReleaseSummary> {
  const releases = new Map<string, ReleaseSummary>()
  for (const row of rows) {
    const name = row._id.startsWith(RELEASE_ID_PREFIX)
      ? row._id.slice(RELEASE_ID_PREFIX.length)
      : row._id
    releases.set(name, {
      name,
      title: row.title ?? undefined,
      releaseType: RELEASE_TYPES.includes(row.releaseType ?? '')
        ? (row.releaseType as ReleaseType)
        : undefined,
      createdAt: row._createdAt,
      publishAt: row.publishAt ?? undefined,
      intendedPublishAt: row.intendedPublishAt ?? undefined,
    })
  }
  return releases
}

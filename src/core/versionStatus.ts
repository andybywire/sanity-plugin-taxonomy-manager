import {
  DocumentId,
  getPublishedId,
  getVersionNameFromId,
  isDraftId,
  isVersionId,
  type VersionId,
} from '@sanity/id-utils'

import type {ConceptStatusMarker, VersionMarker} from './publicationStatus'
import {compareReleases, releaseTitle, type ReleaseSummary} from './releases'

/**
 * One line of the Tree View's tooltip: a version of the concept, the marker
 * that stands for it beside the row, and when it was last written — the same
 * lines Studio's document lists show over their own publication dots.
 */
export type VersionLine = {
  marker: ConceptStatusMarker
  title: 'Published' | 'Draft'
  /** The word before the date: Studio's `document-status` phrasing. */
  verb: 'Published' | 'Created' | 'Edited'
  /** The version's `_updatedAt`, or undefined when the tree has not got it. */
  at: string | undefined
}

/**
 * #### Concept Version Lines
 * The tooltip lines for a row, one per publication marker it draws, published
 * first — Studio's order.
 *
 * Where each date comes from is the subtle part. The tree is read under
 * drafts, so a row's own timestamps are its draft's when it has one and its
 * published document's when it does not. A drafted concept's published date
 * therefore comes from the published query (`publishedAt`); an undrafted one's
 * is its own.
 *
 * A published version reads `Published {date}`. Any other reads
 * `Created {date}` when it has not been written since it was made, and
 * `Edited {date}` otherwise — `getDocumentVersionStatusTimestampKey` in Studio.
 *
 * Pure: reads its arguments and returns the lines.
 */
export function conceptVersionLines({
  markers,
  node,
  publishedAt,
}: {
  markers: readonly ConceptStatusMarker[]
  node: {_createdAt?: string; _updatedAt?: string}
  /** The published version's date from the published query, if it answered. */
  publishedAt: string | undefined
}): VersionLine[] {
  const drafted = markers.includes('draft')
  const lines: VersionLine[] = []
  if (markers.includes('published')) {
    lines.push({
      marker: 'published',
      title: 'Published',
      verb: 'Published',
      at: drafted ? publishedAt : (publishedAt ?? node._updatedAt),
    })
  }
  if (drafted) {
    const untouched = !!node._createdAt && node._createdAt === node._updatedAt
    lines.push({
      marker: 'draft',
      title: 'Draft',
      verb: untouched ? 'Created' : 'Edited',
      at: node._updatedAt,
    })
  }
  return lines
}

/** When a version was made and last written: its `_createdAt` and `_updatedAt`. */
export type VersionTimes = {createdAt?: string; updatedAt?: string}

/**
 * Every version of one concept that exists: its published document, its
 * draft, and its version in each release that has one — each with its own
 * timestamps. The shape the version data arrives in, whatever perspective the
 * tree is rendering, since the tooltip lists all of them in all of them.
 */
export type ConceptVersions = {
  published?: VersionTimes
  draft?: VersionTimes
  /** Release versions, each named by its release: the `<name>` in `versions.<name>.<id>`. */
  releases?: ReadonlyArray<VersionTimes & {release: string}>
}

/** One version of a concept, as `conceptVersionsBuilder` projects it. */
export type ConceptVersionRow = {_id: string; _createdAt?: string; _updatedAt?: string}

/**
 * #### Concept Versions From Rows
 * The versions query's rows, gathered into each concept's
 * {@link ConceptVersions} under its published id — where the tree knows the
 * concept, whichever of its versions exist. A concept created inside a release
 * has no published document and is still filed there.
 *
 * Pure: reads its argument and returns a new Map.
 */
export function conceptVersionsFromRows(
  rows: readonly ConceptVersionRow[],
): Map<string, ConceptVersions> {
  const gathered = new Map<
    string,
    {
      published?: VersionTimes
      draft?: VersionTimes
      releases?: Array<VersionTimes & {release: string}>
    }
  >()
  for (const row of rows) {
    const id = DocumentId(row._id)
    const publishedId = getPublishedId(id)
    const times: VersionTimes = {createdAt: row._createdAt, updatedAt: row._updatedAt}
    const versions = gathered.get(publishedId) ?? {}
    if (isVersionId(id)) {
      const release = getVersionNameFromId(id as VersionId)
      versions.releases = [...(versions.releases ?? []), {release, ...times}]
    } else if (isDraftId(id)) {
      versions.draft = times
    } else {
      versions.published = times
    }
    gathered.set(publishedId, versions)
  }
  return gathered
}

/**
 * One line of the Tree View's tooltip, for any kind of version — the lines
 * Studio's `DocumentVersionsStatus` draws.
 */
export type VersionStatusLine = {
  /** Unique within a concept's lines: `published`, `draft`, or `release:<name>`. */
  key: string
  marker: VersionMarker
  /** `Published`, `Draft`, or the release's title as Studio shows it. */
  title: string
  /** The whole title, which differs from `title` only when a release's was cut. */
  fullTitle: string
  /** The word before the date: Studio's `document-status` phrasing. */
  verb: 'Published' | 'Created' | 'Edited'
  /** The version's `_updatedAt`, or undefined when it is not known. */
  at: string | undefined
}

/** `Created` for a version not written since it was made, `Edited` otherwise. */
function createdOrEdited(times: VersionTimes): 'Created' | 'Edited' {
  return times.createdAt && times.createdAt === times.updatedAt ? 'Created' : 'Edited'
}

/**
 * #### Version Status Lines
 * The tooltip lines for a concept: one per version that exists, published
 * first, then the draft, then each release version in the order Studio lists
 * releases ({@link compareReleases}). The same lines in every perspective —
 * Studio's tooltip lists every version wherever it is opened, and only the
 * markers beside the row change with the perspective.
 *
 * A published version reads `Published {date}`. Any other reads
 * `Created {date}` when it has not been written since it was made, and
 * `Edited {date}` otherwise — `getDocumentVersionStatusTimestampKey` in Studio.
 * Concepts are never live-edit, so a published version is always `Published`.
 *
 * A release version is listed only when its release is among the active ones
 * in `releases` and has a type. Studio lists active releases only, and a
 * version whose release is not known, or has no type, has no glyph to draw it
 * with. Studio sets the type on every release it makes.
 *
 * Pure: reads its arguments and returns the lines.
 */
export function versionStatusLines({
  versions,
  releases,
}: {
  versions: ConceptVersions
  /** The active releases, by name. */
  releases: ReadonlyMap<string, ReleaseSummary>
}): VersionStatusLine[] {
  const lines: VersionStatusLine[] = []
  if (versions.published) {
    lines.push({
      key: 'published',
      marker: 'published',
      title: 'Published',
      fullTitle: 'Published',
      verb: 'Published',
      at: versions.published.updatedAt,
    })
  }
  if (versions.draft) {
    lines.push({
      key: 'draft',
      marker: 'draft',
      title: 'Draft',
      fullTitle: 'Draft',
      verb: createdOrEdited(versions.draft),
      at: versions.draft.updatedAt,
    })
  }
  const inReleases = (versions.releases ?? [])
    .flatMap((version) => {
      const release = releases.get(version.release)
      return release?.releaseType ? [{version, release, releaseType: release.releaseType}] : []
    })
    .sort((a, b) => compareReleases(a.release, b.release))
  for (const {version, release, releaseType} of inReleases) {
    lines.push({
      key: `release:${release.name}`,
      marker: releaseType,
      ...releaseTitle(release.title),
      verb: createdOrEdited(version),
      at: version.updatedAt,
    })
  }
  return lines
}

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

/** Whole calendar months from `earlier` to `later`, as date-fns counts them. */
function fullMonths(later: Date, earlier: Date): number {
  const months =
    (later.getFullYear() - earlier.getFullYear()) * 12 + (later.getMonth() - earlier.getMonth())
  const anchor = new Date(earlier)
  anchor.setMonth(earlier.getMonth() + months)
  return anchor.getTime() > later.getTime() ? months - 1 : months
}

/**
 * #### Version Date
 * When a version was written, phrased as Studio phrases it in the same
 * tooltip: `useRelativeTime(at, {minimal: true, useTemporalPhrase: true})`.
 *
 * - a month or more back, a date: `Feb 8`, with the year only once a whole
 *   year has passed — `Nov 17, 2025`
 * - otherwise the largest whole unit of week, day, hour, minute, second, in
 *   `Intl.RelativeTimeFormat`'s short style: `2 wk. ago`, `3 hr. ago` — with
 *   the long style for a week either way, and `numeric: 'auto'` throughout, so
 *   `last week` and `yesterday`
 * - inside ten seconds, `just now`
 *
 * Reproduced rather than imported: Studio's hook is marked `@internal`, and
 * the plugin supports a range of Studio versions. `locale` is Studio's own
 * (`useCurrentLocale().id`), so a date reads the same in both tooltips.
 *
 * Pure: `now` is passed in.
 */
export function versionDate(at: string, now: Date, locale: string): string {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return ''

  const months = fullMonths(now, date)
  if (months !== 0) {
    const withYear = Math.trunc(months / 12) !== 0
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      ...(withYear ? {year: 'numeric'} : {}),
    }).format(date)
  }

  // Negative for the past, as `Intl.RelativeTimeFormat` wants it.
  const elapsed = date.getTime() - now.getTime()
  const phrase = (count: number, unit: Intl.RelativeTimeFormatUnit) =>
    new Intl.RelativeTimeFormat(locale, {
      style: unit === 'week' && Math.abs(count) === 1 ? 'long' : 'short',
      numeric: 'auto',
    }).format(count, unit)

  const units: Array<[number, Intl.RelativeTimeFormatUnit]> = [
    [WEEK, 'week'],
    [DAY, 'day'],
    [HOUR, 'hour'],
    [MINUTE, 'minute'],
  ]
  for (const [size, unit] of units) {
    const count = Math.trunc(elapsed / size)
    if (count !== 0) return phrase(count, unit)
  }
  const seconds = Math.trunc(elapsed / SECOND)
  return Math.abs(seconds) > 10 ? phrase(seconds, 'second') : 'just now'
}

import type {ConceptStatusMarker} from './publicationStatus'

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

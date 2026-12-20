/**
 * #### Staging Preview
 * What 3. Tag's Staging Preview shows of one field (#297, D82): the documents
 * staging would give or take tags from, each with its own bar, opened under
 * the field's bar.
 *
 * - **Only documents that change** (Andy, 2026-12-19). A document left with no
 *   tags that didn't change counts in the field's "with no tags", but isn't
 *   listed.
 * - **Newest created first,** staging's default batch order (D76). Filter and
 *   sort will choose the order once staging is built.
 * - **One scale for the Preview's rows:** the room left of 0 for the most any
 *   row removes, and 0 out to the field's cap.
 * - **Each segment names its concepts,** from the scheme's published concepts.
 *
 * Pure.
 */

import type {DocumentRow, Part, PartCounts} from './overview'
import {PARTS} from './overview'
import type {BarScale} from './tagRows'

/** The orders staging can batch documents in (D76): newest created, recently updated, oldest created. */
export type PreviewOrder = 'newest' | 'updated' | 'oldest'

export const PREVIEW_ORDERS: readonly PreviewOrder[] = Object.freeze([
  'newest',
  'updated',
  'oldest',
])

/** What a row's date is compared by in each order, and which way. */
const ORDER_BY: Record<PreviewOrder, {date: 'createdAt' | 'updatedAt'; latestFirst: boolean}> = {
  newest: {date: 'createdAt', latestFirst: true},
  updated: {date: 'updatedAt', latestFirst: true},
  oldest: {date: 'createdAt', latestFirst: false},
}

/**
 * #### Preview Rows
 * A field's rows as the Preview lists them: those that change, in the order
 * given. Dates compare as Sanity writes them, ISO 8601 in UTC, so as text. A
 * tie goes by id, and a document read without its date comes last, in every
 * order.
 */
export function previewRows(
  rows: readonly DocumentRow[],
  order: PreviewOrder = 'newest',
): DocumentRow[] {
  const {date, latestFirst} = ORDER_BY[order]
  return rows
    .filter((row) => row.changed)
    .sort((a, b) => {
      const x = a[date]
      const y = b[date]
      if (x !== y) {
        if (x === undefined) return 1
        if (y === undefined) return -1
        return (x < y ? -1 : 1) * (latestFirst ? -1 : 1)
      }
      return a.document < b.document ? -1 : a.document > b.document ? 1 : 0
    })
}

/** #### Row Counts: how many of a row's concepts fall in each part, for its bar. */
export function rowCounts(row: DocumentRow): PartCounts {
  const counts = {} as PartCounts
  for (const part of PARTS) counts[part] = row.tags[part].length
  return counts
}

/**
 * #### Preview Scale
 * The scale every row of one Preview shares: room left of 0 for the most any
 * row removes, at least one tag's, and 0 out to the field's cap, or further
 * for a document keeping more than the cap under Keep existing tags.
 */
export function previewScale(rows: readonly DocumentRow[], cap: number): BarScale {
  const slots = Math.max(1, ...rows.map((row) => row.tags.removed.length))
  const reach = Math.max(
    cap,
    ...rows.map(
      ({tags}) => tags.kept.length + tags.strong.length + tags.good.length + tags.nextBest.length,
    ),
  )
  return {slots, span: slots + reach}
}

/**
 * What a concept the scheme's published concepts don't include reads as: an
 * existing tag on a concept outside the scheme, or one never published (D73).
 */
export const UNKNOWN_CONCEPT = '(not in this scheme)'

/** One part of a row, with its concepts by name. */
export type RowPart = {part: Part; concepts: string[]}

/**
 * #### Row Parts
 * A row's parts that hold any concept, in the order the bars draw them, each
 * concept by name: what each segment's tooltip lists, and what describes the
 * row to a screen reader.
 *
 * @param names - the scheme's concepts by published id (`AutoTagStatus.conceptNames`)
 */
export function rowParts(row: DocumentRow, names: ReadonlyMap<string, string>): RowPart[] {
  return PARTS.filter((part) => row.tags[part].length > 0).map((part) => ({
    part,
    concepts: row.tags[part].map((id) => names.get(id) ?? UNKNOWN_CONCEPT),
  }))
}

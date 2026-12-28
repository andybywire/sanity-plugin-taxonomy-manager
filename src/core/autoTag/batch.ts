/**
 * #### Staging Batch
 * What Tag's Filter and sort stages (#298, D76, D85): of the documents the
 * chosen fields and settings change, those eligible, in one order across every
 * chosen type, and the first of them, as many as the batch size.
 *
 * - **Filter and sort decide only what's staged** (Andy, 2026-12-20): the bars
 *   and the Staging Preview show the whole field.
 * - **Eligible** is a document that changes, under "Untagged documents only" one
 *   with no tags yet in any of the chosen fields (D76).
 * - **The orders** (D76): newest created, oldest created, last edited. Dates compare as Sanity writes them, ISO 8601 in UTC, so as text.
 *   A tie goes by id, and a document read without its date comes last.
 * - **Batch sizes** are only those below the total, from 10, and never more
 *   than a round, 1,000 (D56): all of them only up to that. The largest comes
 *   first, the default (D86).
 *
 * Pure.
 */

import {countOf, formatCount} from './count'
import {formatDate} from './match'
import {ROUND_SIZE} from './rounds'
import {
  narrowOutcome,
  type DocumentDates,
  type FieldRef,
  type RunFields,
  type RunOutcome,
} from './run'
import type {AutoTagRules} from './selection'
import {selectWithSettings, type SelectionSettings, type Thresholds} from './settings'
import {tagChanges, type DocumentChange} from './stage'
import type {StagingTarget} from './target'

/** The orders staging can batch documents in (D76, D97): newest created, oldest created, last edited. */
export type SortOrder = 'newest' | 'oldest' | 'updated'

export const SORT_ORDERS: readonly SortOrder[] = Object.freeze(['newest', 'oldest', 'updated'])

/** Each order as Filter and sort names it. */
export const SORT_LABELS: Readonly<Record<SortOrder, string>> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  updated: 'Last edited',
}

/** What a date is compared by in each order, and which way. */
const ORDER_BY: Record<SortOrder, {date: keyof DocumentDates; latestFirst: boolean}> = {
  newest: {date: 'createdAt', latestFirst: true},
  updated: {date: 'updatedAt', latestFirst: true},
  oldest: {date: 'createdAt', latestFirst: false},
}

/**
 * #### By Order
 * A comparator for documents in one of the orders: by date, an undated one
 * last, then by id.
 */
export function byOrder<T>(
  order: SortOrder,
  datesOf: (item: T) => DocumentDates | undefined,
  idOf: (item: T) => string,
): (a: T, b: T) => number {
  const {date, latestFirst} = ORDER_BY[order]
  return (a, b) => {
    const x = datesOf(a)?.[date]
    const y = datesOf(b)?.[date]
    if (x !== y) {
      if (x === undefined) return 1
      if (y === undefined) return -1
      return (x < y ? -1 : 1) * (latestFirst ? -1 : 1)
    }
    const p = idOf(a)
    const q = idOf(b)
    return p < q ? -1 : p > q ? 1 : 0
  }
}

/** The fixed batch sizes (D76, D86), smallest first, none past a round. */
export const BATCH_SIZES: readonly number[] = Object.freeze([10, 25, 50, 100, 250, 500, 1000])

/** A batch size: every eligible document, or a number of them. */
export type BatchSize = number | 'all'

/** What Filter and sort chooses. */
export type BatchOptions = {order: SortOrder; untaggedOnly: boolean; size: BatchSize}

/** Filter and sort as it opens: newest first, every document, all of them. Not kept between visits. */
export const DEFAULT_BATCH: Readonly<BatchOptions> = Object.freeze({
  order: 'newest',
  untaggedOnly: false,
  size: 'all',
})

/**
 * #### Batch Sizes
 * Those offered for a number of eligible documents: all of them first, the
 * default, then each fixed size below the total, largest first (Andy's
 * review, D86).
 */
export function batchSizes(eligible: number): BatchSize[] {
  return [
    ...(eligible <= ROUND_SIZE ? (['all'] as const) : []),
    ...BATCH_SIZES.filter((size) => size < eligible).reverse(),
  ]
}

/** #### Batch Size For: the size chosen while it's offered; otherwise all of them, or 1,000 past that. */
export function batchSizeFor(chosen: BatchSize, eligible: number): BatchSize {
  const offered = batchSizes(eligible)
  if (offered.includes(chosen)) return chosen
  return eligible <= ROUND_SIZE ? 'all' : ROUND_SIZE
}

/** #### Batch Count: how many documents a size stages, never more than a round. */
export function batchCount(size: BatchSize, eligible: number): number {
  return Math.min(size === 'all' ? eligible : size, eligible, ROUND_SIZE)
}

/**
 * What staging would do: every eligible document, in order; the batch staged;
 * and how many of the documents that change hold no tags yet, whether or not
 * only they're kept, for "Untagged documents only" to be off with none.
 */
export type StagingPlan = {
  eligible: DocumentChange[]
  batch: DocumentChange[]
  untagged: number
}

/**
 * #### Batch From
 * @param changes - the documents that change, in the order the run read them
 * @param context.untagged - whether a document holds no tags yet in the chosen fields
 */
export function batchFrom(
  changes: readonly DocumentChange[],
  context: {dates: ReadonlyMap<string, DocumentDates>; untagged: (document: string) => boolean},
  options: BatchOptions,
): StagingPlan {
  const untagged = changes.filter((change) => context.untagged(change.document))
  const eligible = [...(options.untaggedOnly ? untagged : changes)].sort(
    byOrder(
      options.order,
      (change) => context.dates.get(change.document),
      (change) => change.document,
    ),
  )
  const size = batchSizeFor(options.size, eligible.length)
  return {
    eligible,
    batch: eligible.slice(0, batchCount(size, eligible.length)),
    untagged: untagged.length,
  }
}

/** #### Untagged In: whether a document holds no tags in any field of these, as the run read them. */
export function untaggedIn(fields: RunFields): (document: string) => boolean {
  return (document) =>
    [...(fields.get(document)?.values() ?? [])].every((input) => input.state.existing.length === 0)
}

/**
 * #### Plan Staging
 * The documents staging would change, and the batch it stages: the panel counts
 * with it, and the run holder stages with it, so what's staged is what the
 * button counted.
 *
 * @param input.fields - the fields chosen to stage; every field the run covered when omitted
 * @param input.batch - Filter and sort; every document, in read order, when omitted
 * @throws Error when the rules refuse the settings, as `selectWithSettings` does
 */
export function planStaging(input: {
  outcome: RunOutcome
  rules: Readonly<AutoTagRules>
  thresholds: Thresholds
  settings: Readonly<SelectionSettings>
  fields?: readonly FieldRef[]
  batch?: BatchOptions
}): StagingPlan {
  const {outcome, rules, thresholds, settings, fields, batch} = input
  const narrowed = fields ? narrowOutcome(outcome, fields) : outcome
  const changes = tagChanges(selectWithSettings(narrowed, rules, thresholds, settings))
  const untagged = untaggedIn(narrowed.fields)
  if (!batch) {
    return {
      eligible: changes,
      batch: changes,
      untagged: changes.filter((change) => untagged(change.document)).length,
    }
  }
  return batchFrom(changes, {dates: outcome.dates, untagged}, batch)
}

/** #### Batch Size Label: "All 107 documents", "1,000 documents". */
export function batchSizeLabel(size: BatchSize, eligible: number): string {
  return size === 'all'
    ? `All ${countOf(eligible, 'document', 'documents')}`
    : countOf(size, 'document', 'documents')
}

/**
 * #### Stage Label
 * The button's text (D76): "Create {n} draft documents", or "Add {n} documents
 * to a release" where releases are supported; while that's being read,
 * neither.
 */
export function stageLabel(count: number, target: StagingTarget | null): string {
  if (target === 'drafts') return `Create ${countOf(count, 'draft document', 'draft documents')}`
  if (target === 'release') return `Add ${countOf(count, 'document', 'documents')} to a release`
  return `Stage ${countOf(count, 'document', 'documents')}`
}

/**
 * #### Release Title
 * A release's title until the New release dialog comes (D85): the scheme's
 * title and the day, "AutoTag: Human Past, Dec 20, 2026".
 */
export function releaseTitle(schemeTitle: string | null | undefined, at: string): string {
  return `AutoTag: ${schemeTitle || 'Untitled scheme'}, ${formatDate(at)}`
}

/**
 * #### Draft Edits Note
 * Said before staging to a release (Andy, D134): a document goes in from its
 * draft (D27), so edits an author hasn't published go into the release too.
 */
export const draftEditsNote = (n: number): string =>
  `${formatCount(n)} of these documents ${n === 1 ? 'has' : 'have'} unpublished edits. Those edits will be included in the release.`

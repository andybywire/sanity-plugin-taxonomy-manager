/**
 * #### Run Overview
 * Everything the panel shows of one selection (#262, D46, D47): the Tag
 * overview's tiles and its tags-per-document chart in Matching Behavior, and
 * in Document Staging each field's single-line bar and the Staging Preview's
 * rows.
 *
 * The panel reads it from the run's whole selection, every field the run
 * covered: the fields checked in Document Staging never narrow it (D47). Only
 * staging is narrowed to them.
 *
 * **A field's tags after staging fall into five parts,** the order the bars
 * draw them ({@link PARTS}): removed, then kept, then new strong, good and next
 * best matches.
 *
 * - **A new tag's strength** is its score against the thresholds the selection
 *   was made with. A field's minimum tag is always next best, whatever it
 *   scores: it's there only because the field had too few of the matches it
 *   takes (D46). Under strong matches it can be a good one (D110).
 * - **Kept** counts every tag that stays, pinned ones included.
 * - **A document that both gains and loses a tag counts as losing one,** in the
 *   tags-per-document chart: removals are what an editor checks.
 * - **A document has no tags** when none of its fields holds one. A field left
 *   empty in a document that has tags elsewhere shows in that field's own
 *   count.
 *
 * Pure.
 */

import type {RunOutcome, RunSelection} from './run'
import {fieldCap, type FieldPlan} from './selection'
import type {Thresholds} from './settings'

/** The parts of a field's tags after staging. */
export type Part = 'removed' | 'kept' | 'strong' | 'good' | 'nextBest'

/** The parts, in the order the bars draw them: removed first, left of 0. */
export const PARTS: readonly Part[] = Object.freeze([
  'removed',
  'kept',
  'strong',
  'good',
  'nextBest',
])

/** A number for each part. */
export type PartCounts = Record<Part, number>

/** How a document's tags change, for the tags-per-document chart. */
export type DocumentStatus = 'unchanged' | 'gains' | 'loses'

/** One document's field, as a Staging Preview row shows it. */
export type DocumentRow = {
  /** Published id: the row's link opens it. */
  document: string
  /** When the document was created and last updated, where the run read them (#297). */
  createdAt?: string
  updatedAt?: string
  /** The concepts in each part, by published id, for their names on hover. */
  tags: Record<Part, string[]>
  /** It gains or loses a tag. */
  changed: boolean
}

/** One field of one document type, as Document Staging shows it. */
export type FieldSummary = {
  documentType: string
  field: string
  /** The most tags it takes: the smaller of its own limit and the max (`fieldCap`). */
  cap: number
  /** Documents of the type that have the field. */
  documents: number
  /** Each part, over every document. */
  totals: PartCounts
  /** Each part, per document: the single-line bar, removed tags left of 0. */
  averages: PartCounts
  /** The tags a document's field holds after staging, on average: kept and new. */
  averageAfter: number
  /** Documents whose field gains or loses a tag. */
  changed: number
  /** Documents whose field is left with no tags. */
  empty: number
  /** One per document, in the order the run read them. */
  rows: DocumentRow[]
}

/** The Tag overview, over every field the run covered. */
export type TagOverview = {
  newTags: {strong: number; good: number; nextBest: number}
  existingTags: {kept: number; removed: number}
  documents: {
    /** Documents with a field that gains or loses a tag: the ones staging writes. */
    changed: number
    /** Documents left with no tags in any of their fields. */
    noTags: number
  }
  /**
   * By the tags a document holds after staging, summed across its fields:
   * how many documents end with that many, by how they change. Indexed by the
   * number of tags, from 0 to the most any document holds; the panel chooses
   * its buckets.
   */
  tagsPerDocument: Record<DocumentStatus, number>[]
}

export type RunOverview = {overview: TagOverview; fields: FieldSummary[]}

const noCounts = (): PartCounts => ({removed: 0, kept: 0, strong: 0, good: 0, nextBest: 0})

/** A field's tags after staging, by part. */
function partsOf(plan: FieldPlan, thresholds: Thresholds): Record<Part, string[]> {
  const parts: Record<Part, string[]> = {
    removed: plan.removed.map((r) => r.concept),
    kept: [],
    strong: [],
    good: [],
    nextBest: [],
  }
  for (const tag of plan.tags) {
    if (tag.status === 'kept') parts.kept.push(tag.concept)
    else if (tag.slot.kind === 'minimum' || tag.score === null || tag.score < thresholds.good) {
      parts.nextBest.push(tag.concept)
    } else if (tag.score >= thresholds.strong) parts.strong.push(tag.concept)
    else parts.good.push(tag.concept)
  }
  return parts
}

const after = (parts: Record<Part, string[]>) =>
  parts.kept.length + parts.strong.length + parts.good.length + parts.nextBest.length

/**
 * #### Overview Of
 * @param outcome - the run's outcome, for each document's type and dates and
 *   each field's own limit
 * @param selection - one selection from it (`selectWithSettings`): the whole
 *   run's, not one narrowed to the fields checked for staging
 * @param thresholds - the strong and good thresholds the selection was made
 *   with
 * @param max - the max the selection was made with, for each field's cap
 */
export function overviewOf(
  outcome: Pick<RunOutcome, 'fields' | 'types' | 'dates'>,
  selection: RunSelection,
  thresholds: Thresholds,
  max: number,
): RunOverview {
  const overview: TagOverview = {
    newTags: {strong: 0, good: 0, nextBest: 0},
    existingTags: {kept: 0, removed: 0},
    documents: {changed: 0, noTags: 0},
    tagsPerDocument: [],
  }
  const fields = new Map<string, FieldSummary>()

  for (const [document, plans] of selection) {
    const type = outcome.types.get(document) ?? ''
    const dates = outcome.dates.get(document)
    let tags = 0
    let gains = false
    let loses = false
    for (const [field, plan] of plans) {
      const parts = partsOf(plan, thresholds)
      const changed = plan.removed.length + plan.tags.filter((t) => t.status === 'added').length > 0
      const held = after(parts)
      tags += held
      gains ||= parts.strong.length + parts.good.length + parts.nextBest.length > 0
      loses ||= parts.removed.length > 0

      overview.newTags.strong += parts.strong.length
      overview.newTags.good += parts.good.length
      overview.newTags.nextBest += parts.nextBest.length
      overview.existingTags.kept += parts.kept.length
      overview.existingTags.removed += parts.removed.length

      const key = `${type}\u0000${field}`
      let summary = fields.get(key)
      if (!summary) {
        const limit = outcome.fields.get(document)?.get(field)?.state.limit ?? null
        summary = {
          documentType: type,
          field,
          cap: fieldCap(limit, max),
          documents: 0,
          totals: noCounts(),
          averages: noCounts(),
          averageAfter: 0,
          changed: 0,
          empty: 0,
          rows: [],
        }
        fields.set(key, summary)
      }
      summary.documents += 1
      for (const part of PARTS) summary.totals[part] += parts[part].length
      if (changed) summary.changed += 1
      if (held === 0) summary.empty += 1
      summary.rows.push({document, ...dates, tags: parts, changed})
    }

    if (gains || loses) overview.documents.changed += 1
    if (tags === 0) overview.documents.noTags += 1
    while (overview.tagsPerDocument.length <= tags) {
      overview.tagsPerDocument.push({unchanged: 0, gains: 0, loses: 0})
    }
    const status: DocumentStatus = loses ? 'loses' : gains ? 'gains' : 'unchanged'
    overview.tagsPerDocument[tags][status] += 1
  }

  for (const summary of fields.values()) {
    for (const part of PARTS) summary.averages[part] = summary.totals[part] / summary.documents
    summary.averageAfter =
      (summary.totals.kept +
        summary.totals.strong +
        summary.totals.good +
        summary.totals.nextBest) /
      summary.documents
  }
  return {overview, fields: [...fields.values()]}
}

/**
 * #### Tag Rows
 * What Tag shows of each document type and field (#295, D77), from Andy's
 * Figma ("Auto Tag — New Use, Happy Path 3"): the field's label, its bar, the
 * summary beneath it, and the row's status icon with what its tooltip lists.
 *
 * **The bar puts removed tags left of 0,** on the same scale as the tags added
 * (Andy, 2026-12-19), and every bar in the section shares one zero and one
 * width per tag: {@link removedSlots} leaves the same room left of 0 for each.
 *
 * **A row's status icon** shows its most serious reason, as Match's tiles
 * do (D97): it can't be tagged, then a warning, then info. Its details list
 * every reason, most serious first; info alone is the count's tooltip (#308).
 * A row with nothing to say has neither (D78). Message wording follows `notices-and-alerts.md`.
 *
 * Pure.
 */

import {countOf, formatCount} from './count'
import type {FieldSummary, Part, PartCounts} from './overview'
import {PARTS} from './overview'
import type {Coverage, FieldWarning} from './readiness'
import {fieldCap} from './selection'
import {MAX_TAG_COUNT} from './settings'
import type {FieldStatus} from './status'
import type {StagingTarget} from './target'

/** One part of a bar, in tags: removed runs from below 0 up to it, the rest from 0. */
export type BarSegment = {part: Part; from: number; to: number}

/** A status icon's level, most serious first: it decides the icon. */
export type RowLevel = 'blocked' | 'warning' | 'info'

/** One reason a row shows, for its details or its count's tooltip. */
export type RowNote = {level: RowLevel; title: string | null; text: string}

/** A row's icon and its reasons, most serious first. */
export type RowStatus = {level: RowLevel; notes: RowNote[]}

const LEVELS: readonly RowLevel[] = ['blocked', 'warning', 'info']

/** Room for a rounding error in an average, so 1.0000001 removed doesn't take two slots. */
const EPSILON = 1e-9

/**
 * #### Removed Slots
 * How many tags left of 0 every bar keeps: one, or more where a field removes
 * more than one tag a document on average, so every bar shares its zero.
 */
export function removedSlots(summaries: readonly Pick<FieldSummary, 'averages'>[]): number {
  return Math.max(1, ...summaries.map((s) => Math.ceil(s.averages.removed - EPSILON)))
}

/**
 * A full row's span in tags (Andy's review, D79): one left of 0, 0 to the
 * panel's largest max, and one past it. The max counts a field's existing tags,
 * so a field ends at its cap, except under Keep existing tags, where a
 * document already holding more than the max keeps them all: the room past
 * the max is for that.
 */
export const BAR_SPAN = MAX_TAG_COUNT + 2

/** The scale every bar in Tag shares: the tags left of 0, and the tags a full row spans. */
export type BarScale = {slots: number; span: number}

/**
 * #### Bar Scale
 * Every bar's scale (D77, D79): {@link removedSlots} left of 0, and
 * {@link BAR_SPAN} tags to a full row, so a field with a max of 1 draws a short
 * bar. A field that needs more room, removing more than one tag a document on
 * average or keeping more than {@link BAR_SPAN} allows, widens the span, and
 * every bar scales down with it to fit.
 */
export function barScale(summaries: readonly Pick<FieldSummary, 'averages' | 'cap'>[]): BarScale {
  const slots = removedSlots(summaries)
  const reach = summaries.map((s) => {
    const {kept, strong, good, nextBest} = s.averages
    return Math.max(s.cap, Math.ceil(kept + strong + good + nextBest - EPSILON))
  })
  return {slots, span: Math.max(BAR_SPAN, ...reach.map((r) => slots + r))}
}

/** #### Bar Segments: a field's parts, per document, in the order {@link PARTS} draws them. */
export function barSegments(averages: PartCounts): BarSegment[] {
  const segments: BarSegment[] = []
  let end = 0
  for (const part of PARTS) {
    const size = averages[part]
    if (size <= 0) continue
    if (part === 'removed') {
      segments.push({part, from: -size, to: 0})
      continue
    }
    segments.push({part, from: end, to: end + size})
    end += size
  }
  return segments
}

/** #### Bar Ticks: every whole number from the slots left of 0 to the field's cap. */
export function barTicks(slots: number, cap: number): number[] {
  return Array.from({length: slots + cap + 1}, (_, i) => i - slots)
}

/** To one decimal, half up: `toFixed` alone takes 2.65 to 2.6, its binary value being just under. */
const tenths = (n: number) => (Math.round(n * 10) / 10).toFixed(1)

/**
 * #### Summary Lines
 * The two lines beneath a field's bar, which the panel sets on one line where
 * it fits: "2.7 average · 42 new · 15 removed" and "38 of 73 documents change
 * · 1 with no tags". Documents, not the type's name, which doesn't pluralize
 * reliably (Andy, 2026-12-19).
 */
export function summaryLines(summary: FieldSummary): {tags: string; documents: string} {
  const {totals, documents, changed, empty} = summary
  const added = totals.strong + totals.good + totals.nextBest
  return {
    tags: `${tenths(summary.averageAfter)} average · ${formatCount(added)} new · ${formatCount(totals.removed)} removed`,
    documents: `${formatCount(changed)} of ${countOf(documents, 'document', 'documents')} ${changed === 1 ? 'changes' : 'change'} · ${formatCount(empty)} with no tags`,
  }
}

/**
 * #### Field Label
 * "Field: Themes · max 6 tags": the most tags it takes under the panel's max
 * (`fieldCap`), "1 tag" for a single reference, and no max for a field AutoTag
 * is off for, where none applies.
 */
export function fieldLabel(
  field: Pick<FieldStatus, 'fieldTitle' | 'autoTag' | 'limit'>,
  max: number,
): string {
  if (!field.autoTag) return `Field: ${field.fieldTitle}`
  const cap = fieldCap(field.limit, max)
  return `Field: ${field.fieldTitle} · ${cap === 1 ? '1 tag' : `max ${cap} tags`}`
}

const OFF = 'AutoTag is off for this field. Turn it on with autoTag in the field’s filter.'

/** D60's field warnings, worded as `notices-and-alerts.md` has them. */
function warningNote(warning: FieldWarning, field: FieldStatus): RowNote {
  const {fieldTitle: name, documentTitle: type} = field
  switch (warning) {
    case 'tags-embedded':
      return {
        level: 'warning',
        title: 'This field’s tags are embedded',
        text: `The embeddings projection includes ${name}, so tagging changes what’s embedded. Each document tagged counts as edited, and costs searches to match again, and its own tags shape its matches. Take ${name} out of the projection for ${type}.`,
      }
    case 'branch-missing':
      return {
        level: 'warning',
        title: 'This field’s branch isn’t in the scheme',
        text: `${name} is filtered to a branch that no concept in this scheme carries, so there’s nothing to propose for it, in AutoTag or in the field itself. Check the branch in the field’s filter.`,
      }
    case 'branch-empty':
      return {
        level: 'warning',
        title: 'This field’s branch has no terms',
        text: `${name} is filtered to a branch with no concepts beneath it, so there’s nothing to propose for it. Add narrower concepts to the branch, or filter the field to another branch.`,
      }
  }
}

/**
 * #### Field Notes
 * What's said of one field: it can't be tagged, with AutoTag off or always
 * read-only; or its warnings (D60).
 */
export function fieldNotes(field: FieldStatus): RowNote[] {
  if (!field.autoTag) return [{level: 'blocked', title: 'AutoTag disabled', text: OFF}]
  if (field.readOnly === true) {
    return [
      {
        level: 'blocked',
        title: 'Read-only',
        text: `${field.fieldTitle} is always read-only, so AutoTag can’t write to it.`,
      },
    ]
  }
  return field.warnings.map((warning) => warningNote(warning, field))
}

/**
 * #### Type Notes
 * What's said of one document type: how it's embedded (D74); that a type that
 * publishes on edit can't be staged to drafts (D54, D85); its documents new
 * since the last refresh, left out until they're matched; and those edited
 * since, tagged from their last scores (D94).
 */
export function typeNotes(input: {
  documentTitle: string
  coverage: Coverage
  /** Embeddings are on with no projection: every document is embedded whole. */
  wholeDocuments: boolean
  liveEdit: boolean
  /** Where staging goes, or `null` while that's read. */
  staging: StagingTarget | null
  /** Its documents added and edited since the last run, while a refresh waits. */
  changes: {added: number; edited: number} | null
}): RowNote[] {
  const {documentTitle: type} = input
  const notes: RowNote[] = []
  if (input.coverage === 'unprojected') {
    notes.push(
      input.wholeDocuments
        ? {
            level: 'warning',
            title: 'Document embedded whole',
            text: `With no embeddings projection, “${type}” is embedded whole. Expect weaker matches.`,
          }
        : {
            level: 'blocked',
            title: 'Not embedded',
            text: `“${type}” isn’t in the embeddings projection, so its documents aren’t embedded and can’t be matched. Add it to the projection.`,
          },
    )
  } else if (input.coverage === 'unknown') {
    notes.push({
      level: 'info',
      title: `Couldn’t tell how ${type} is embedded`,
      text: `There’s no ${type} document yet to test the projection against.`,
    })
  }
  // Can't be chosen where staging goes to drafts (D85), which D77 left a warning.
  if (input.liveEdit && input.staging === 'drafts') {
    notes.push({
      level: 'blocked',
      title: 'Publishes on edit',
      text: `“${type}” publishes on edit, so its changes can’t be staged as drafts.`,
    })
  }
  const added = input.changes?.added ?? 0
  const edited = input.changes?.edited ?? 0
  if (added > 0) {
    notes.push({
      level: 'warning',
      title: 'New since the last refresh',
      text: `${countOf(added, 'new document has', 'new documents have')} no matches yet. ${added === 1 ? 'It’s' : 'They’re'} left out until the matches are refreshed.`,
    })
  }
  if (edited > 0) {
    notes.push({
      level: 'info',
      title: 'Edited since the last refresh',
      text: `${countOf(edited, 'document', 'documents')} edited since the last refresh ${edited === 1 ? 'is tagged from its' : 'are tagged from their'} last matches.`,
    })
  }
  return notes
}

/**
 * #### Row Status
 * A row's icon, from its most serious note, and its tooltip's notes, most
 * serious first; `null` for a row with nothing of its own to say, which has
 * no icon. The summary isn't among the notes: it's in plain text beneath the
 * bar, and a tooltip repeating it was duplicative (Andy's review, D78).
 */
export function rowStatus(notes: readonly RowNote[]): RowStatus | null {
  if (notes.length === 0) return null
  const sorted = [...notes].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))
  return {level: sorted[0].level, notes: sorted}
}

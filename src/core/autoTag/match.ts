/**
 * #### Match
 * What the panel's 1. Match section shows (#286, Figma "Auto Tag — New Use,
 * Happy Path 3" to "5"): three status tiles, whether a refresh is advised, and
 * what recalibrating does. The wording of every message is drafted in
 * `notices-and-alerts.md`, which is where it's tuned.
 *
 * Pure.
 */

import {recalibrationAdvice, type RecalibrationAdvice} from './calibration'
import {UNEVALUATED_TITLE, unevaluatedText} from './published'
import {isTaggable} from './fields'
import {lacking} from './gettingStarted'
import type {RunChanges, RunOutcome, RunPlan} from './run'
import {forwardGroupCount} from './search'
import type {AutoTagStatus, FieldStatus} from './status'

/** A tile's status icon: something new or edited to refresh, something costing results, or neither. */
export type TileIcon = 'refresh' | 'warning' | 'ok'

/** One message in a tile's tooltip. */
export type TileNote = {title?: string; text: string}

export type MatchTile = {
  label: string
  value: string
  /** `null` until a plan says what changed. */
  note: string | null
  icon: TileIcon
  tooltip: TileNote[]
}

export type MatchTiles = {calibration: MatchTile; concepts: MatchTile; documents: MatchTile}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "Dec 7, 2026", as Figma writes a date. */
export const formatDate = (at: string) =>
  new Date(at).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})

/**
 * #### Documents In Scope
 * The documents a run scores: those of each type a field AutoTag can tag is
 * on, counted once a type. A type not counted yet counts none.
 */
export function documentsInScope(fields: readonly FieldStatus[]): number {
  const counts = new Map<string, number>()
  for (const field of fields) {
    if (isTaggable(field)) counts.set(field.documentType, field.documents ?? 0)
  }
  return [...counts.values()].reduce((sum, n) => sum + n, 0)
}

/** A full pass's searches: one per candidate for every 199 documents (D64). */
export const fullPassCost = (candidates: number, documents: number): number =>
  candidates * forwardGroupCount(documents)

const total = (part: {added: readonly unknown[]; edited: readonly unknown[]}) =>
  part.added.length + part.edited.length

/** "1 new and 2 edited since the last run. Refresh matches to score them." */
function changedNote(part: {added: readonly unknown[]; edited: readonly unknown[]}): TileNote {
  const added = part.added.length
  const edited = part.edited.length
  const what = [added > 0 ? `${added} new` : '', edited > 0 ? `${edited} edited` : '']
    .filter(Boolean)
    .join(' and ')
  return {
    text: `${what} since the last run. Refresh matches to score ${total(part) === 1 ? 'it' : 'them'}.`,
  }
}

/**
 * #### Match Tiles
 * Calibration, Concepts and Documents, as Figma draws them, or `null` before
 * the first run, which has no calibration to show.
 *
 * - **Calibration:** when, and from how many documents. A warning when
 *   recalibrating is advised (D59): Sanity's embedding model changed, or the
 *   calibration is thin with 20 documents in scope. Otherwise its tooltip says
 *   what recalibrating costs (D46).
 * - **Concepts:** the published ones that can tag (#289). A warning when some
 *   aren't evaluated as they stand (unpublished changes, not published, or
 *   changed in the release), have no definition, no example or too much text,
 *   weren't matched (not embedded yet), or are embedded whole.
 * - **Documents:** those in scope. A warning when a run couldn't score some
 *   (D63).
 * - **Something new or edited** takes the refresh icon, ahead of any warning.
 *
 * @param changes - what the plan found changed, or `null` with no plan yet
 * @param outcome - the run's, when there is one: what it skipped and couldn't score
 */
export function matchTiles(input: {
  status: AutoTagStatus
  changes: RunChanges | null
  outcome: Pick<RunOutcome, 'skipped' | 'unscored'> | null
}): MatchTiles | null {
  const {status, changes, outcome} = input
  const {calibration, concepts: counts, readiness} = status
  if (!calibration) return null
  const inScope = documentsInScope(status.fields)
  const cost = fullPassCost(counts.canTag, inScope)
  const date = formatDate(calibration.at)

  const advice = calibrationAdvised(status)
  const calibrationTile: MatchTile = {
    label: 'Calibration',
    value: date,
    note: plural(calibration.documents, 'document', 'documents'),
    icon: advice ? 'warning' : 'ok',
    tooltip: [
      advice?.reason === 'model'
        ? {
            title: 'Sanity’s embedding model seems to have changed',
            text: `${advice.moved} of ${advice.compared} concepts matched their own text differently on ${formatDate(advice.at)}. Scores from before and after don’t compare, so matches may be off. Recalibrate to measure them again: ${plural(cost, 'search', 'searches')}.`,
          }
        : advice?.reason === 'thin'
          ? {
              title: 'Recalibrate when you can',
              text: `The matching was calibrated on ${calibration.documents} documents, too few to be reliable. With ${advice.documents} in scope now, recalibrating would set it properly: ${plural(cost, 'search', 'searches')}.`,
            }
          : {
              text: `Calibrated on ${date} from ${plural(calibration.documents, 'document', 'documents')}. Recalibrating searches every concept over every document again, ${plural(cost, 'search', 'searches')}, and can change a few borderline tags though no content did.`,
            },
    ],
  }

  const conceptWarnings: TileNote[] = []
  // Only published concepts are evaluated (#289): say first what isn't.
  const unevaluated = unevaluatedText(status.drafts)
  if (unevaluated) conceptWarnings.push({title: UNEVALUATED_TITLE, text: unevaluated})
  if (counts.noDefinition > 0) {
    conceptWarnings.push({
      text: `${lacking(counts.noDefinition, counts.canTag, 'definition')} A short definition, the kind of thing it is and what sets it apart, improves its matches more than any setting.`,
    })
  }
  if (counts.noExample > 0) {
    conceptWarnings.push({
      text: `${lacking(counts.noExample, counts.canTag, 'example')} A short, typical example improves its matches.`,
    })
  }
  if (counts.tooLong > 0) {
    conceptWarnings.push({
      text: `${counts.tooLong} of ${counts.canTag} concepts run past about 2,500 characters of label, definition, scope note and example, and the rest isn’t read.`,
    })
  }
  const skipped = outcome?.skipped.length ?? 0
  if (skipped > 0) {
    conceptWarnings.push({
      title: `${plural(skipped, 'concept wasn’t', 'concepts weren’t')} matched`,
      text: 'Their own documents aren’t in the embeddings index yet, which happens just after a concept is created or edited. Refresh once embeddings are ready.',
    })
  }
  if (readiness.problems.includes('concepts-not-projected')) {
    conceptWarnings.push({
      title: 'Concepts aren’t embedded',
      text: 'The dataset’s embeddings projection leaves out concepts, so they aren’t embedded and AutoTag can’t measure a match against them. Add skosConcept to the projection.',
    })
  }
  if (readiness.warnings.includes('concepts-coverage-unknown')) {
    conceptWarnings.push({
      title: 'Couldn’t tell how concepts are embedded',
      text: 'There was no concept to test the projection against, or the test failed.',
    })
  }
  const conceptsChanged = changes ? total(changes.concepts) : 0
  const conceptsTile: MatchTile = {
    label: 'Concepts',
    value: `${counts.canTag} in scheme`,
    note: changes ? `${conceptsChanged} new or edited` : null,
    icon: conceptsChanged > 0 ? 'refresh' : conceptWarnings.length > 0 ? 'warning' : 'ok',
    tooltip: [
      ...(changes && conceptsChanged > 0 ? [changedNote(changes.concepts)] : []),
      ...conceptWarnings,
      ...(conceptsChanged === 0 && conceptWarnings.length === 0
        ? [{text: `All ${counts.canTag} concepts that can tag have a definition and an example.`}]
        : []),
    ],
  }

  const unscored = outcome?.unscored.length ?? 0
  const documentsChanged = changes ? total(changes.documents) : 0
  const documentWarnings: TileNote[] =
    unscored > 0
      ? [
          {
            title: `${plural(unscored, 'document wasn’t', 'documents weren’t')} matched`,
            text: 'AutoTag has no score for them yet, so they get no tags this time. They may not be embedded yet; the next refresh tries them again.',
          },
        ]
      : []
  const documentsTile: MatchTile = {
    label: 'Documents',
    value: `${inScope} in scope`,
    note: changes ? `${documentsChanged} new or edited` : null,
    icon: documentsChanged > 0 ? 'refresh' : documentWarnings.length > 0 ? 'warning' : 'ok',
    tooltip: [
      ...(changes && documentsChanged > 0 ? [changedNote(changes.documents)] : []),
      ...documentWarnings,
      ...(documentsChanged === 0 && documentWarnings.length === 0
        ? [{text: 'Every document in scope has its matches.'}]
        : []),
    ],
  }

  return {calibration: calibrationTile, concepts: conceptsTile, documents: documentsTile}
}

/** "4 documents and 1 concept", leaving out a part with none. */
const counted = (documents: number, concepts: number) =>
  [
    ...(documents > 0 ? [plural(documents, 'document', 'documents')] : []),
    ...(concepts > 0 ? [plural(concepts, 'concept', 'concepts')] : []),
  ].join(' and ')

/** The title over {@link staleMatches}. */
export const STALE_TITLE = 'Matches are stale'

/**
 * #### Stale Matches
 * What 1. Match says of changes since the last refresh (D94), a line each:
 * what was edited, whose last scores are still used; what's new, left out
 * until a refresh; and, with edits, when one may be worth it. It advises and
 * never blocks: whether to refresh is the user's to decide. `null` with
 * nothing changed, or no plan yet.
 */
export function staleMatches(changes: RunChanges | null): string[] | null {
  if (!changes) return null
  const {documents, concepts} = changes
  const edited = documents.edited.length + concepts.edited.length
  const added = documents.added.length + concepts.added.length
  if (edited + added === 0) return null
  return [
    ...(edited > 0
      ? [
          `${counted(documents.edited.length, concepts.edited.length)} ${edited === 1 ? 'was' : 'were'} edited since the last refresh. ${edited === 1 ? 'Its' : 'Their'} last scores are still used.`,
        ]
      : []),
    ...(added > 0
      ? [
          `${counted(documents.added.length, concepts.added.length)} ${added === 1 ? 'is' : 'are'} new since the last refresh. ${added === 1 ? 'It has no scores yet, so it’s' : 'They have no scores yet, so they’re'} left out until you refresh.`,
        ]
      : []),
    ...(edited > 0
      ? [
          'Small edits, such as a new title, may not need a refresh. Larger ones may change which tags match.',
        ]
      : []),
  ]
}

/**
 * #### Refresh Advised
 * Whether the plan has anything to refresh: something new or edited, or
 * anything else to search, such as documents a stopped run left (#284). A
 * recalibration the user asked for isn't a refresh advised, since it costs a
 * full pass whatever changed; one a refresh includes (#303) is.
 */
export function refreshAdvised(
  plan: Pick<RunPlan, 'changes' | 'calibrate' | 'calibrationIncluded' | 'estimate'>,
): boolean {
  const changed = total(plan.changes.concepts) + total(plan.changes.documents) > 0
  const asked = plan.calibrate && !plan.calibrationIncluded
  return changed || (!asked && plan.estimate > 0)
}

/** #### Calibration Advised: why recalibrating is advised for a scheme (D59), or `null`. */
export function calibrationAdvised(
  status: Pick<AutoTagStatus, 'calibration' | 'fields' | 'modelShift'>,
): RecalibrationAdvice | null {
  if (!status.calibration) return null
  const documents = documentsInScope(status.fields)
  return recalibrationAdvice(status.calibration, {documents}, status.modelShift)
}

/** Beside Recalibrate scheme, checked and disabled: the refresh recalibrates anyway (#303, D95). */
export const RECALIBRATION_INCLUDED =
  'Included: this refresh already needs every search a recalibration does.'

/** Refresh matches, disabled, when nothing has changed. */
export const UP_TO_DATE = 'Matches are up to date: nothing has changed since the last run.'

/** The confirmation before a recalibration that wasn't advised. */
export const RECALIBRATE = {
  title: 'Recalibrate and refresh matches?',
  text: 'Recalibrating measures the matching scale again from every document, then refreshes every match. A few borderline tags can change though no content did.',
}

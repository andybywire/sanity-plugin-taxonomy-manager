/**
 * #### Match
 * What the panel's Match section shows (#286, Figma "Auto Tag — New Use,
 * Happy Path 3" to "5"): three status tiles, whether a refresh is advised, and
 * what recalibrating does. The wording of every message is drafted in
 * `notices-and-alerts.md`, which is where it's tuned.
 *
 * Pure.
 */

import {countOf, formatCount, searchCount} from './count'
import {recalibrationAdvice, type RecalibrationAdvice} from './calibration'
import {UNEVALUATED_TITLE, unevaluatedText} from './published'
import {isTaggable} from './fields'
import {lacking} from './runText'
import type {RunChanges, RunOutcome, RunPlan} from './run'
import {forwardGroupCount} from './search'
import type {AutoTagStatus, FieldStatus} from './status'

/** A tile's status icon, most serious first: something wrong, something costing results, something to refresh, or none. */
export type TileIcon = 'error' | 'warning' | 'refresh' | 'ok'

const ICONS: readonly TileIcon[] = ['error', 'warning', 'refresh', 'ok']

/** One message in a tile's details, as Figma's "Match Messages": a title, its text, and a bulleted list. */
export type TileMessage = {icon: TileIcon; title: string; text: string | null; items: string[]}

export type MatchTile = {
  label: string
  value: string
  /** `null` until a plan says what changed. */
  note: string | null
  /** Its most serious message's (D97). */
  icon: TileIcon
  /** Its details, most serious first. */
  messages: TileMessage[]
}

export type MatchTiles = {calibration: MatchTile; concepts: MatchTile; documents: MatchTile}

/** "Dec 7, 2026", as Figma writes a date. */
export const formatDate = (at: string) =>
  new Date(at).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})

/** "December 7, 2026", as Figma writes one in a sentence. */
const longDate = (at: string) =>
  new Date(at).toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'})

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

/** A tile's label, value and note, with its messages in order and the first one's icon. */
function tileOf(tile: Pick<MatchTile, 'label' | 'value' | 'note'>, messages: TileMessage[]) {
  const sorted = [...messages].sort((a, b) => ICONS.indexOf(a.icon) - ICONS.indexOf(b.icon))
  return {...tile, icon: sorted[0].icon, messages: sorted}
}

/** The title over a refresh that's advised, on a tile and on the card that costs it. */
export const REFRESH_TITLE = 'Refresh recommended'

/** The title over a recalibration that's advised, on its tile and on the card that costs it. */
export const RECALIBRATE_TITLE = 'Recalibration recommended'

/** The title over a run that would spend more than the plugin's cap (D22, D97). */
export const OVER_LIMIT_TITLE = 'Query limit exceeded'

/** The title over a scheme's first run's cost. */
export const FIRST_RUN_TITLE = 'First matching run'

/**
 * What changed since the last refresh (D94), a line each: what was edited,
 * whose last scores are still used; what's new, left out until a refresh; and,
 * for edited documents, when one may be worth it. It advises and never blocks.
 * None with nothing changed.
 */
function refreshMessage(
  part: {added: readonly unknown[]; edited: readonly unknown[]} | undefined,
  what: 'document' | 'concept',
): TileMessage[] {
  const added = part?.added.length ?? 0
  const edited = part?.edited.length ?? 0
  if (added + edited === 0) return []
  const items: string[] = []
  if (edited > 0) {
    items.push(
      `${countOf(edited, `${what} was`, `${what}s were`)} edited since the last refresh. ${edited === 1 ? 'Its' : 'Their'} last scores are still used.`,
    )
  }
  if (added > 0) {
    items.push(
      `${countOf(added, `${what} is`, `${what}s are`)} new since the last refresh. ${added === 1 ? 'It has no scores yet, so it’s' : 'They have no scores yet, so they’re'} left out until you refresh.`,
    )
  }
  if (edited > 0 && what === 'document') {
    items.push(
      'Small copy edits may not warrant a refresh. Larger edits may change which tags match.',
    )
  }
  return [{icon: 'refresh', title: REFRESH_TITLE, text: null, items}]
}

/**
 * #### Match Tiles
 * Calibration, Concepts and Documents, as Figma draws them, or `null` before
 * the first run, which has no calibration to show.
 *
 * - **Calibration:** when, and from how many documents. A warning when
 *   recalibrating is advised (D59): Sanity's embedding model changed, or the
 *   calibration is thin with 20 documents in scope. Otherwise its details say
 *   what recalibrating costs (D46).
 * - **Concepts:** the published ones that can tag (#289). An error when the
 *   projection leaves them out. A warning when some aren't evaluated as they
 *   stand (unpublished changes, not published, or changed in the release), have
 *   no definition, no example or too much text, or weren't matched (not
 *   embedded yet).
 * - **Documents:** those in scope. A warning when a run couldn't score some
 *   (D63).
 * - **Something new or edited** (D94) comes after any warning (D97, reversing
 *   D69), in the same yellow.
 *
 * @param changes - what the plan found changed, or `null` with no plan yet
 * @param outcome - the run's, when there is one: what it skipped and couldn't score
 */
export function matchTiles(input: {
  status: AutoTagStatus
  changes: RunChanges | null
  outcome: Pick<RunOutcome, 'skipped' | 'unscored'> | null
  /** How many documents have no text, and so are left out (D118). */
  blank?: number
}): MatchTiles | null {
  const {status, changes, outcome, blank = 0} = input
  const {calibration, concepts: counts, readiness} = status
  if (!calibration) return null
  const inScope = documentsInScope(status.fields)
  const cost = fullPassCost(counts.canTag, inScope)
  const date = formatDate(calibration.at)

  const advice = calibrationAdvised(status)
  const calibrationTile = tileOf(
    {
      label: 'Calibration',
      value: date,
      note: countOf(calibration.documents, 'document', 'documents'),
    },
    [
      advice?.reason === 'model'
        ? {
            icon: 'warning',
            title: RECALIBRATE_TITLE,
            text: 'Sanity’s embedding model may have changed.',
            items: [
              `${formatCount(advice.moved)} of ${formatCount(advice.compared)} concepts matched their own text differently on ${longDate(advice.at)}.`,
              'Scores from before and after don’t compare, so matches may be off.',
              `Recalibrate to measure them again: ${searchCount(cost)}.`,
            ],
          }
        : advice?.reason === 'thin'
          ? {
              icon: 'warning',
              title: RECALIBRATE_TITLE,
              text: null,
              items: [
                `The matching was calibrated on ${calibration.documents} documents, too few to be reliable.`,
                `With ${formatCount(advice.documents)} in scope now, recalibrating would set it properly: ${searchCount(cost)}.`,
              ],
            }
          : {
              icon: 'ok',
              title: 'Calibration',
              text: `Calibrated on ${date} from ${countOf(calibration.documents, 'document', 'documents')}. Recalibrating searches every concept over every document again, ${searchCount(cost)}, and can change a few borderline tags though no content did.`,
              items: [],
            },
    ],
  )

  const conceptMessages = refreshMessage(changes?.concepts, 'concept')
  if (readiness.problems.includes('concepts-not-projected')) {
    conceptMessages.push({
      icon: 'error',
      title: 'Concepts aren’t embedded',
      text: 'The dataset’s embeddings projection leaves out concepts, so they aren’t embedded and AutoTag can’t measure a match against them. Add skosConcept to the projection.',
      items: [],
    })
  }
  const issues: string[] = []
  // Only published concepts are evaluated (#289): say first what isn't.
  const unevaluated = unevaluatedText(status.drafts)
  if (unevaluated) issues.push(`${UNEVALUATED_TITLE}. ${unevaluated}`)
  if (counts.noText > 0) {
    issues.push(
      `${countOf(counts.noText, 'concept has', 'concepts have')} no label, definition or example to match on, so ${counts.noText === 1 ? 'it’s' : 'they’re'} left out.`,
    )
  }
  if (counts.noDefinition > 0) {
    issues.push(
      `${lacking(counts.noDefinition, counts.canTag, 'definition')} Providing definitions for all concepts improves match accuracy.`,
    )
  }
  if (counts.noExample > 0) {
    issues.push(
      `${lacking(counts.noExample, counts.canTag, 'example')} Providing examples for all concepts significantly improves match accuracy.`,
    )
  }
  if (counts.tooLong > 0) {
    issues.push(
      `${formatCount(counts.tooLong)} of ${formatCount(counts.canTag)} concepts run past about 2,500 characters of label, definition and example, and the rest isn’t read.`,
    )
  }
  const skipped = outcome?.skipped.length ?? 0
  if (skipped > 0) {
    issues.push(
      `${countOf(skipped, 'concept wasn’t', 'concepts weren’t')} matched. ${skipped === 1 ? 'Its own document isn’t' : 'Their own documents aren’t'} in the embeddings index yet, which happens just after a concept is created or edited. Refresh once embeddings are ready.`,
    )
  }
  if (readiness.warnings.includes('concepts-coverage-unknown')) {
    issues.push(
      'Couldn’t tell how concepts are embedded. There was no concept to test the projection against, or the test failed.',
    )
  }
  if (issues.length > 0) {
    conceptMessages.push({icon: 'warning', title: 'Concept issues', text: null, items: issues})
  }
  if (conceptMessages.length === 0) {
    conceptMessages.push({
      icon: 'ok',
      title: 'Concepts',
      text: `All ${formatCount(counts.canTag)} concepts that can tag have a definition and an example.`,
      items: [],
    })
  }

  const documentMessages = refreshMessage(changes?.documents, 'document')
  const unscored = outcome?.unscored.length ?? 0
  if (unscored > 0) {
    documentMessages.push({
      icon: 'warning',
      title: `${countOf(unscored, 'document wasn’t', 'documents weren’t')} matched`,
      text: 'AutoTag has no score for them yet, so they get no tags this time. They may not be embedded yet; the next refresh tries them again.',
      items: [],
    })
  }
  if (blank > 0) {
    documentMessages.push({
      icon: 'ok',
      title: `${countOf(blank, 'document has', 'documents have')} no text`,
      text: `There’s nothing to match ${blank === 1 ? 'it on, so it’s' : 'them on, so they’re'} left out, and ${blank === 1 ? 'uses' : 'use'} no searches.`,
      items: [],
    })
  }
  if (documentMessages.length === 0) {
    documentMessages.push({
      icon: 'ok',
      title: 'Documents',
      text: 'Every document in scope has its matches.',
      items: [],
    })
  }

  const changed = (part: 'concepts' | 'documents') =>
    changes ? `${formatCount(total(changes[part]))} new or edited` : null
  return {
    calibration: calibrationTile,
    concepts: tileOf(
      {
        label: 'Concepts',
        value: `${formatCount(counts.canTag)} in scheme`,
        note: changed('concepts'),
      },
      conceptMessages,
    ),
    documents: tileOf(
      {label: 'Documents', value: `${formatCount(inScope)} in scope`, note: changed('documents')},
      documentMessages,
    ),
  }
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

/** Recalibrate scheme's help, checked and disabled: the refresh recalibrates anyway (#303, D95). */
export const RECALIBRATION_INCLUDED =
  'Included: this refresh already needs every search a recalibration does.'

/** Refresh matches, disabled, when nothing has changed. */
export const UP_TO_DATE = 'Refresh not needed: there have been no updates since your last match.'

/** The card for a recalibration that wasn't advised, over its cost (#312). */
export const RECALIBRATE = {
  title: 'Recalibrate and refresh matches',
  text: 'Recalibrating measures the matching scale again from every document, then refreshes every match. A few borderline tags can change though no content did.',
}

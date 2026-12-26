/**
 * #### Run Text
 * What the panel says of a run (#285): what stops one, what it will cost and
 * how long it may take, and how far it has got. The wording of every message
 * here is drafted in `notices-and-alerts.md`, which is where it's tuned.
 *
 * Pure.
 */

import type {ReadinessProblem, ReadinessReport} from './readiness'
import type {RunPlan} from './run'
import {PRECISIONS, type Precision} from './settings'

const EMBEDDINGS_OFF =
  'AutoTag matches with the dataset’s embeddings. Turn embeddings on for this dataset in the project’s settings, then come back.'
export const NO_FIELDS =
  'No field bound to this scheme has AutoTag on, so there’s nothing to tag. Add autoTag to a field’s filter.'
/** "Article", "Article and Post", "Article, Post and Page". */
export const listed = (names: readonly string[]) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/** Each precision level's name. */
export const PRECISION_LABELS: Readonly<Record<Precision, string>> = Object.freeze({
  rigorous: 'Rigorous',
  strict: 'Strict',
  acceptable: 'Acceptable',
  permissive: 'Permissive',
})

/**
 * #### Same Levels Note
 * What Tune says under Precision where levels give the same tags (#320, D113).
 *
 * @param levels - from `flooredLevels`
 */
export function sameLevelsNote(levels: readonly Precision[]): string | null {
  if (levels.length === 0) return null
  const named =
    levels.length === PRECISIONS.length
      ? 'All four levels'
      : listed(levels.map((level) => PRECISION_LABELS[level]))
  return `${named} give the same tags in this scheme, since anything looser would match by chance. To change what’s tagged, adjust the max tag count or which matches to use.`
}

/** A tagged type left out of the projection (#290): its documents aren't embedded. */
export const typesNotProjected = (names: readonly string[]) =>
  `The dataset’s embeddings projection leaves out ${listed(names)}, so ${names.length === 1 ? 'its' : 'their'} documents aren’t embedded and AutoTag can’t match them. Add ${names.length === 1 ? 'it' : 'them'} to the projection, with the fields that carry ${names.length === 1 ? 'its' : 'their'} text.`

/** The concepts left out of the projection (#290): they can't anchor a match. */
export const CONCEPTS_NOT_PROJECTED =
  'The dataset’s embeddings projection leaves out concepts, so they aren’t embedded and AutoTag can’t measure a match against them. Add skosConcept to the projection, with its prefLabel, definition and example.'

/** "3 of 36 concepts have no definition.": the noun follows the total, the verb the count. */
export const lacking = (n: number, of: number, what: string) =>
  `${n} of ${of} ${of === 1 ? 'concept' : 'concepts'} ${n === 1 ? 'has' : 'have'} no ${what}.`

/** An inline message: its look, its title if it has one, and its text. */
export type PanelMessage = {kind: 'caution' | 'info'; title?: string; text: string}

/**
 * #### Problem Message
 * A problem that stops a run (`readinessReport`), as the panel says it.
 */
export function problemMessage(
  problem: ReadinessProblem,
  readiness: Pick<ReadinessReport, 'notProjected'> = {notProjected: []},
): PanelMessage {
  switch (problem) {
    case 'types-not-projected':
      return {
        kind: 'caution',
        title: `${listed(readiness.notProjected)} ${readiness.notProjected.length === 1 ? 'isn’t' : 'aren’t'} embedded`,
        text: typesNotProjected(readiness.notProjected),
      }
    case 'concepts-not-projected':
      return {kind: 'caution', title: 'Concepts aren’t embedded', text: CONCEPTS_NOT_PROJECTED}
    case 'embeddings-off':
      return {kind: 'caution', title: 'Embeddings are off for this dataset', text: EMBEDDINGS_OFF}
    case 'embeddings-updating':
      return {
        kind: 'caution',
        title: 'Embeddings are updating',
        text: 'Sanity is still embedding this dataset’s documents. Matching can start once they’re ready.',
      }
    case 'embeddings-error':
      return {
        kind: 'caution',
        title: 'The embeddings index has an error',
        text: 'Sanity reports an error with this dataset’s embeddings. Check the dataset’s embeddings settings in the project’s settings.',
      }
    case 'no-fields':
      return {kind: 'caution', text: NO_FIELDS}
  }
}

/**
 * How long one search takes, for estimates: D64 measured 0.21 to 0.30
 * seconds, a median of 0.27, and the estimate rounds up.
 */
export const SECONDS_PER_SEARCH = 0.3

/** Minutes that many searches take, rounded up. */
export const minutesFor = (searches: number): number =>
  Math.ceil((searches * SECONDS_PER_SEARCH) / 60 - 1e-9)

const takesMinutes = (searches: number) => searches * SECONDS_PER_SEARCH > 60 + 1e-9

const queries = (n: number) => `${n} Semantic Search Embedding ${n === 1 ? 'Query' : 'Queries'}`

/**
 * #### Cost Text
 * What finding matches will cost: exactly, or up to the estimate on the
 * shortlist path, where it's a ceiling until the chunks have answered (D24).
 */
export function costText(plan: Pick<RunPlan, 'estimate' | 'documentPath'>): string {
  const upTo = plan.documentPath === 'shortlist' ? 'up to ' : ''
  return `Finding matching tags will use ${upTo}${queries(plan.estimate)}.`
}

/** #### Over Limit Text: a plan refused for spending more than the plugin's cap (D22), after its cost. */
export const overLimitText = (cap: number): string =>
  `AutoTag is currently limited to ${cap.toLocaleString('en-US')} ${cap === 1 ? 'search' : 'searches'} per run. To find matches for this scheme, raise autoTag.searchCap in the Taxonomy Manager plugin options.`

/**
 * #### Long Run Text
 * For a run past about a minute (D64, Andy): how long it may take, that the
 * user can work elsewhere in Studio, and that the tab must stay open, though
 * closing it keeps what the run finished up to its last save (D67). `null`
 * for a shorter run.
 */
export function longRunText(searches: number): string | null {
  if (!takesMinutes(searches)) return null
  return `This may take about ${minutesFor(searches)} minutes. You can keep working anywhere in Studio while it runs. Keep this browser tab open until it finishes: closing or reloading it stops the run, and keeps what it finished up to the last minute or so.`
}

/**
 * #### Progress Text
 * A run's progress: searches spent of the estimate, and a note with the
 * minutes left, once more than one is.
 *
 * @param exact - whether the estimate is exact, or a ceiling (`costText`)
 */
export function progressText(
  progress: {spent: number; estimate: number},
  exact: boolean,
): {count: string; note: string} {
  const left = Math.max(0, progress.estimate - progress.spent)
  const time = takesMinutes(left) ? `About ${minutesFor(left)} minutes left. ` : ''
  return {
    count: `${progress.spent} of ${exact ? '' : 'up to '}${progress.estimate} ${progress.estimate === 1 ? 'search' : 'searches'}`,
    note: `${time}You can leave this pane and keep working in Studio. Keep this browser tab open until it finishes: closing it keeps what the run finished up to the last minute or so.`,
  }
}

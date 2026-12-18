/**
 * #### Getting Started
 * What the panel's Getting Started card says (#285, Figma "Getting Started"):
 * AutoTag's setup as a checklist read from the scheme's status, what stops a
 * run, what a run will cost and how long it may take, and how far a run has
 * got. The wording of every message here is drafted in
 * `notices-and-alerts.md`, which is where it's tuned.
 *
 * Pure.
 */

import type {ReadinessProblem, ReadinessReport} from './readiness'
import type {RunPlan} from './run'
import type {ConceptCounts} from './status'

/** Done, still to do, or unknown because the embeddings settings couldn't be read (D2). */
export type SetupState = 'done' | 'todo' | 'unknown'

export type SetupKey =
  'embeddings' | 'fields' | 'coverage' | 'projection' | 'definitions' | 'examples'

/** One line of the checklist, with what to do when it isn't done. */
export type SetupItem = {key: SetupKey; label: string; state: SetupState; note: string | null}

const SETTINGS_UNKNOWN =
  'Couldn’t read the embeddings settings. Your role may not be allowed to read them. AutoTag can still run, but can’t say whether embeddings are ready.'
const EMBEDDINGS_OFF =
  'AutoTag matches with the dataset’s embeddings. Turn embeddings on for this dataset in the project’s settings, then come back.'
const NO_FIELDS =
  'No field bound to this scheme has AutoTag on, so there’s nothing to tag. Add autoTag to a field’s filter.'
/** "Article", "Article and Post", "Article, Post and Page". */
const listed = (names: readonly string[]) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/** A tagged type left out of the projection (#290): its documents aren't embedded. */
const typesNotProjected = (names: readonly string[]) =>
  `The dataset’s embeddings projection leaves out ${listed(names)}, so ${names.length === 1 ? 'its' : 'their'} documents aren’t embedded and AutoTag can’t match them. Add ${names.length === 1 ? 'it' : 'them'} to the projection, with the fields that carry ${names.length === 1 ? 'its' : 'their'} text.`

/** The concepts left out of the projection (#290): they can't anchor a match. */
const CONCEPTS_NOT_PROJECTED =
  'The dataset’s embeddings projection leaves out concepts, so they aren’t embedded and AutoTag can’t measure a match against them. Add skosConcept to the projection, with its prefLabel, definition, scopeNote and example.'

const NO_PROJECTION =
  'Every document is embedded whole, tag fields and all, so matches are weaker. Add a projection that names each tagged type’s content fields and the concepts’ text fields.'

/** "3 of 36 concepts have no definition.": the noun follows the total, the verb the count. */
export const lacking = (n: number, of: number, what: string) =>
  `${n} of ${of} ${of === 1 ? 'concept' : 'concepts'} ${n === 1 ? 'has' : 'have'} no ${what}.`

/**
 * #### Setup Checklist
 * Figma's required and recommended setup, each ticked from the scheme's
 * status. Embeddings that are updating or in error count as on: the message
 * for each says what to do. Definitions and examples are ticked only when
 * every concept that can tag has one; otherwise the note counts the rest.
 */
export function setupChecklist(status: {readiness: ReadinessReport; concepts: ConceptCounts}): {
  required: SetupItem[]
  recommended: SetupItem[]
} {
  const {problems, warnings, notProjected} = status.readiness
  const coverage = [
    ...(problems.includes('types-not-projected') ? [typesNotProjected(notProjected)] : []),
    ...(problems.includes('concepts-not-projected') ? [CONCEPTS_NOT_PROJECTED] : []),
  ]
  const {canTag, noDefinition, noExample} = status.concepts
  const unknown = warnings.includes('settings-unknown')
  const item = (key: SetupKey, label: string, todo: string | null): SetupItem =>
    todo === null
      ? {key, label, state: 'done', note: null}
      : {key, label, state: 'todo', note: todo}
  const settingsDependent = (key: SetupKey, label: string, todo: string | null): SetupItem =>
    unknown ? {key, label, state: 'unknown', note: SETTINGS_UNKNOWN} : item(key, label, todo)

  return {
    required: [
      settingsDependent(
        'embeddings',
        'Enable dataset document embeddings',
        problems.includes('embeddings-off') ? EMBEDDINGS_OFF : null,
      ),
      item(
        'fields',
        'Configure at least one reference field to use `autoTag`',
        problems.includes('no-fields') ? NO_FIELDS : null,
      ),
      // #290: a type or the concepts left out of a projection aren't embedded.
      settingsDependent(
        'coverage',
        'Include the tagged types and concepts in the embeddings projection',
        coverage.length > 0 ? coverage.join(' ') : null,
      ),
    ],
    recommended: [
      settingsDependent(
        'projection',
        'Add embeddings projections',
        warnings.includes('no-projection') ? NO_PROJECTION : null,
      ),
      item(
        'definitions',
        'Add concept definitions',
        noDefinition > 0
          ? `${lacking(noDefinition, canTag, 'definition')} A short definition, the kind of thing it is and what sets it apart, improves its matches more than any setting.`
          : null,
      ),
      item(
        'examples',
        'Add concept examples',
        noExample > 0
          ? `${lacking(noExample, canTag, 'example')} A short, typical example improves its matches.`
          : null,
      ),
    ],
  }
}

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
    count: `${progress.spent} of ${exact ? '' : 'up to '}${progress.estimate} searches`,
    note: `${time}You can leave this pane and keep working in Studio. Keep this browser tab open until it finishes: closing it keeps what the run finished up to the last minute or so.`,
  }
}

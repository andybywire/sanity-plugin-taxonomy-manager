/**
 * #### Document Footer
 * What the footer of the tree's dialog says of a document's matches (D98 in
 * `session-1-decisions.md`): a line at its left and a button at its right, or
 * a search's progress. `./documentAction` decides what's offered; this words
 * it.
 *
 * Pure.
 */

import type {DocumentAction} from './documentAction'
import type {FooterDetails} from './documentSetup'
import {isRoleRefusal, sentenceOf} from './errorText'
import type {FieldMatches} from './matchChips'
import {CONCEPT_RECORD_TYPE} from './records'
import {progressText} from './runText'

export type FooterLine = {
  icon: 'info' | 'warning' | 'error' | 'check'
  text: string
  /** More about it, which its icon opens. */
  details?: FooterDetails
}

export type FooterButton = {
  icon: 'search' | 'clock' | 'filter' | 'refresh' | 'save'
  text: string
  /** Its name to a screen reader: its text, without the countdown, which changes every second. */
  name: string
  disabled: boolean
  /** It saves the matches held, rather than searching. */
  saves?: true
}

export type DocumentFooter =
  /** A line alone: a shorter footer. */
  | {kind: 'line'; line: FooterLine}
  /** `line` is `null` where there's nothing to say yet. */
  | {kind: 'offer'; line: FooterLine | null; button: FooterButton}
  | {
      kind: 'searching'
      title: string
      count: string
      progress: {spent: number; estimate: number}
      button: FooterButton
    }

export type FooterState = {
  /** What's offered, or `null` while the scheme is read. */
  action: DocumentAction | null
  /** The search in progress. `upTo` when its estimate is a ceiling. */
  busy: {
    step: 'find' | 'refine'
    progress: {spent: number; estimate: number}
    upTo: boolean
  } | null
  /** The scheme holds a calibration. */
  calibrated: boolean
  /** The field's matches as its tree shows them, or `null` with none saved or found. */
  matches: FieldMatches | null
  /** Why AutoTag's setup doesn't let it search (`./documentSetup`), or `null`. */
  unavailable: FooterDetails | null
  /** The field has no concepts to take, whatever the document's other fields have. */
  noConcepts: boolean
  /** The titles of the fields the document's text is read from. */
  contentTitles: readonly string[]
  /** Why the last search stopped. */
  failed: {error: unknown} | null
  /** Why the matches showing couldn't be saved, and whether they're being saved again. */
  notSaved: {error: unknown; saving: boolean} | null
  /**
   * The matches showing were ranked on text that doesn't look like the document's,
   * so they were never saved (`./embeddedText`, D120).
   */
  olderText: boolean
}

const NOT_CALIBRATED =
  'Concept scheme is not yet calibrated. AutoTag recommendations may be less accurate.'
const UP_TO_DATE = 'Tag recommendations are up to date.'
const NO_MATCHES = 'No strong or good matches for this field.'
const UNAVAILABLE = 'AutoTag configuration is not available.'
const NO_CONCEPTS = 'This field has no concepts to match yet.'
const NOT_SAVED = 'These matches weren’t saved.'

/** Ranked, and never saved: Sanity's text for the document isn't what the document says (D120). */
const OLDER_TEXT: FooterLine = {
  icon: 'warning',
  text: 'These matches may be of an earlier version, so they weren’t saved.',
  details: [
    {
      title: NOT_SAVED,
      text: 'The text Sanity has embedded for this document doesn’t match its text here. You can still use these matches, but they’ll be gone when you reload Studio. Refreshing the scheme’s matches ranks this document again.',
    },
  ],
}

const FIND: FooterButton = {
  icon: 'search',
  text: 'Find matches',
  name: 'Find matches',
  disabled: false,
}
/**
 * Refining, as an author reads it (Andy, 2026-12-24): "rank" says better that it's
 * optional. The code and the decisions still call it refining.
 */
const RANK: FooterButton = {
  icon: 'filter',
  text: 'Rank matches',
  name: 'Rank matches',
  disabled: false,
}
/** Find matches, where there are scored matches from before an edit to bring up to date. */
const REFRESH: FooterButton = {
  icon: 'refresh',
  text: 'Refresh matches',
  name: 'Refresh matches',
  disabled: false,
}
/** Matches a search paid for, still held here: saving them again costs none. */
const SAVE: FooterButton = {
  icon: 'save',
  text: 'Save matches',
  name: 'Save matches',
  disabled: false,
  saves: true,
}
const off = (button: FooterButton): FooterButton => ({...button, disabled: true})

/** "up to 15 embeddings search queries.": "up to" only where the cost is a ceiling (Andy). */
const queries = ({searches, upTo}: {searches: number; upTo: boolean}) =>
  `${upTo ? 'up to ' : ''}${searches} embeddings search ${searches === 1 ? 'query' : 'queries'}.`

/** "a Title or Body", "an Excerpt, Title or Body". */
function anyOf(titles: readonly string[]): string {
  const all =
    titles.length > 1 ? `${titles.slice(0, -1).join(', ')} or ${titles.at(-1)}` : titles[0]
  return `${/^[aeiou]/i.test(all) ? 'an' : 'a'} ${all}`
}

/** There's no text to search from: which fields to write in. */
function noText(titles: readonly string[]): FooterLine {
  const text = 'This document has no text to match yet.'
  return {
    icon: 'info',
    text: titles.length > 0 ? `${text} Add ${anyOf(titles)} to find matches.` : text,
  }
}

/** The last search failed. `done` is what the button beside it would have. */
const searchFailed = (error: unknown, done: string, cost: string): FooterLine => ({
  icon: 'error',
  text: `Matches couldn’t be ${done}. Verify your connection and try again. Uses ${cost}`,
  details: [
    {
      title: 'The last search failed.',
      text: `${sentenceOf(error)} Searches already sent still count toward your plan.`,
    },
  ],
})

/** The matches showing couldn't be saved: by role, which only others can fix, or for now. */
function matchesNotSaved({error, saving}: {error: unknown; saving: boolean}): DocumentFooter {
  if (isRoleRefusal(error)) {
    return {
      kind: 'line',
      line: {
        icon: 'warning',
        text: 'Your role can’t save these matches, so they’ll be gone when you reload Studio.',
        details: [
          {
            title: NOT_SAVED,
            text: `Ask someone who can publish to refresh this document’s matches, or ask an administrator to give your role Publish access to ${CONCEPT_RECORD_TYPE} documents.`,
          },
        ],
      },
    }
  }
  return {
    kind: 'offer',
    line: {
      icon: 'warning',
      text: `${NOT_SAVED} Saving again uses no searches.`,
      details: [{title: NOT_SAVED, text: sentenceOf(error)}],
    },
    button: saving ? off(SAVE) : SAVE,
  }
}

/**
 * #### Document Footer
 * What it shows, for what's offered or in progress. One line at a time, the
 * first that applies: a search in progress; matches still of the document's
 * text, which leave nothing to search for; then what stops a search, in the
 * order `notices-and-alerts.md` gives; then what's offered.
 */
export function documentFooter({
  action,
  busy,
  calibrated,
  matches,
  unavailable,
  noConcepts,
  contentTitles,
  failed,
  notSaved,
  olderText,
}: FooterState): DocumentFooter {
  // Found matches alone lead to refining: only Strong and Good ones, or none, are refreshed.
  const refreshes = calibrated && matches?.stage === 'refined'
  // A search goes on whatever else changes, and has to be possible to cancel.
  if (busy) {
    const [title, button]: [string, FooterButton] =
      busy.step === 'refine'
        ? ['Ranking matches', RANK]
        : refreshes
          ? ['Refreshing matches', REFRESH]
          : ['Finding matches', FIND]
    return {
      kind: 'searching',
      title,
      count: progressText(busy.progress, !busy.upTo).count,
      progress: busy.progress,
      button: off(button),
    }
  }

  if (action?.action === 'none') {
    // The document's other fields were matched, and this one has nothing to take.
    if (noConcepts) return {kind: 'line', line: {icon: 'info', text: NO_CONCEPTS}}
    // Only while they're of its text: an edit makes them ones to refresh, not to save.
    if (notSaved) return matchesNotSaved(notSaved)
    if (olderText) return {kind: 'line', line: OLDER_TEXT}
    // Refining can leave a field with none, and so no chip in its tree to show it did anything.
    return {
      kind: 'line',
      line:
        matches?.stage === 'refined' && matches.matches.length === 0
          ? {icon: 'info', text: NO_MATCHES}
          : {icon: 'check', text: UP_TO_DATE},
    }
  }
  if (unavailable) {
    return {kind: 'line', line: {icon: 'warning', text: UNAVAILABLE, details: unavailable}}
  }
  if (!action) return {kind: 'offer', line: null, button: off(FIND)}
  if (noConcepts || action.blocked === 'no-concepts') {
    return {kind: 'line', line: {icon: 'info', text: NO_CONCEPTS}}
  }
  if (action.blocked === 'no-text') {
    return {kind: 'offer', line: noText(contentTitles), button: off(FIND)}
  }

  if (action.action === 'refine') {
    // Nothing to refine with: Find matches comes back when the text changes.
    if (action.blocked) return {kind: 'line', line: {icon: 'warning', text: NOT_CALIBRATED}}
    if (action.waitMs > 0) {
      return {
        kind: 'offer',
        line: {
          icon: 'info',
          text: `Rank matches once document embeddings are updated. Uses ${queries(action)}`,
        },
        button: {
          ...off(RANK),
          icon: 'clock',
          text: `Rank matches in ${Math.ceil(action.waitMs / 1000)}`,
        },
      }
    }
    return {
      kind: 'offer',
      line: failed
        ? searchFailed(failed.error, 'ranked', queries(action))
        : {
            icon: 'info',
            text: `Rank matches based on dataset embeddings for more detailed recommendations. Uses ${queries(action)}`,
          },
      button: RANK,
    }
  }

  const button = refreshes ? REFRESH : FIND
  if (failed) {
    const done = refreshes ? 'refreshed' : 'found'
    return {kind: 'offer', line: searchFailed(failed.error, done, queries(action)), button}
  }
  if (refreshes) {
    return {
      kind: 'offer',
      line: {
        icon: 'info',
        text: `Refresh to update matches based on document edits. Uses ${queries(action)}`,
      },
      button,
    }
  }
  return {
    kind: 'offer',
    line: calibrated
      ? {icon: 'info', text: `Finding matches will use ${queries(action)}`}
      : {icon: 'warning', text: `${NOT_CALIBRATED} Uses ${queries(action)}`},
    button,
  }
}

/**
 * #### Footer Announcement
 * What a screen reader is told as the footer changes: a search starting, and
 * what came of it, a failure included. The countdown says only how many matches
 * there are, until it's over.
 */
export function footerAnnouncement(footer: DocumentFooter, matched: number | null): string {
  if (footer.kind === 'searching') return footer.title
  if (footer.kind === 'line') return footer.line.text
  // A search that failed, or matches not saved.
  if (footer.line?.details) return footer.line.text
  if (footer.button.icon === 'clock' && matched !== null) {
    return `${matched} ${matched === 1 ? 'match' : 'matches'} found`
  }
  return footer.button.icon === 'filter' && !footer.button.disabled ? 'Rank matches is ready' : ''
}

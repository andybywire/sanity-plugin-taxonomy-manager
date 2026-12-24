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
import {progressText} from './runText'

export type FooterLine = {icon: 'info' | 'warning' | 'check'; text: string}

export type FooterButton = {
  icon: 'search' | 'clock' | 'filter'
  text: string
  /** Its name to a screen reader: its text, without the countdown, which changes every second. */
  name: string
  disabled: boolean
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
  /** How many matches the field has, or `null` before a search. */
  matched: number | null
  /** AutoTag's setup doesn't let it search, or couldn't be read. */
  unavailable: boolean
}

const NOT_CALIBRATED =
  'Concept scheme is not yet calibrated. AutoTag recommendations may not be accurate.'
const UP_TO_DATE = 'Tag recommendations are up to date'
const NO_MATCHES = 'No strong or good matches for this field'
const UNAVAILABLE = 'AutoTag configuration is not available.'

const FIND: FooterButton = {
  icon: 'search',
  text: 'Find matches',
  name: 'Find matches',
  disabled: false,
}
const REFINE: FooterButton = {
  icon: 'filter',
  text: 'Refine matches',
  name: 'Refine matches',
  disabled: false,
}
const off = (button: FooterButton): FooterButton => ({...button, disabled: true})

/** "up to 15 embeddings search queries": "up to" only where the cost is a ceiling (Andy). */
const queries = ({searches, upTo}: {searches: number; upTo: boolean}) =>
  `${upTo ? 'up to ' : ''}${searches} embeddings search ${searches === 1 ? 'query' : 'queries'}`

/** #### Document Footer: what it shows, for what's offered or in progress. */
export function documentFooter({
  action,
  busy,
  calibrated,
  matched,
  unavailable,
}: FooterState): DocumentFooter {
  // A search goes on whatever else changes, and has to be possible to cancel.
  if (busy) {
    const finding = busy.step === 'find'
    return {
      kind: 'searching',
      title: finding ? 'Finding matches' : 'Refining matches',
      count: progressText(busy.progress, !busy.upTo).count,
      progress: busy.progress,
      button: off(finding ? FIND : REFINE),
    }
  }
  if (unavailable) return {kind: 'line', line: {icon: 'warning', text: UNAVAILABLE}}
  if (!action) return {kind: 'offer', line: null, button: off(FIND)}

  // Refining can leave a field with none, and so no chip in its tree to show it did anything.
  if (action.action === 'none') {
    return {
      kind: 'line',
      line: matched === 0 ? {icon: 'info', text: NO_MATCHES} : {icon: 'check', text: UP_TO_DATE},
    }
  }

  if (action.action === 'refine') {
    // Nothing to refine with: Find matches comes back when the text changes.
    if (action.blocked) return {kind: 'line', line: {icon: 'warning', text: NOT_CALIBRATED}}
    return {
      kind: 'offer',
      line: {
        icon: 'info',
        text: `Refine matches using your calibrated scheme. Uses ${queries(action)}`,
      },
      button:
        action.waitMs > 0
          ? {
              ...off(REFINE),
              icon: 'clock',
              text: `Refine matches in ${Math.ceil(action.waitMs / 1000)}`,
            }
          : REFINE,
    }
  }

  if (action.blocked) return {kind: 'offer', line: null, button: off(FIND)}
  return {
    kind: 'offer',
    line: calibrated
      ? {icon: 'info', text: `Finding matches will use ${queries(action)}`}
      : {icon: 'warning', text: `${NOT_CALIBRATED} Uses ${queries(action)}`},
    button: FIND,
  }
}

/**
 * #### Footer Announcement
 * What a screen reader is told as the footer changes: a search starting, and
 * what came of it. The countdown says only how many matches there are, until
 * it's over.
 */
export function footerAnnouncement(footer: DocumentFooter, matched: number | null): string {
  if (footer.kind === 'searching') return footer.title
  if (footer.kind === 'line') return footer.line.text
  if (footer.button.icon === 'clock' && matched !== null) {
    return `${matched} ${matched === 1 ? 'match' : 'matches'} found`
  }
  return footer.button.icon === 'filter' && !footer.button.disabled ? 'Refine matches is ready' : ''
}

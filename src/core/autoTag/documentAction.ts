/**
 * #### Document Action
 * What the input's AutoTag button offers for one document, and what it costs
 * (D96 in `session-1-decisions.md`), in two steps:
 *
 * - **Find matches** searches from the document's text (`./documentMatches`),
 *   so it needs no wait and no calibration.
 * - **Refine matches** scores the best of those against the document as Sanity
 *   has embedded it, so it needs both: Sanity embeds an edit a little after
 *   it's saved, usually within a minute.
 *
 * Nobody waits who doesn't have to (Andy): a document not edited for
 * {@link EMBEDDING_WAIT_MS} gets both steps from Find matches.
 *
 * Pure: the caller says what time it is.
 */

import {documentFingerprint} from './fingerprint'

/**
 * How long after an edit Refine matches waits. Sanity's docs say an embedding
 * is "usually less than 1 minute" behind and can be longer, so a refine still
 * checks that the document is embedded.
 */
export const EMBEDDING_WAIT_MS = 60_000

/** One document's state, as every field on it tagged from the scheme shares it. Times in ms. */
export type DocumentState = {
  now: number
  /**
   * When its watched text last changed ({@link watchedFingerprint}), or, before
   * any change is seen, when it was last saved. `null` for one never saved.
   */
  edited: number | null
  /** When Find matches last read its text, or `null`. */
  found: number | null
  /** When its matches were last refined, or `null`. */
  refined: number | null
  /** When a refine last found the text not embedded yet, or `null`. */
  notEmbedded: number | null
  /** Its text's chunks: a search each. */
  chunks: number
  /** The scheme's candidate concepts. */
  concepts: number
  /** Its fields' existing tags among the candidates, each once. */
  existing: number
  /** Each branch its fields are filtered to: how many candidates it holds. */
  branches: readonly number[]
  shortlistSize: number
  /** The scheme holds a calibration. */
  calibrated: boolean
}

export type DocumentAction =
  | {
      action: 'find'
      /** It refines too, with nothing to wait for. */
      refines: boolean
      searches: number
      /** `searches` is the most it can cost, not the exact cost. */
      upTo: boolean
      blocked: 'no-text' | 'no-concepts' | null
    }
  | {
      action: 'refine'
      /** How long until Sanity should have embedded the text; 0 when it should have by now. */
      waitMs: number
      /** The text changed since its matches were found, so it's searched again first. */
      findsAgain: boolean
      searches: number
      upTo: boolean
      blocked: 'not-calibrated' | null
    }
  /** The matches are refined, and nothing has changed since. */
  | {action: 'none'}

/** The most searches refining takes: the shortlists and existing tags, or every concept. */
function refineCost(state: DocumentState): {searches: number; upTo: boolean} {
  const {concepts, existing, branches, shortlistSize} = state
  const shortlisted =
    shortlistSize +
    existing +
    branches.reduce((sum, size) => sum + Math.min(shortlistSize, size), 0)
  return shortlisted < concepts
    ? {searches: shortlisted, upTo: true}
    : {searches: concepts, upTo: false}
}

/** How long until the text should be embedded. A server's clock ahead of ours adds nothing. */
function waitFor({now, edited, notEmbedded}: DocumentState): number {
  const since = Math.max(edited ?? now, notEmbedded ?? 0)
  return Math.min(EMBEDDING_WAIT_MS, Math.max(0, since + EMBEDDING_WAIT_MS - now))
}

/**
 * #### Document Action
 * The button's next step.
 *
 * - **An edit after Find matches keeps the matches** and restarts the
 *   countdown (Andy), so a typo doesn't cost a step; refining then searches
 *   the new text first. With no calibration there's no refining to wait for,
 *   so it's Find matches again.
 * - **An edit after Refine matches starts over,** so new text never waits a
 *   minute for its first matches.
 */
export function documentAction(state: DocumentState): DocumentAction {
  const {edited, found, refined, chunks, concepts, calibrated} = state
  const changedSince = (then: number) => edited !== null && edited > then
  const waitMs = waitFor(state)
  const refine = refineCost(state)

  const settled = found !== null && refined !== null && refined >= found
  if (settled && !changedSince(refined)) return {action: 'none'}

  const findsAgain = found !== null && changedSince(found)
  if (found !== null && !settled && (calibrated || !findsAgain)) {
    return {
      action: 'refine',
      waitMs,
      findsAgain,
      searches: refine.searches + (findsAgain ? chunks : 0),
      upTo: refine.upTo,
      blocked: calibrated ? null : 'not-calibrated',
    }
  }

  const blocked = concepts === 0 ? 'no-concepts' : chunks === 0 ? 'no-text' : null
  const refines = blocked === null && calibrated && waitMs === 0
  return {
    action: 'find',
    refines,
    searches: blocked ? 0 : chunks + (refines ? refine.searches : 0),
    upTo: refines && refine.upTo,
    blocked,
  }
}

/**
 * #### Watched Fingerprint
 * Of the text whose changes matter to AutoTag: the fields the embeddings
 * projection names, or the whole document when all of it is embedded, and the
 * content fields Find matches reads. Never a tag field, though the projection
 * may embed one: applying a match would ask for another search.
 *
 * A projection that renames a field names the output, not the field, so that
 * field is watched only if it's a content field too.
 *
 * @param document - the document as the form holds it
 * @param fields.projected - the projection's fields for its type, `null` for all
 */
export function watchedFingerprint(
  document: Readonly<Record<string, unknown>>,
  fields: {
    projected: readonly string[] | null
    content: readonly string[]
    tags: readonly string[]
  },
): string {
  const {projected, content, tags} = fields
  const watched = projected
    ? Object.fromEntries([...new Set([...projected, ...content])].map((f) => [f, document[f]]))
    : document
  return documentFingerprint(watched, tags)
}

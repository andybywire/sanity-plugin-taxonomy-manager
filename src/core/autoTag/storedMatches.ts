/**
 * #### Stored Matches
 * One document's matches from the scores already saved, by a scheme's run or an
 * earlier refine: what its input shows on opening, with no search (Andy,
 * 2026-12-24, replacing D98's "none until a search").
 *
 * As the scheme's panel does (D94), a document edited since it was scored keeps
 * its last scores, and `current` says whether they're still of its text. While
 * they are, there's nothing to search for.
 *
 * Pure.
 */

import {
  documentThresholds,
  runInput,
  tieredMatches,
  type RefinedMatch,
  type RefineInput,
} from './refine'
import {currentScores} from './records'
import {currentRecord, storedOutcome} from './run'

export type StoredMatches = {
  /** Each field's Strong and Good matches, best first, as refining gives them. */
  matches: Map<string, RefinedMatch[]>
  /** The scores are of the document's text as saved. */
  current: boolean
  /** When they were scored, in ms. */
  at: number
  /** When the document was last saved, in ms, as far as its read said. */
  saved: number | null
}

const time = (iso: string | null | undefined): number => (iso ? Date.parse(iso) || 0 : 0)

/** @returns `null` when no scheme's run or refine has scored the document for this scheme */
export function storedMatches(input: RefineInput & {now: string}): StoredMatches | null {
  const run = runInput(input)
  const {id, fingerprint, updatedAt} = input.document
  const outcome = storedOutcome({...run, now: input.now})
  const own = outcome?.best.get(id)
  if (!outcome || own === undefined) return null

  const fingerprints = new Map([[id, fingerprint]])
  const current = input.concepts.some((concept) => {
    const record = currentRecord(run, concept)
    return record !== null && currentScores(record, input.scheme, fingerprints).length > 0
  })
  const at = input.records.flatMap((record) =>
    record.scores.flatMap((entry) =>
      entry.doc === id &&
      entry.keptBy.includes(input.scheme) &&
      (!current || entry.docFingerprint === fingerprint)
        ? [time(entry.at ?? record.scoredAt)]
        : [],
    ),
  )
  return {
    matches: tieredMatches(outcome.fields, id, documentThresholds(input, own)),
    current,
    at: Math.max(0, ...at),
    saved: updatedAt ? time(updatedAt) : null,
  }
}

/**
 * When the stored scores speak for. Those still of the document's text stand as
 * of its last save, whatever was searched before then; others, as of when they
 * were scored.
 */
const standsAt = ({current, at, saved}: StoredMatches) => (current ? Math.max(at, saved ?? 0) : at)

/** What there is to show for a document, each with when it's from. */
type Results = {
  found: {at: number} | null
  refined: {at: number} | null
  stored: StoredMatches | null
}

/** #### Newest Results: which of them a field shows, or `null` with none. */
export function newestResults({
  found,
  refined,
  stored,
}: Results): {from: 'refined' | 'stored' | 'found'; at: number} | null {
  const results = [
    ...(refined ? [{from: 'refined' as const, at: refined.at}] : []),
    ...(stored ? [{from: 'stored' as const, at: standsAt(stored)}] : []),
    ...(found ? [{from: 'found' as const, at: found.at}] : []),
  ]
  // On a tie, the earlier of these says more. One press that does both has them at one time.
  return results.reduce<(typeof results)[number] | null>(
    (newest, result) => (newest && newest.at >= result.at ? newest : result),
    null,
  )
}

/** #### Refined At: when the document's text was last scored, here or by a scheme's run (`documentAction`). */
export function refinedAt({refined, stored}: Omit<Results, 'found'>): number | null {
  const times = [...(refined ? [refined.at] : []), ...(stored?.current ? [standsAt(stored)] : [])]
  return times.length > 0 ? Math.max(...times) : null
}

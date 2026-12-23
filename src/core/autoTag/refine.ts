/**
 * #### Refine
 * What Refine matches does for one document (D96 in `session-1-decisions.md`):
 * the best of the concepts its text matched (`./documentMatches`), each scored
 * against the document as Sanity has embedded it, on the scheme's calibration,
 * so a match can be called Strong or Good as the scheme's panel would.
 *
 * It's a scheme run's shortlist path (`./run`) over one document, but not a
 * scheme run:
 *
 * - **Only concepts the scheme has scored take part.** Scoring a new or edited
 *   one here would mark it scored, and the next refresh would never search it
 *   over the other documents.
 * - **It saves only its document's own entries** (`scoreWrite`), where a run
 *   sets each record whole: two authors refining at once keep both.
 *
 * Pure, but for the searches `driveRefine` is handed.
 */

import type {Calibration, Floors} from './calibration'
import type {DriveProgress} from './drive'
import {isEmbeddingStale} from './embeddedText'
import {
  assembleDocument,
  currentRecord,
  isCandidate,
  shortlistSearches,
  type ForwardRequest,
  type RunConcept,
  type RunDocument,
  type RunInput,
  type RunPlan,
  type RunResults,
} from './run'
import type {ConceptRecord, HeldMatching, HeldModelShift} from './records'
import type {RecordMutation} from './recordWrites'
import {anchored} from './scale'
import {isScored, type ForwardScores} from './search'
import type {AutoTagRules} from './selection'
import {
  calibratedThresholds,
  DEFAULT_SELECTION_SETTINGS,
  levelThresholds,
  type Thresholds,
} from './settings'
import {shortlistConcepts, type ChunkScore} from './shortlist'

/** What refining one document's matches takes. */
export type RefineInput = {
  /** The scheme document's published id. */
  scheme: string
  concepts: readonly RunConcept[]
  /** The document as saved: its fingerprint is what its scores are kept under. */
  document: RunDocument
  /** The concepts' records, as read. */
  records: readonly ConceptRecord[]
  calibration: Calibration
  floors: Floors | null
  held: HeldMatching | null
  modelShift: HeldModelShift | null
  rules: AutoTagRules
}

export type RefinePlan = {
  /** The searches, the closest match first: one a concept, narrowed to the document. */
  requests: ForwardRequest[]
  /**
   * Concepts among the closest matches it can't score, best first: new or
   * edited since the scheme's last refresh.
   */
  leftOut: string[]
}

const runInput = (input: RefineInput): RunInput => ({
  ...input,
  documents: [input.document],
  recalibrate: false,
  cap: Infinity,
})

/** The candidates the scheme has scored under their text now, and those it hasn't. */
function candidatesBy(input: RunInput): {scored: Set<string>; unscored: Set<string>} {
  const candidates = input.concepts.filter((c) => isCandidate(input, c))
  const scored = candidates.filter((c) => currentRecord(input, c) !== null)
  const ids = new Set(scored.map((c) => c.id))
  return {
    scored: ids,
    unscored: new Set(candidates.flatMap((c) => (ids.has(c.id) ? [] : [c.id]))),
  }
}

/** The document as a run on the shortlist path plans it. */
function documentPlan(input: RunInput): RunPlan {
  const {scored, unscored} = candidatesBy(input)
  return {
    mode: 'incremental',
    calibrate: false,
    candidates: [...scored, ...unscored],
    staleConcepts: [...unscored],
    staleDocuments: input.documents.map((d) => d.id),
    documentPath: 'shortlist',
    estimate: 0,
    overCap: false,
    changes: {concepts: {added: [], edited: []}, documents: {added: [], edited: []}},
  }
}

/**
 * #### Plan Refine
 * What refining will search: the shortlist from the document's chunks, each
 * branch's own (#275), and its existing tags.
 *
 * @param chunks - each of the document's chunk searches' raw scores
 */
export function planRefine(
  input: RefineInput,
  chunks: readonly (readonly ChunkScore[])[],
): RefinePlan {
  const run = runInput(input)
  const {scored, unscored} = candidatesBy(run)
  // Ranked among those it can score, so one it can't takes no place from another.
  const usable = chunks.map((results) => results.filter(({concept}) => scored.has(concept)))
  const candidates = new Set([...scored, ...unscored])
  return {
    requests: shortlistSearches(run, documentPlan(run), new Map([[input.document.id, usable]])),
    leftOut: shortlistConcepts(chunks, input.rules.shortlistSize, candidates).filter((c) =>
      unscored.has(c),
    ),
  }
}

export type RefineDriven =
  /** `stale`: scored on text from before an edit, or on text it couldn't match to the document. */
  | {status: 'done'; spent: number; results: RunResults; stale: boolean}
  /**
   * Sanity hasn't embedded the document, or not since an edit: it stopped at
   * the first search to say so.
   */
  | {status: 'not-embedded'; reason: 'missing' | 'stale'; spent: number}
  | {status: 'aborted'; spent: number}
  | {status: 'failed'; spent: number; error: unknown}

/**
 * #### Drive Refine
 * Sends the plan's searches one at a time, never retried, as a scheme run does
 * (`./drive`). **It stops at the first concept that scored itself and not the
 * document:** the document isn't embedded yet, and every other search would
 * say the same. Or it scored on the text from before an edit, which that search
 * returns too (`./embeddedText`).
 *
 * @param options.document - the document as it is now, to compare with what was
 *   embedded; without it, only a missing score stops the refine
 * @param options.acceptStale - go on with text that doesn't match, for a refine
 *   already stopped once for it: a document the check can't read as Sanity
 *   does would never pass
 */
export async function driveRefine(
  document: string,
  requests: readonly ForwardRequest[],
  forward: (request: ForwardRequest, embeddedText: boolean) => Promise<ForwardScores>,
  options: {
    signal?: AbortSignal
    onProgress?: (progress: DriveProgress) => void
    document?: Readonly<Record<string, unknown>>
    acceptStale?: boolean
  } = {},
): Promise<RefineDriven> {
  const {signal, onProgress, acceptStale = false} = options
  const answers = new Map<string, ForwardScores>()
  let spent = 0
  let checked = options.document === undefined
  let stale = false
  for (const request of requests) {
    if (signal?.aborted) return {status: 'aborted', spent}
    // Counted once sent: a search that fails may still be billed.
    spent++
    try {
      const answer = await forward(request, !checked)
      onProgress?.({spent, estimate: requests.length})
      if (isScored(answer.self) && !isScored(answer.scores.get(document))) {
        return {status: 'not-embedded', reason: 'missing', spent}
      }
      const embedded = answer.embedded?.get(document)
      if (!checked && options.document && embedded) {
        checked = true
        stale = isEmbeddingStale(options.document, embedded)
        if (stale && !acceptStale) return {status: 'not-embedded', reason: 'stale', spent}
      }
      answers.set(request.concept, answer)
    } catch (error) {
      return {status: 'failed', spent, error}
    }
  }
  return signal?.aborted
    ? {status: 'aborted', spent}
    : {status: 'done', spent, results: {forward: answers}, stale}
}

/** A concept refined to Strong or Good, with its anchored score. */
export type RefinedMatch = {concept: string; score: number; tier: 'strong' | 'good'}

export type Refined = {
  /**
   * Each field's Strong and Good matches, best first: only its branch's, when
   * it's filtered to one, and none it has blocked. By score alone, so more can
   * match than the field has room for.
   */
  matches: Map<string, RefinedMatch[]>
  /** Every concept scored, by its anchored score, best first. */
  scores: Map<string, number>
  thresholds: Thresholds
  /** Sanity's embedding model changed, as seen here or held: see `RunOutcome.modelShift`. */
  modelShift: HeldModelShift | null
  /** What to save, for `useWriteRecords`: one transaction. */
  mutations: RecordMutation[]
}

/**
 * Each document's best match in the scheme's stored scores, on its
 * calibration: what a precision level sets the thresholds from (D41).
 */
function storedBest(input: RunInput, calibration: Calibration): Map<string, number> {
  const best = new Map<string, number>()
  for (const concept of input.concepts) {
    if (!isCandidate(input, concept)) continue
    const record = currentRecord(input, concept)
    if (!record || record.self === null || record.self <= calibration.floor) continue
    for (const entry of record.scores) {
      if (!entry.keptBy.includes(input.scheme) || !isScored(entry.raw)) continue
      const score = anchored(entry.raw, record.self, calibration.floor)
      best.set(entry.doc, Math.max(best.get(entry.doc) ?? -Infinity, score))
    }
  }
  return best
}

/**
 * #### Assemble Refine
 * The refined matches, and what to save.
 *
 * The thresholds are the ones the scheme's panel gives its precision level
 * (`thresholdsFor`, D92), from the scores already stored: never those last
 * staged under, which a recalibration since would have moved (D95).
 */
export function assembleRefine(input: RefineInput & {now: string}, results: RunResults): Refined {
  const run = {...runInput(input), now: input.now}
  const {id} = input.document
  const outcome = assembleDocument(run, documentPlan(run), results)

  const best = storedBest(run, input.calibration)
  const own = outcome.best.get(id)
  if (own === undefined) best.delete(id)
  else best.set(id, own)
  const thresholds = levelThresholds(
    best.values(),
    input.held?.settings.precision ?? DEFAULT_SELECTION_SETTINGS.precision,
    input.floors ?? calibratedThresholds(input.calibration),
  )

  const scores = new Map<string, number>()
  const matches = new Map<string, RefinedMatch[]>()
  for (const [field, {candidates, state}] of outcome.fields.get(id) ?? []) {
    const ranked = [...candidates].sort((a, b) => b.score - a.score)
    matches.set(
      field,
      ranked.flatMap(({concept, score}): RefinedMatch[] =>
        score < thresholds.good || state.excluded?.has(concept)
          ? []
          : [{concept, score, tier: score >= thresholds.strong ? 'strong' : 'good'}],
      ),
    )
  }
  for (const {concept, score} of [...outcome.pool].sort((a, b) => b.score - a.score)) {
    scores.set(concept, score)
  }
  return {matches, scores, thresholds, modelShift: outcome.modelShift, mutations: outcome.mutations}
}

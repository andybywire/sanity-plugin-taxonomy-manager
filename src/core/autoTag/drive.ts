/**
 * #### Drive
 * Sends a scheme run's searches (`./run`) in the order the engine needs them:
 * the first searches, round by round (#283); then, on the shortlist path, each
 * stale document's chunks, followed by the forward searches their shortlists
 * call for. It hands back every forward answer by concept, a concept's groups
 * of 199 merged into one (#281), which `assembleRun` takes as it stands.
 *
 * **Searches go one at a time** (D24): each waits for the one before, so
 * progress is exact and nothing bursts against the search's rate limits.
 * **Each finished round is reported** (#283), so a caller can save what it
 * finished as the run goes (`roundsWrite`). **A run that's aborted or fails
 * stops** between searches, says what it spent, and hands back the rounds it
 * finished and every answer so far.
 *
 * The searches are given to it, so it's pure: `useSchemeRun` passes the data
 * port's, and tests pass their own.
 */

import {
  chunkSearches,
  conceptsInPlay,
  searchRounds,
  shortlistSearches,
  type ForwardRequest,
  type RunInput,
  type RunPlan,
  type RunResults,
} from './run'
import {mergeForward, type ForwardScores} from './search'
import type {ChunkScore} from './shortlist'

/** One chunk's search, against the concepts in play. */
export type ChunkRequest = {document: string; text: string; concepts: string[]}

/** The searches a run sends. **Each is one billed read.** */
export type RunSearchers = {
  forward: (request: ForwardRequest) => Promise<ForwardScores>
  chunk: (request: ChunkRequest) => Promise<ChunkScore[]>
}

/**
 * Searches spent so far, against the most the run can still spend. The
 * estimate starts as the plan's upper bound and tightens to the exact count
 * once the shortlists are known.
 */
export type DriveProgress = {spent: number; estimate: number}

/**
 * The rounds of first searches finished so far (#283), the searches spent,
 * and every forward answer so far: a later round's groups already answered
 * are among them, so a caller saves only the finished rounds' documents
 * (`roundsWrite`).
 */
export type FinishedRounds = {rounds: number; spent: number; results: RunResults}

export type DriveOptions = {
  onProgress?: (progress: DriveProgress) => void
  /**
   * Called as each round of first searches finishes (#283), and awaited
   * before the next search is sent. It shouldn't throw: what it throws, the
   * run throws.
   */
  onRound?: (finished: FinishedRounds) => void | Promise<void>
  /** Checked before each search. */
  signal?: AbortSignal
}

/**
 * How a run's searches ended. `spent` counts every search sent, a failed one
 * included, since it may have been billed. A run that stopped hands back the
 * rounds it finished and every answer so far (#283).
 */
export type DriveResult =
  | {status: 'complete'; spent: number; results: RunResults}
  | ({status: 'aborted'} & FinishedRounds)
  | ({status: 'failed'; error: unknown} & FinishedRounds)

/** Stopped between searches: aborted, or a search failed. */
class Stopped extends Error {
  constructor(readonly result: DriveResult) {
    super(result.status)
  }
}

/**
 * #### Drive Run
 * Sends the plan's searches and collects their answers. A failed search ends
 * the run as `failed` rather than throwing.
 */
export async function driveRun(
  input: RunInput,
  plan: RunPlan,
  searchers: RunSearchers,
  {onProgress, onRound, signal}: DriveOptions = {},
): Promise<DriveResult> {
  let spent = 0
  let estimate = plan.estimate
  let rounds = 0
  const forward = new Map<string, ForwardScores>()
  const sofar = (): FinishedRounds => ({rounds, spent, results: {forward: new Map(forward)}})

  async function send<T>(search: () => Promise<T>): Promise<T> {
    if (signal?.aborted) throw new Stopped({status: 'aborted', ...sofar()})
    spent += 1
    let answer: T
    try {
      answer = await search()
    } catch (error) {
      throw new Stopped({status: 'failed', error, ...sofar()})
    }
    onProgress?.({spent, estimate})
    return answer
  }

  // A concept's search goes in groups of 199 (#281), so its groups' answers are merged into one.
  const sendForward = async (requests: readonly ForwardRequest[]) => {
    for (const request of requests) {
      const answer = await send(() => searchers.forward(request))
      const before = forward.get(request.concept)
      forward.set(request.concept, before ? mergeForward(before, answer) : answer)
    }
  }

  try {
    onProgress?.({spent, estimate})
    for (const round of searchRounds(input, plan)) {
      await sendForward(round.requests)
      rounds += 1
      await onRound?.(sofar())
    }

    const chunks = chunkSearches(input, plan)
    if (chunks.length > 0) {
      const concepts = conceptsInPlay(plan)
      const chunkResults = new Map<string, ChunkScore[][]>()
      for (const {document, text} of chunks) {
        const scores = await send(() => searchers.chunk({document, text, concepts}))
        const list = chunkResults.get(document)
        if (list) list.push(scores)
        else chunkResults.set(document, [scores])
      }
      const shortlisted = shortlistSearches(input, plan, chunkResults)
      estimate = spent + shortlisted.length
      onProgress?.({spent, estimate})
      await sendForward(shortlisted)
    }
  } catch (error) {
    if (error instanceof Stopped) return error.result
    throw error
  }

  return {status: 'complete', spent, results: {forward}}
}

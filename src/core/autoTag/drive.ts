/**
 * #### Drive
 * Sends a scheme run's searches (`./run`) in the order the engine needs them:
 * the first searches; then, on the shortlist path, each stale document's
 * chunks, followed by the forward searches their shortlists call for. It
 * hands back every forward answer by concept, a concept's groups of 199
 * merged into one (#281), which `assembleRun` takes as it stands.
 *
 * **Searches go one at a time** (D24): each waits for the one before, so
 * progress is exact and nothing bursts against the search's rate limits.
 * **A run that's aborted or fails stops** between searches and says what it
 * spent, and its caller writes nothing (D24).
 *
 * The searches are given to it, so it's pure: `useSchemeRun` passes the data
 * port's, and tests pass their own.
 */

import {
  chunkSearches,
  conceptsInPlay,
  firstSearches,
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

export type DriveOptions = {
  onProgress?: (progress: DriveProgress) => void
  /** Checked before each search. */
  signal?: AbortSignal
}

/**
 * How a run's searches ended. `spent` counts every search sent, a failed one
 * included, since it may have been billed.
 */
export type DriveResult =
  | {status: 'complete'; spent: number; results: RunResults}
  | {status: 'aborted'; spent: number}
  | {status: 'failed'; spent: number; error: unknown}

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
  {onProgress, signal}: DriveOptions = {},
): Promise<DriveResult> {
  let spent = 0
  let estimate = plan.estimate
  const forward = new Map<string, ForwardScores>()

  async function send<T>(search: () => Promise<T>): Promise<T> {
    if (signal?.aborted) throw new Stopped({status: 'aborted', spent})
    spent += 1
    let answer: T
    try {
      answer = await search()
    } catch (error) {
      throw new Stopped({status: 'failed', spent, error})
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
    await sendForward(firstSearches(input, plan))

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

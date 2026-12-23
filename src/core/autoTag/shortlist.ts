/**
 * #### Shortlist
 * How one document is scored without a search for every concept: its chunks
 * (`./chunks`) query the scheme's concepts, the best of those are shortlisted,
 * and only the shortlist is scored forward, narrowed to the document.
 *
 * From the research (`research/plan.md` → "The reverse direction"): a query
 * from the document is good for recall and unreliable for scores. Reverse
 * scores alone gave v5's exact tags on 9 of 37 documents; the top 15 concepts
 * by the mean of each document's best two chunks, scored forward, reproduced
 * v5 on 68 of 73. So the chunks pick, and forward scoring decides.
 *
 * Pure.
 */

/** One concept's raw score from one chunk's query. */
export type ChunkScore = {concept: string; score: number}

/** A concept with the score a document's chunks give it. */
export type RankedConcept = {concept: string; score: number}

/**
 * #### Rank Concepts
 * Every concept the chunks scored, by the mean of its best two chunk scores,
 * best first. A concept with one chunk score uses it alone. Ties keep the
 * order the concepts were first seen in.
 *
 * Mean of the best two, rather than the best chunk or the mean of all: in the
 * research it placed v5's deepest tag highest, and reproduced v5 on 72 of 73
 * documents at 20, against 69 for either alternative.
 *
 * @param chunks - each chunk query's raw scores
 */
export function rankConcepts(chunks: readonly (readonly ChunkScore[])[]): RankedConcept[] {
  const scores = new Map<string, number[]>()
  for (const results of chunks) {
    for (const {concept, score} of results) {
      const list = scores.get(concept)
      if (list) list.push(score)
      else scores.set(concept, [score])
    }
  }
  const ranked = [...scores].map(([concept, list]) => {
    const best = [...list].sort((a, b) => b - a).slice(0, 2)
    return {concept, score: best.reduce((sum, score) => sum + score, 0) / best.length}
  })
  // A stable sort, so ties keep the order first seen.
  return ranked.sort((a, b) => b.score - a.score)
}

/**
 * #### Shortlist Concepts
 * The `size` best of them ({@link rankConcepts}), in order.
 *
 * @param chunks - each chunk query's raw scores
 * @param among - only these concepts, ranked as before: a branch's own
 *   shortlist, for a field filtered to it (#275)
 */
export function shortlistConcepts(
  chunks: readonly (readonly ChunkScore[])[],
  size: number,
  among?: ReadonlySet<string>,
): string[] {
  return rankConcepts(chunks)
    .filter(({concept}) => !among || among.has(concept))
    .slice(0, size)
    .map(({concept}) => concept)
}

/**
 * #### Forward Concepts
 * What a document's forward queries score: the shortlist, then the field's
 * existing tags that are in play and not already shortlisted (Andy,
 * 2026-12-06), so existing tags are compared on the same scale as new
 * matches. An existing tag that isn't in play, such as a concept from another
 * scheme, goes unscored, and selection keeps it (`./selection`).
 */
export function forwardConcepts(
  shortlist: readonly string[],
  existing: readonly string[],
  inPlay: ReadonlySet<string>,
): string[] {
  const chosen = new Set(shortlist)
  for (const concept of existing) if (inPlay.has(concept)) chosen.add(concept)
  return [...chosen]
}

/** How a document will be scored, and how many searches it costs at most. */
export type ScoringPlan = {mode: 'shortlist' | 'forward-all'; searches: number}

/**
 * #### Plan Scoring
 * The over-query rule (`auto-tag-direction.md` → Matching): shortlist only
 * when it costs fewer searches than scoring every concept in play forward. A
 * long body against a short vocabulary can cost more to shortlist than to
 * score everything, and wouldn't do better.
 *
 * The shortlist's cost is counted at its worst: a search per chunk, plus the
 * shortlist and every existing tag, capped at the concepts in play. So the
 * rule can only fall back to scoring everything, never to anything worse, and
 * `searches` is an upper bound for the estimate shown before a run. A
 * document with no text to chunk scores everything forward.
 *
 * @param counts.chunks - the document's chunks
 * @param counts.concepts - the concepts in play: the scheme's candidates,
 *   less the field's exclusions
 * @param counts.existing - the field's existing tags in play
 * @param counts.shortlistSize - from the rules
 */
export function planScoring(counts: {
  chunks: number
  concepts: number
  existing: number
  shortlistSize: number
}): ScoringPlan {
  const {chunks, concepts, existing, shortlistSize} = counts
  const shortlisting = chunks + Math.min(concepts, shortlistSize + existing)
  if (chunks === 0 || shortlisting >= concepts) return {mode: 'forward-all', searches: concepts}
  return {mode: 'shortlist', searches: shortlisting}
}

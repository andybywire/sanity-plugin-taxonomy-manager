import type {Tier} from './stored-run.ts'

/** One field of one document: what its writer meant it to hold, and what AutoTag gave it. */
export type FieldResult = {
  /** `<type>/<slug>`. */
  document: string
  type: string
  field: string
  intended: readonly string[]
  given: readonly {label: string; tier: Tier}[]
  /** Every stored score the field could take, by label. */
  scores: ReadonlyMap<string, number>
}

/** So many, out of so many. */
export type Share = {of: number; count: number}

export type Summary = {
  documents: number
  intended: number
  given: number
  /** Given and intended. */
  both: number
  precision: number | null
  recall: number | null
  /** By what let a tag in: how many were intended. */
  tiers: Record<Tier, Share>
  /** The best-scoring concept, where anything was intended: how often it was one that was. */
  best: Share
  /** Fields meant to hold nothing: how many got a tag anyway. */
  empty: Share
}

const ratio = (count: number, of: number) => (of > 0 ? count / of : null)

/** #### Summarize: how a set of fields did, counted tag by tag. */
export function summarize(results: readonly FieldResult[]): Summary {
  const share = (): Share => ({count: 0, of: 0})
  const add = (to: Share, hit: boolean) => {
    to.of += 1
    if (hit) to.count += 1
  }
  const tiers = {strong: share(), good: share(), minimum: share()}
  const best = share()
  const empty = share()
  let intended = 0
  for (const result of results) {
    const wanted = new Set(result.intended)
    intended += wanted.size
    for (const {label, tier} of result.given) add(tiers[tier], wanted.has(label))
    if (wanted.size === 0) add(empty, result.given.length > 0)
    else if (result.scores.size > 0) {
      const [top] = [...result.scores].reduce((a, b) => (b[1] > a[1] ? b : a))
      add(best, wanted.has(top))
    }
  }
  const given = tiers.strong.of + tiers.good.of + tiers.minimum.of
  const both = tiers.strong.count + tiers.good.count + tiers.minimum.count
  return {
    documents: new Set(results.map(({document}) => document)).size,
    intended,
    given,
    both,
    precision: ratio(both, given),
    recall: ratio(both, intended),
    tiers,
    best,
    empty,
  }
}

export type ConceptSummary = {
  label: string
  intended: number
  given: number
  both: number
  /**
   * How well its scores tell the fields meant to hold it from the rest: the chance that one that
   * is outscores one that isn't. 1 is perfect and 0.5 is chance. `null` with none on either side.
   *
   * **It flatters a concept in a large scheme.** Only a document's best 12 are stored, and a score
   * that wasn't counts here as the lowest there is.
   */
  separation: number | null
}

/** #### Summarize Concepts: how each concept did across the fields that could take it. */
export function summarizeConcepts(
  results: readonly FieldResult[],
  labels: Iterable<string>,
): ConceptSummary[] {
  return [...labels].map((label) => {
    const meant = results.filter(({intended}) => intended.includes(label))
    const others = results.filter(({intended}) => !intended.includes(label))
    const gave = (fields: readonly FieldResult[]) =>
      fields.filter(({given}) => given.some((tag) => tag.label === label)).length
    const both = gave(meant)
    return {
      label,
      intended: meant.length,
      given: both + gave(others),
      both,
      separation: separation(
        meant.map(({scores}) => scores.get(label) ?? -Infinity),
        others.map(({scores}) => scores.get(label) ?? -Infinity),
      ),
    }
  })
}

function separation(meant: readonly number[], others: readonly number[]): number | null {
  if (meant.length === 0 || others.length === 0) return null
  const wins = meant.reduce(
    (sum, a) => sum + others.reduce((won, b) => won + (a > b ? 1 : a === b ? 0.5 : 0), 0),
    0,
  )
  return wins / (meant.length * others.length)
}

/** A small seeded generator (mulberry32), so the same results always give the same ranges. */
function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * #### Range
 * The 95% range a figure would likely fall in had the package held other documents like these: the
 * documents are drawn again at random, each with all its fields, and the figure worked out each
 * time. A difference between two ways of tagging takes both in one `figure`, so the same documents
 * are drawn for each.
 *
 * @param figure - `null` when it can't be worked out from a draw, which is then left out
 */
export function range<T extends {document: string}>(
  results: readonly T[],
  figure: (results: readonly T[]) => number | null,
  draws = 2000,
): [low: number, high: number] | null {
  const byDocument = [...Map.groupBy(results, ({document}) => document).values()]
  const next = random(1)
  const figures: number[] = []
  for (let i = 0; i < draws; i++) {
    const drawn = byDocument.flatMap(() => byDocument[Math.floor(next() * byDocument.length)])
    const value = figure(drawn)
    if (value !== null) figures.push(value)
  }
  if (figures.length === 0) return null
  figures.sort((a, b) => a - b)
  const at = (share: number) =>
    figures[Math.min(figures.length - 1, Math.floor(share * figures.length))]
  return [at(0.025), at(0.975)]
}

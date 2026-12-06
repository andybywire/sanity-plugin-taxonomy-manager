/**
 * #### Tag Selection
 * Which concepts tag a document, from each candidate concept's anchored score
 * for it (`./scale`).
 *
 * Ported from the research's tagger (`docs/development/embeddings-tagging/
 * prototype/tagger.ts`), which five rounds of evaluation measured. The golden
 * test holds this port to that one: given the research's v5 matrix and
 * config, it reproduces v5's tags exactly.
 *
 * **The rules**, each configurable through {@link SelectionRules}, with the
 * research's values as {@link DEFAULT_SELECTION_RULES}:
 *
 * - **Bands of slots, filled in band order, best score first.** By default
 *   three slots take tags scoring at least 0.45, then three more take tags
 *   scoring at least 0.54. A band's minimum never falls below the one before
 *   it, so scores fall and thresholds don't, and the first candidate to miss
 *   its slot ends the fill.
 * - **The narrower concept wins.** No tag sits beside its own broader concept.
 *   If a concept and one of its broader concepts both *earned a slot on
 *   score*, the broader one gives its slot up, and the fill runs again without
 *   it, so the next candidate in line takes the slot. A narrower concept that
 *   would not have made the cut on its own score can't push out a broader one
 *   that did: the other reading, where any narrower concept clearing a band
 *   evicts its broader, let a weak child evict a strong parent from a document
 *   that was full anyway (`research/plan.md` → Specs → Tagger).
 * - **A minimum number of tags.** A document left short gets the best of what
 *   is left, below the bands if need be, still never beside another tag. With
 *   the default minimum of one, this only ever gives an untagged document its
 *   single best concept.
 *
 * **Every broader concept counts**, not only the first: SKOS has no "first"
 * broader (Andy, 2026-12-05). The research recorded one parent per concept, so
 * the two readings agree on its evidence.
 *
 * **Not here yet:** existing and author tags, sticky tags, exclusions and field
 * limits. They come with the next selection piece, under the re-tagging rules
 * of `auto-tag-direction.md`. Two of the research tagger's options are left out
 * for good: the rule of N, which it never built, and combining several queries
 * per concept, which it stopped using after its second round.
 *
 * Pure.
 */

/** One band of slots: up to `count` tags, each scoring at least `min` on the anchored scale. */
export type Band = {count: number; min: number}

/**
 * How a concept and its broader concepts share a document.
 *
 * - `narrower-wins`: never both; the narrower concept keeps its slot.
 * - `off`: no rule; a concept may sit beside its broader concept.
 */
export type Specificity = 'narrower-wins' | 'off'

/** The rules that pick a document's tags. */
export type SelectionRules = {
  /** The slots, band by band. A band's `min` may not fall below the one before it. */
  bands: readonly Band[]
  /** How many tags a document gets at least, whether or not they clear a band. */
  minimum: number
  specificity: Specificity
}

/**
 * The research's values (Andy, 2026-10-26, from the score spike's threshold
 * table): 0.45 was about the top 15% of concept–document pairs then, and 0.54
 * about the top 5%. v5 was selected with them.
 */
export const DEFAULT_SELECTION_RULES: Readonly<SelectionRules> = Object.freeze({
  bands: Object.freeze([
    Object.freeze({count: 3, min: 0.45}),
    Object.freeze({count: 3, min: 0.54}),
  ]),
  minimum: 1,
  specificity: 'narrower-wins',
})

/** A candidate concept's anchored score for one document. */
export type Candidate = {concept: string; score: number}

/** What a selection needs to know beyond the scores. */
export type SelectionContext = {
  /** Each concept's broader concepts, by id. A concept with none may be left out. */
  broaderOf: ReadonlyMap<string, readonly string[]>
}

/** The slot a tag filled: a slot in a band (numbered from 1), or the minimum's top-up. */
export type Slot = {kind: 'band'; band: number} | {kind: 'minimum'}

/** One tag, with the anchored score that earned it. */
export type Tag = {concept: string; score: number; slot: Slot}

/**
 * What can be wrong with a set of rules, for a configuration UI to show.
 * Bands are numbered from 1.
 */
export type SelectionRulesProblem =
  | {code: 'no-bands'}
  | {code: 'band-count'; band: number}
  | {code: 'band-min'; band: number}
  | {code: 'band-min-falls'; band: number}
  | {code: 'minimum'}
  | {code: 'minimum-exceeds-slots'}

const isWholeNumber = (n: number) => Number.isInteger(n)

/**
 * #### Selection Rules Problems
 * Everything wrong with `rules`, in band order; empty when they can be used.
 *
 * - **`no-bands`:** there are no slots to fill.
 * - **`band-count`:** a band's `count` is not a whole number of at least one.
 * - **`band-min`:** a band's `min` is not a finite number.
 * - **`band-min-falls`:** a band's `min` is below the band before it. The fill
 *   stops at the first miss, which is only right while thresholds never fall.
 * - **`minimum`:** the minimum is not a whole number of zero or more.
 * - **`minimum-exceeds-slots`:** the minimum asks for more tags than the bands
 *   have slots.
 */
export function selectionRulesProblems(rules: Readonly<SelectionRules>): SelectionRulesProblem[] {
  const problems: SelectionRulesProblem[] = []
  if (rules.bands.length === 0) problems.push({code: 'no-bands'})
  rules.bands.forEach((band, i) => {
    if (!isWholeNumber(band.count) || band.count < 1)
      problems.push({code: 'band-count', band: i + 1})
    if (!Number.isFinite(band.min)) problems.push({code: 'band-min', band: i + 1})
    else if (i > 0 && band.min < rules.bands[i - 1].min) {
      problems.push({code: 'band-min-falls', band: i + 1})
    }
  })
  if (!isWholeNumber(rules.minimum) || rules.minimum < 0) problems.push({code: 'minimum'})
  else {
    const slots = rules.bands.reduce((sum, band) => sum + band.count, 0)
    if (rules.minimum > slots) problems.push({code: 'minimum-exceeds-slots'})
  }
  return problems
}

/**
 * #### Select Tags
 * One document's tags, in slot order.
 *
 * @param candidates - every candidate concept's anchored score for the
 *   document. Ties keep the order given.
 * @param context - what the rules need beyond the scores
 * @param rules - defaults to {@link DEFAULT_SELECTION_RULES}
 * @throws Error when the rules have problems ({@link selectionRulesProblems});
 *   a UI checks them first
 */
export function selectTags(
  candidates: readonly Candidate[],
  context: SelectionContext,
  rules: Readonly<SelectionRules> = DEFAULT_SELECTION_RULES,
): Tag[] {
  const problems = selectionRulesProblems(rules)
  if (problems.length > 0) {
    throw new Error(
      `[autoTag] the selection rules have problems: ${problems.map((p) => JSON.stringify(p)).join(', ')}`,
    )
  }

  // One threshold per slot, in band order: [0.45, 0.45, 0.45, 0.54, 0.54, 0.54]
  // by default.
  const slots = rules.bands.flatMap((band, i) =>
    Array.from({length: band.count}, () => ({min: band.min, band: i + 1})),
  )

  const isBroaderOf = (broader: string, narrower: string) =>
    context.broaderOf.get(narrower)?.includes(broader) ?? false
  const beside = (a: string, b: string) =>
    rules.specificity === 'narrower-wins' && (isBroaderOf(a, b) || isBroaderOf(b, a))

  // A stable sort, so ties keep the order given.
  const ranked = [...candidates].sort((a, b) => b.score - a.score)

  // Fill by score. If a concept and one of its broader concepts both earned a
  // slot, drop the broader one and fill again. Each pass drops at least one
  // more concept, so this ends.
  const dropped = new Set<string>()
  let tags: Tag[]
  for (;;) {
    tags = []
    for (const candidate of ranked) {
      if (dropped.has(candidate.concept)) continue
      const slot = slots[tags.length]
      // Scores fall and thresholds never do, so the first miss ends the fill.
      if (!slot || candidate.score < slot.min) break
      tags.push({...candidate, slot: {kind: 'band', band: slot.band}})
    }
    if (rules.specificity === 'off') break
    const broader = tags.filter((t) => tags.some((u) => isBroaderOf(t.concept, u.concept)))
    if (broader.length === 0) break
    for (const t of broader) dropped.add(t.concept)
  }

  // The minimum: top up from the best of what is left, never beside another tag.
  for (const candidate of ranked) {
    if (tags.length >= rules.minimum) break
    if (tags.some((t) => t.concept === candidate.concept || beside(t.concept, candidate.concept))) {
      continue
    }
    tags.push({...candidate, slot: {kind: 'minimum'}})
  }

  return tags
}

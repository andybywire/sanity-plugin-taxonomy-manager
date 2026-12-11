/**
 * #### Tag Selection
 * Which concepts tag a document's field, from each candidate concept's
 * anchored score for the document (`./scale`), the tags the field already
 * holds, and the marks an author set on it.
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
 * - **A minimum number of tags.** A field left short gets the best of what is
 *   left, below the bands if need be, still never beside another tag. With the
 *   default minimum of one, this only ever gives an empty field its single
 *   best concept.
 * - **Which top concepts may be candidates** ({@link isCandidateConcept}).
 *
 * **Every broader concept counts**, not only the first: SKOS has no "first"
 * broader (Andy, 2026-12-05). The research recorded one parent per concept, so
 * the two readings agree on its evidence.
 *
 * **A field's existing tags, and the author's marks** (D13 in
 * `session-1-decisions.md`, Andy, 2026-12-06). Auto Tag reads nothing into a
 * tag an author added or removed by hand. Two explicit marks, per document and
 * field, carry intent:
 *
 * - **Sticky**, on an applied tag: kept, first, and never bumped.
 * - **Excluded**, on a term the field doesn't hold: never a candidate, not even
 *   for the minimum. Applying an excluded term clears its exclusion
 *   (`./marks`), so a field never holds one; a stale exclusion on a held term
 *   is ignored here.
 *
 * Every other existing tag faces every rule except the band thresholds. It is
 * never removed for scoring low; it goes only when stronger matches need the
 * room in a full field, or when its narrower concept earns a place. An
 * existing tag the run has no score for is kept, since there is nothing to
 * compare it with. Auto Tag never bumps more tags than it adds.
 *
 * **Left out for good:** two of the research tagger's options, the rule of N,
 * which it never built, and combining several queries per concept, which it
 * stopped using after its second round.
 *
 * Pure.
 */

/**
 * One band of slots: up to `count` tags, each scoring at least `min` on the
 * anchored scale. `share` is the band's target: the share of all
 * concept–document pairs in a pass that should clear `min`, from which
 * calibration sets it (`./calibration`). Selection reads only `count` and
 * `min`.
 */
export type Band = {count: number; min: number; share: number}

/**
 * How a concept and its broader concepts share a field.
 *
 * - `narrower-wins`: never both; the narrower concept keeps its slot.
 * - `off`: no rule; a concept may sit beside its broader concept.
 */
export type Specificity = 'narrower-wins' | 'off'

/**
 * Which top concepts may be candidates.
 *
 * - `leaves`: a top concept with narrower concepts in the scheme is a grouping
 *   term, not a tag; a top concept with none, as in a flat scheme, is a tag.
 * - `never`: no top concept, the research's rule. Its seven top concepts were
 *   all grouping terms.
 * - `always`: every concept competes.
 */
export type TopConcepts = 'leaves' | 'never' | 'always'

/** The rules that pick a field's tags. */
export type SelectionRules = {
  /** The slots, band by band. A band's `min` may not fall below the one before it. */
  bands: readonly Band[]
  /** How many tags a field gets at least, whether or not they clear a band. */
  minimum: number
  specificity: Specificity
  topConcepts: TopConcepts
  /**
   * How many concepts a document's chunks shortlist for forward scoring, when
   * it is scored on its own (`./shortlist`). Not a selection rule, but set
   * with them, per scheme.
   */
  shortlistSize: number
}

/**
 * The research's values (Andy, 2026-10-26, from the score spike's threshold
 * table): 0.45 was about the top 15% of concept–document pairs then, and 0.54
 * about the top 5%, which are the bands' target shares. v5 was selected with
 * them. The shortlist's 15 is the research's too: it reproduced v5's tags on 68
 * of 73 documents. `topConcepts` is the plugin's (D11, 2026-12-05): the
 * research's `never` leaves a flat scheme nothing to tag with.
 */
export const DEFAULT_SELECTION_RULES: Readonly<SelectionRules> = Object.freeze({
  bands: Object.freeze([
    Object.freeze({count: 3, min: 0.45, share: 0.15}),
    Object.freeze({count: 3, min: 0.54, share: 0.05}),
  ]),
  minimum: 1,
  specificity: 'narrower-wins',
  topConcepts: 'leaves',
  shortlistSize: 15,
})

/**
 * What happens to a field's existing tags.
 *
 * - `reevaluate`: existing tags that aren't sticky can be bumped by stronger
 *   matches, or replaced by their narrower concept.
 * - `keep`: every existing tag stays; new tags only fill free room.
 */
export type ExistingTags = 'reevaluate' | 'keep'

/**
 * Which matches a field takes (D30, superseding D26's two). Candidates are
 * ranked by score, so strong matches come first in every option.
 *
 * - `strong`: only matches at or above the highest band's minimum. No minimum
 *   tag, so slots may stay empty.
 * - `strong-and-good`: a match in any band. No minimum tag.
 * - `every-field`: a match in any band, then the best of what is left tops a
 *   field up to the rules' minimum, however weak.
 */
export type Matches = 'strong' | 'strong-and-good' | 'every-field'

/** Every existing-tags choice, in the panel's order. */
export const EXISTING_TAGS: readonly ExistingTags[] = Object.freeze(['reevaluate', 'keep'])

/** Every matches option, in the panel's order. */
export const MATCHES: readonly Matches[] = Object.freeze([
  'strong',
  'strong-and-good',
  'every-field',
])

/**
 * The choices for every field a run tags (D13, D30), both made when staging.
 * On a single-reference field they decide whether to replace the held term,
 * and whether an empty field gets its best match however weak.
 */
export type SelectionOptions = {existingTags: ExistingTags; matches: Matches}

export const DEFAULT_SELECTION_OPTIONS: Readonly<SelectionOptions> = Object.freeze({
  existingTags: 'reevaluate',
  matches: 'every-field',
})

/** A candidate concept's anchored score for one document. */
export type Candidate = {concept: string; score: number}

/** What a selection needs to know beyond the scores. */
export type SelectionContext = {
  /** Each concept's broader concepts, by id. A concept with none may be left out. */
  broaderOf: ReadonlyMap<string, readonly string[]>
}

/** One field as it stands, and the author's marks on it (D13). */
export type FieldState = {
  /** The concepts the field holds, by published id, in field order. */
  existing: readonly string[]
  /** Concepts marked sticky on this field. A mark on a concept the field doesn't hold is ignored. */
  sticky?: ReadonlySet<string>
  /**
   * Concepts excluded on this field: never proposed. Applying one clears its
   * exclusion (`./marks`), so a held concept can't be excluded; a stale mark
   * on one is ignored.
   */
  excluded?: ReadonlySet<string>
  /**
   * The most tags the field may hold, from its `Rule.max`; 1 for a single
   * reference. `null` when no limit could be read, and the bands' slots cap
   * the field instead (D5).
   */
  limit: number | null
}

/** The slot a selected tag filled: a slot in a band (numbered from 1), or the minimum's top-up. */
export type Slot = {kind: 'band'; band: number} | {kind: 'minimum'}

/** One tag of a fresh selection, with the anchored score that earned it. */
export type Tag = {concept: string; score: number; slot: Slot}

/** One tag of a planned field. */
export type FieldTag = {
  concept: string
  /** Its anchored score in this run; `null` for an existing tag the run didn't score. */
  score: number | null
  /** A slot it earned, or `sticky` or `existing` for a tag the field already held. */
  slot: Slot | {kind: 'sticky'} | {kind: 'existing'}
  status: 'kept' | 'added'
}

/** An existing tag the plan takes off the field, and why. */
export type RemovedTag = {
  concept: string
  score: number | null
  /**
   * - `field-full`: stronger matches needed the room.
   * - `specificity`: it sits beside the concept `by` (its narrower concept, or
   *   a sticky tag).
   */
  reason: 'field-full' | 'specificity'
  by: string | null
}

/** What a run would do to one field. */
export type FieldPlan = {
  /** The field's tags after the run: kept tags in field order, then added tags best first. */
  tags: FieldTag[]
  removed: RemovedTag[]
  /**
   * True when the field holds more tags after the run than its limit allows,
   * or, with no limit read, more than the bands have slots. Only a field that
   * was already over before the run can be, since a run adds only into room.
   */
  overLimit: boolean
}

/**
 * What can be wrong with a set of rules, for a configuration UI to show.
 * Bands are numbered from 1.
 */
export type SelectionRulesProblem =
  | {code: 'no-bands'}
  | {code: 'band-count'; band: number}
  | {code: 'band-min'; band: number}
  | {code: 'band-min-falls'; band: number}
  | {code: 'band-share'; band: number}
  | {code: 'band-share-rises'; band: number}
  | {code: 'minimum'}
  | {code: 'minimum-exceeds-slots'}
  | {code: 'shortlist-size'}

const isWholeNumber = (n: number) => Number.isInteger(n)
const isShare = (n: number) => Number.isFinite(n) && n > 0 && n <= 1

/**
 * #### Selection Rules Problems
 * Everything wrong with `rules`, in band order; empty when they can be used.
 *
 * - **`no-bands`:** there are no slots to fill.
 * - **`band-count`:** a band's `count` is not a whole number of at least one.
 * - **`band-min`:** a band's `min` is not a finite number.
 * - **`band-min-falls`:** a band's `min` is below the band before it. The fill
 *   stops at the first miss, which is only right while thresholds never fall.
 * - **`band-share`:** a band's `share` is not above 0 and at most 1.
 * - **`band-share-rises`:** a band's `share` is above the band before it, which
 *   would calibrate its `min` below that band's.
 * - **`minimum`:** the minimum is not a whole number of zero or more.
 * - **`minimum-exceeds-slots`:** the minimum asks for more tags than the bands
 *   have slots.
 * - **`shortlist-size`:** the shortlist size is not a whole number of at least
 *   one.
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
    if (!isShare(band.share)) problems.push({code: 'band-share', band: i + 1})
    else if (i > 0 && isShare(rules.bands[i - 1].share) && band.share > rules.bands[i - 1].share) {
      problems.push({code: 'band-share-rises', band: i + 1})
    }
  })
  if (!isWholeNumber(rules.minimum) || rules.minimum < 0) problems.push({code: 'minimum'})
  else {
    const slots = rules.bands.reduce((sum, band) => sum + band.count, 0)
    if (rules.minimum > slots) problems.push({code: 'minimum-exceeds-slots'})
  }
  if (!isWholeNumber(rules.shortlistSize) || rules.shortlistSize < 1) {
    problems.push({code: 'shortlist-size'})
  }
  return problems
}

/**
 * #### Is Candidate Concept
 * Whether a concept may be a candidate at all, under `rules.topConcepts`.
 * Applied when choosing which concepts a run scores, so a concept that can't
 * be a candidate costs no search.
 *
 * @param concept.top - it is one of the scheme's top concepts
 * @param concept.hasNarrower - the scheme holds a narrower concept of it
 */
export function isCandidateConcept(
  concept: {top: boolean; hasNarrower: boolean},
  rules: Readonly<SelectionRules>,
): boolean {
  if (!concept.top) return true
  if (rules.topConcepts === 'always') return true
  if (rules.topConcepts === 'never') return false
  return !concept.hasNarrower
}

/** A place-holder in the fill: an existing tag being re-evaluated, or a candidate. */
type Entry = {concept: string; score: number; existing: boolean}

/**
 * #### Plan Field
 * What a run would do to one field: its tags afterward, and the existing tags
 * it removes, each with a reason.
 *
 * How the fill treats each kind of concept:
 *
 * 1. **Protected tags keep their places, first:** sticky tags, existing tags
 *    the run has no score for, and with `existingTags: 'keep'` every existing
 *    tag. No other tag may sit beside one, so an existing tag beside a
 *    protected one is removed, and a candidate beside one is left out.
 * 2. **Every other existing tag competes with the candidates, by score,** but
 *    is exempt from the band thresholds. It holds a place wherever it ranks;
 *    a candidate must clear the threshold of the next slot, counting the
 *    places taken ahead of it.
 * 3. **The narrower concept wins** among everything that holds a place,
 *    existing or new, and the fill runs again without the broader one.
 * 4. **The limit:** a candidate takes a place only while the field has room
 *    ahead of it. Existing tags ranked below the candidates that took the room
 *    are removed, weakest first, but never more of them than candidates were
 *    added, so a field already over its limit is reported, not trimmed.
 * 5. **The minimum** tops up a field left short, with `every-field` matches
 *    alone.
 *
 * Ties keep the order given, existing tags ahead of candidates.
 *
 * @param candidates - every candidate concept's anchored score for the
 *   document. A concept the field already holds is treated as an existing
 *   tag, whatever its score.
 * @param context - what the rules need beyond the scores
 * @param field - the field as it stands, with its marks and limit
 * @param rules - defaults to {@link DEFAULT_SELECTION_RULES}
 * @param options - defaults to {@link DEFAULT_SELECTION_OPTIONS}
 * @throws Error when the rules have problems ({@link selectionRulesProblems})
 * @throws RangeError when the limit is not a whole number of at least one
 */
export function planField(
  candidates: readonly Candidate[],
  context: SelectionContext,
  field: FieldState,
  rules: Readonly<SelectionRules> = DEFAULT_SELECTION_RULES,
  options: Readonly<SelectionOptions> = DEFAULT_SELECTION_OPTIONS,
): FieldPlan {
  const problems = selectionRulesProblems(rules)
  if (problems.length > 0) {
    throw new Error(
      `[autoTag] the selection rules have problems: ${problems.map((p) => JSON.stringify(p)).join(', ')}`,
    )
  }
  if (field.limit !== null && (!isWholeNumber(field.limit) || field.limit < 1)) {
    throw new RangeError(
      `[autoTag] a field limit of ${field.limit} is not a whole number of at least one`,
    )
  }

  // One threshold per slot, in band order: [0.45, 0.45, 0.45, 0.54, 0.54, 0.54]
  // by default.
  const slots = rules.bands.flatMap((band, i) =>
    Array.from({length: band.count}, () => ({min: band.min, band: i + 1})),
  )
  const limit = field.limit ?? slots.length
  const strongMin = Math.max(...rules.bands.map((band) => band.min))
  const strongOnly = options.matches === 'strong'
  const topUp = options.matches === 'every-field'

  const isBroaderOf = (broader: string, narrower: string) =>
    context.broaderOf.get(narrower)?.includes(broader) ?? false
  const beside = (a: string, b: string) =>
    rules.specificity === 'narrower-wins' && (isBroaderOf(a, b) || isBroaderOf(b, a))

  const scores = new Map(candidates.map((c) => [c.concept, c.score]))
  const present = [...new Set(field.existing)]
  const held = new Set(present)
  const isProtected = (concept: string) =>
    options.existingTags === 'keep' || !scores.has(concept) || (field.sticky?.has(concept) ?? false)
  const protectedTags = present.filter(isProtected)

  const removed: RemovedTag[] = []
  const removeExisting = (concept: string, reason: RemovedTag['reason'], by: string | null) =>
    removed.push({concept, score: scores.get(concept) ?? null, reason, by})

  // Nothing sits beside a protected tag: an existing tag beside one goes, and
  // a candidate beside one is never in the running.
  const besideProtected = (concept: string) => protectedTags.find((p) => beside(p, concept))
  const open: Entry[] = []
  for (const concept of present) {
    if (isProtected(concept)) continue
    const neighbor = besideProtected(concept)
    if (neighbor) removeExisting(concept, 'specificity', neighbor)
    else open.push({concept, score: scores.get(concept) as number, existing: true})
  }
  const newcomers: Entry[] = candidates
    .filter((c) => !held.has(c.concept) && !field.excluded?.has(c.concept))
    .filter((c) => !besideProtected(c.concept))
    .map((c) => ({...c, existing: false}))

  // A stable sort, so ties keep the order given, existing tags first.
  const ranked = [...open, ...newcomers].sort((a, b) => b.score - a.score)

  // Fill by score. If a concept and one of its broader concepts both hold a
  // place, drop the broader one and fill again. Each pass drops at least one
  // more concept, so this ends.
  const dropped = new Map<string, string>()
  let placed: (Entry & {slot: FieldTag['slot']})[]
  for (;;) {
    placed = []
    let taken = protectedTags.length
    let closed = false
    for (const entry of ranked) {
      if (dropped.has(entry.concept)) continue
      if (entry.existing) {
        // Exempt from the thresholds: an existing tag holds its place.
        placed.push({...entry, slot: {kind: 'existing'}})
        taken += 1
        continue
      }
      // Scores fall and thresholds and places taken never do, so the first
      // candidate to miss closes the fill to candidates.
      if (closed) continue
      const slot = slots[taken]
      if (
        !slot ||
        taken >= limit ||
        entry.score < slot.min ||
        (strongOnly && entry.score < strongMin)
      ) {
        closed = true
        continue
      }
      placed.push({...entry, slot: {kind: 'band', band: slot.band}})
      taken += 1
    }
    if (rules.specificity === 'off') break
    const broader = placed.filter((t) => placed.some((u) => isBroaderOf(t.concept, u.concept)))
    if (broader.length === 0) break
    for (const t of broader) {
      const narrower = placed.find((u) => isBroaderOf(t.concept, u.concept)) as Entry
      dropped.set(t.concept, narrower.concept)
    }
  }
  for (const entry of open) {
    const by = dropped.get(entry.concept)
    if (by) removeExisting(entry.concept, 'specificity', by)
  }

  // The limit: the candidates that took the room displace the existing tags
  // ranked below them, weakest first, never more than were added.
  const added = placed.filter((e) => !e.existing)
  const keptOpen = placed.filter((e) => e.existing)
  const overflow = protectedTags.length + placed.length - limit
  const bumps = Math.min(Math.max(overflow, 0), added.length, keptOpen.length)
  for (const entry of keptOpen.splice(keptOpen.length - bumps, bumps)) {
    removeExisting(entry.concept, 'field-full', null)
  }

  // The minimum: top up from the best of what is left, never beside a tag.
  const tagged = [
    ...protectedTags,
    ...keptOpen.map((e) => e.concept),
    ...added.map((e) => e.concept),
  ]
  const minimumTags: Entry[] = []
  if (topUp) {
    for (const entry of newcomers.slice().sort((a, b) => b.score - a.score)) {
      if (tagged.length >= rules.minimum || tagged.length >= limit) break
      if (tagged.some((t) => t === entry.concept || beside(t, entry.concept))) continue
      tagged.push(entry.concept)
      minimumTags.push(entry)
    }
  }

  const keptConcepts = new Set([...protectedTags, ...keptOpen.map((e) => e.concept)])
  const tags: FieldTag[] = [
    ...present
      .filter((concept) => keptConcepts.has(concept))
      .map((concept): FieldTag => ({
        concept,
        score: scores.get(concept) ?? null,
        slot: field.sticky?.has(concept) ? {kind: 'sticky'} : {kind: 'existing'},
        status: 'kept',
      })),
    ...added.map((e): FieldTag => ({
      concept: e.concept,
      score: e.score,
      slot: e.slot,
      status: 'added',
    })),
    ...minimumTags.map((e): FieldTag => ({
      concept: e.concept,
      score: e.score,
      slot: {kind: 'minimum'},
      status: 'added',
    })),
  ]

  return {tags, removed, overLimit: tags.length > limit}
}

/** An empty field with no limit of its own: what a fresh selection picks for. */
const FRESH_FIELD: FieldState = Object.freeze({existing: Object.freeze([]), limit: null})

/**
 * #### Select Tags
 * A fresh selection: one document's tags, in slot order, for a field that
 * holds nothing and carries no marks. The scheme pass's starting point, and
 * what the golden test reproduces v5 with.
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
  return planField(candidates, context, FRESH_FIELD, rules).tags.map((tag) => {
    // A field that held nothing only gains tags, each from a scored candidate
    // in a band or the minimum.
    if (tag.score === null || tag.slot.kind === 'sticky' || tag.slot.kind === 'existing') {
      throw new Error(`[autoTag] a fresh selection kept ${tag.concept}, which it cannot hold`)
    }
    return {concept: tag.concept, score: tag.score, slot: tag.slot}
  })
}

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
 * - **Bands of slots, filled best score first** (#258, D41). Each band is
 *   room: so many slots for tags at or above its minimum. Each candidate takes
 *   the first band, in band order, that has room and whose minimum it clears,
 *   and the first candidate that fits none ends the fill. By default three
 *   slots take tags scoring at least 0.45, then three more take tags scoring
 *   at least 0.54: v5's order, which this fill reproduces. With the strong
 *   band first, strong matches fill the strong slots and good ones the rest,
 *   D41's strong and good counts.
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
 * - **Pinned**, on an applied tag: kept, first, and never bumped.
 * - **Blocked**, on a term the field doesn't hold: never a candidate, not even
 *   for the minimum. Applying a blocked term unblocks it (`./marks`), so a
 *   field never holds one; a stale block on a held term
 *   is ignored here.
 *
 * Every other existing tag faces every rule except the band thresholds. It
 * takes room like a candidate, and is never removed for scoring low: it goes
 * only when a better-scoring match takes its room or the field's last place,
 * or when its narrower concept earns a place. An existing tag the run has no
 * score for is kept, since there is nothing to compare it with, unless its
 * narrower concept earns a place (D119). Auto Tag never removes more tags than
 * it adds, but for a broader concept beside its narrower one.
 *
 * **Left out for good:** two of the research tagger's options, the rule of N,
 * which it never built, and combining several queries per concept, which it
 * stopped using after its second round.
 *
 * Pure.
 */

import {RETAINED_PER_DOCUMENT} from './records'

/**
 * One band of slots: up to `count` tags, each scoring at least `min` on the
 * anchored scale. The panel's settings make two, strong then good, from the
 * thresholds and the max (`settingsRules` in `./settings`, #260); v5 had its
 * own (#268).
 */
export type Band = {count: number; min: number}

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

/**
 * What the plugin's `autoTag.rules` option sets, and a scheme can override
 * (D4): the choices that still change selection once the panel's settings
 * and the floors took over the bands, minimum and max (#268, D46, D50).
 */
export type AutoTagRules = {
  /**
   * Whether a field can hold a concept beside its own broader concept:
   * `'narrower-wins'` keeps only the narrower one, `'off'` allows both
   * (default: `'narrower-wins'`).
   */
  specificity: Specificity
  /**
   * Which top concepts can be tags: `'leaves'` only those with no narrower
   * concepts, `'never'` none, `'always'` all of them (default: `'leaves'`).
   */
  topConcepts: TopConcepts
  /**
   * How many concepts a document's chunks shortlist for forward scoring, when
   * it is scored on its own (`./shortlist`), as a new or edited one is
   * (default: 15). Not a selection rule, but set with them, per scheme.
   */
  shortlistSize: number
}

/**
 * The rules that pick a field's tags: the option's, with the bands, minimum
 * and max selection takes. The panel's settings give these
 * (`settingsRules`); the golden test gives v5's.
 */
export type SelectionRules = AutoTagRules & {
  /** The slots, band by band, in the order they're offered: room, not positions (#258). */
  bands: readonly Band[]
  /** How many tags a field gets at least, whether or not they clear a band. */
  minimum: number
  /**
   * The most tags a field takes in all, existing ones included, below its own
   * limit (#260, D46). With the strong band first and each band given the
   * max's slots, strong matches fill first, then good ones, up to it. Absent,
   * a field with no limit of its own takes the bands' slots, or the minimum if
   * it asks for more.
   */
  max?: number
}

/**
 * The research's values (Andy, 2026-10-26, from the score spike's threshold
 * table): three slots at 0.45, about the top 15% of concept–document pairs
 * then, and three more at 0.54, about the top 5%. v5 was selected with them,
 * and the dev corpus's first pass with the same bands at its own calibration.
 * They're `selectTags`' default and the golden test's, not the plugin's: the
 * plugin's option is {@link AutoTagRules}, and the panel's settings make its
 * bands (#268). The shortlist's 15 is the research's too: it reproduced v5's
 * tags on 68 of 73 documents. `topConcepts` is the plugin's (D11, 2026-12-05):
 * the research's `never` leaves a flat scheme nothing to tag with.
 */
export const DEFAULT_SELECTION_RULES: Readonly<SelectionRules> = Object.freeze({
  bands: Object.freeze([
    Object.freeze({count: 3, min: 0.45}),
    Object.freeze({count: 3, min: 0.54}),
  ]),
  minimum: 1,
  specificity: 'narrower-wins',
  topConcepts: 'leaves',
  shortlistSize: 15,
})

/**
 * What happens to a field's existing tags.
 *
 * - `reevaluate`: existing tags that aren't pinned can be bumped by stronger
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
  /** Concepts pinned in this field. A pin on a concept the field doesn't hold is ignored. */
  pinned?: ReadonlySet<string>
  /**
   * Concepts blocked in this field: never proposed. Applying one unblocks it
   * (`./marks`), so a held concept can't be blocked; a stale block on one is
   * ignored.
   */
  blocked?: ReadonlySet<string>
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
  /** A slot it earned, or `pinned` or `existing` for a tag the field already held. */
  slot: Slot | {kind: 'pinned'} | {kind: 'existing'}
  status: 'kept' | 'added'
}

/** An existing tag the plan takes off the field, and why. */
export type RemovedTag = {
  concept: string
  score: number | null
  /**
   * - `replaced`: a better-scoring match took its room, the targets being met
   *   (#258).
   * - `field-full`: stronger matches needed the field's last places.
   * - `specificity`: it sits beside the concept `by` (its narrower concept, or
   *   a pinned tag).
   */
  reason: 'replaced' | 'field-full' | 'specificity'
  by: string | null
}

/** What a run would do to one field. */
export type FieldPlan = {
  /** The field's tags after the run: kept tags in field order, then added tags best first. */
  tags: FieldTag[]
  removed: RemovedTag[]
  /**
   * True when the field holds more tags after the run than its own limit
   * allows: its `Rule.max`, or 1 for a single reference. Only a field that was
   * already over before the run can be, since a run adds only into room. A
   * field with no limit isn't: tags kept past the targets are allowed (#258).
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
  | {code: 'minimum'}
  | {code: 'max'}
  | {code: 'minimum-exceeds-max'}
  | {code: 'beyond-stored'}
  | {code: 'shortlist-size'}

const isWholeNumber = (n: number) => Number.isInteger(n)

/**
 * #### Selection Rules Problems
 * Everything wrong with `rules`, in band order; empty when they can be used.
 *
 * - **`no-bands`:** there are no bands.
 * - **`band-count`:** a band's `count` is not a whole number of zero or more.
 * - **`band-min`:** a band's `min` is not a finite number.
 * - **`minimum`:** the minimum is not a whole number of zero or more.
 * - **`max`:** the max is not a whole number of at least one.
 * - **`minimum-exceeds-max`:** the minimum asks for more tags than the max
 *   allows.
 * - **`beyond-stored`:** the max, or with none the bands' slots, or the
 *   minimum, ask for more tags than records keep scores for per document
 *   ({@link RETAINED_PER_DOCUMENT}), so a rebuild from stored scores couldn't
 *   fill them exactly. Under a max, the bands' slots may sum past it (#260).
 *   It holds for a branch-filtered field too: records keep as many of each
 *   document's best within each branch its fields use (#275).
 * - **`shortlist-size`:** the shortlist size is not a whole number of at least
 *   one.
 *
 * Bands may come in any order, their minimums falling or rising,
 * and with no max the minimum may exceed their slots (#258, D41).
 */
export function selectionRulesProblems(rules: Readonly<SelectionRules>): SelectionRulesProblem[] {
  const problems: SelectionRulesProblem[] = []
  if (rules.bands.length === 0) problems.push({code: 'no-bands'})
  rules.bands.forEach((band, i) => {
    if (!isWholeNumber(band.count) || band.count < 0)
      problems.push({code: 'band-count', band: i + 1})
    if (!Number.isFinite(band.min)) problems.push({code: 'band-min', band: i + 1})
  })
  if (!isWholeNumber(rules.minimum) || rules.minimum < 0) problems.push({code: 'minimum'})
  const {max} = rules
  if (max !== undefined) {
    if (!isWholeNumber(max) || max < 1) problems.push({code: 'max'})
    else if (rules.minimum > max) problems.push({code: 'minimum-exceeds-max'})
  }
  const slots = rules.bands.reduce((sum, band) => sum + band.count, 0)
  if ((max ?? slots) > RETAINED_PER_DOCUMENT || rules.minimum > RETAINED_PER_DOCUMENT) {
    problems.push({code: 'beyond-stored'})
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
  rules: Pick<AutoTagRules, 'topConcepts'>,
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
 * 1. **Protected tags keep their places, first:** pinned tags, existing tags
 *    the run has no score for, and with `existingTags: 'keep'` every existing
 *    tag. No other tag may sit beside one, so an existing tag beside a
 *    protected one is removed, and a candidate beside one is left out.
 *    Each takes room too, as an existing tag does.
 * 2. **Every other existing tag competes with the candidates, by score,** for
 *    the bands' room, exempt from their minimums (#258): it takes the first
 *    band with room whose minimum it clears, else the band with room whose
 *    minimum is lowest. A candidate takes the first band with room whose
 *    minimum it clears, and the first that fits none ends the fill.
 * 3. **The narrower concept wins** among everything that holds a place,
 *    existing or new, and the fill runs again without the broader one. **So it
 *    does over a broader tag the run has no score for** (D119), which would
 *    otherwise keep out every narrower concept of one that only groups others,
 *    since those are never scored. One that's pinned, or kept by `keep`, stays.
 *    A narrower tag that then loses its own place doesn't take the broader one
 *    with it: the fill starts again, and that one no longer counts against it.
 * 4. **Replacing:** an existing tag that found no room is removed only when
 *    candidates ranked above it took the room, weakest first, never more than
 *    were added (D10). The rest stay, past the targets.
 * 5. **The limit:** a candidate takes a place only while the field has room
 *    ahead of it. Existing tags ranked below the candidates that took the room
 *    are removed, weakest first, but never more of them than candidates were
 *    added, so a field already over its limit is reported, not trimmed. A
 *    field takes the smaller of its own limit and the rules' max (#260); with
 *    no max, a field with no limit takes the bands' slots, or the minimum if
 *    larger.
 * 6. **The minimum** tops up a field left short, with `every-field` matches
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
  // Existing tags that took a broader one's place and then lost their own. Each pass adds at least
  // one more of the field's tags, so this ends.
  const outranked = new Set<string>()
  for (;;) {
    const {plan, lost} = fillField(candidates, context, field, rules, options, outranked)
    if (lost.length === 0) return plan
    for (const concept of lost) outranked.add(concept)
  }
}

/**
 * One filling of a field ({@link planField}), and the tags that took a broader
 * concept's place without keeping their own.
 *
 * @param outranked - those already found to, which take no broader one's place
 */
function fillField(
  candidates: readonly Candidate[],
  context: SelectionContext,
  field: FieldState,
  rules: Readonly<SelectionRules>,
  options: Readonly<SelectionOptions>,
  outranked: ReadonlySet<string>,
): {plan: FieldPlan; lost: string[]} {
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

  // A field takes the smaller of its own limit and the max (#260). With no max, a field with no
  // limit takes the bands' slots, or the minimum if it asks for more (#258).
  const slotCount = rules.bands.reduce((sum, band) => sum + band.count, 0)
  const limit =
    rules.max === undefined
      ? (field.limit ?? Math.max(slotCount, rules.minimum))
      : fieldCap(field.limit, rules.max)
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
    options.existingTags === 'keep' || !scores.has(concept) || (field.pinned?.has(concept) ?? false)
  const protectedTags = present.filter(isProtected)
  // Kept only for want of a score, so a narrower concept that earns a place takes theirs (D119).
  const unscored = new Set(
    protectedTags.filter((c) => options.existingTags !== 'keep' && !field.pinned?.has(c)),
  )

  const removed: RemovedTag[] = []
  const removeExisting = (concept: string, reason: RemovedTag['reason'], by: string | null) =>
    removed.push({concept, score: scores.get(concept) ?? null, reason, by})

  // Nothing sits beside a protected tag: an existing tag beside one goes, and
  // a candidate beside one is never in the running.
  const besideProtected = (concept: string) =>
    protectedTags.find((p) => beside(p, concept) && !(unscored.has(p) && isBroaderOf(p, concept)))
  const open: Entry[] = []
  for (const concept of present) {
    if (isProtected(concept)) continue
    const neighbor = besideProtected(concept)
    if (neighbor) removeExisting(concept, 'specificity', neighbor)
    else open.push({concept, score: scores.get(concept) as number, existing: true})
  }
  const newcomers: Entry[] = candidates
    .filter((c) => !held.has(c.concept) && !field.blocked?.has(c.concept))
    .filter((c) => !besideProtected(c.concept))
    .map((c) => ({...c, existing: false}))

  // A stable sort, so ties keep the order given, existing tags first.
  const ranked = [...open, ...newcomers].sort((a, b) => b.score - a.score)

  // Fill by score, taking room in the bands (#258). If a concept and one of its broader concepts
  // both hold a place, drop the broader one and fill again. Each pass drops at least one more
  // concept, so this ends.
  const dropped = new Map<string, string>()
  let placed: (Entry & {slot: FieldTag['slot']})[]
  let over: Entry[]
  let standing: string[]
  for (;;) {
    placed = []
    over = []
    standing = protectedTags.filter((concept) => !dropped.has(concept))
    const room = rules.bands.map((band) => band.count)
    // A candidate takes the first band with room whose minimum it clears. An existing tag, exempt
    // from the minimums, takes one too, or else the band with room whose minimum is lowest.
    const take = (score: number | null, exempt: boolean): number | null => {
      let band =
        score === null ? -1 : rules.bands.findIndex((b, i) => room[i] > 0 && score >= b.min)
      if (band < 0 && exempt) {
        room.forEach((left, i) => {
          if (left > 0 && (band < 0 || rules.bands[i].min < rules.bands[band].min)) band = i
        })
      }
      if (band < 0) return null
      room[band] -= 1
      return band
    }
    for (const concept of standing) take(scores.get(concept) ?? null, true)
    let closed = false
    for (const entry of ranked) {
      if (dropped.has(entry.concept)) continue
      if (entry.existing) {
        if (take(entry.score, true) === null) over.push(entry)
        else placed.push({...entry, slot: {kind: 'existing'}})
        continue
      }
      // Scores fall, so the first candidate that fits no band closes the fill to candidates.
      if (closed) continue
      const full = standing.length + placed.length >= limit
      const band = full || (strongOnly && entry.score < strongMin) ? null : take(entry.score, false)
      if (band === null) {
        closed = true
        continue
      }
      placed.push({...entry, slot: {kind: 'band', band: band + 1}})
    }
    if (rules.specificity === 'off') break
    const holding = [...placed, ...over].map((entry) => entry.concept)
    let found = false
    for (const concept of [...holding, ...standing.filter((c) => unscored.has(c))]) {
      const narrower = holding.find((u) => isBroaderOf(concept, u) && !outranked.has(u))
      if (narrower === undefined) continue
      dropped.set(concept, narrower)
      found = true
    }
    if (!found) break
  }
  // What stands in a dropped concept's place: its narrower one, or that one's own.
  const inPlaceOf = (concept: string): string => {
    const by = dropped.get(concept)
    return by === undefined ? concept : inPlaceOf(by)
  }
  for (const concept of [...open.map((entry) => entry.concept), ...unscored]) {
    if (dropped.has(concept)) removeExisting(concept, 'specificity', inPlaceOf(concept))
  }

  // Replacing (D10, #258): an existing tag that found no room goes only when better-scoring matches
  // took it, weakest first, never more than were added. The rest stay, past the targets.
  const added = placed.filter((e) => !e.existing)
  const replaced = Math.min(over.length, added.length)
  for (const entry of over.splice(over.length - replaced, replaced)) {
    removeExisting(entry.concept, 'replaced', null)
  }

  // The limit: the candidates that took the room displace the existing tags
  // ranked below them, weakest first, never more than were added.
  const keptOpen = [...placed.filter((e) => e.existing), ...over]
  const overflow = standing.length + keptOpen.length + added.length - limit
  const bumps = Math.min(Math.max(overflow, 0), added.length - replaced, keptOpen.length)
  for (const entry of keptOpen.splice(keptOpen.length - bumps, bumps)) {
    removeExisting(entry.concept, 'field-full', null)
  }

  // One that couldn't take its broader concept's place can't sit beside it either.
  for (const entry of [...keptOpen]) {
    if (!outranked.has(entry.concept)) continue
    const broader = [...standing, ...[...keptOpen, ...added].map((e) => e.concept)].find((c) =>
      isBroaderOf(c, entry.concept),
    )
    if (broader === undefined || rules.specificity === 'off') continue
    keptOpen.splice(keptOpen.indexOf(entry), 1)
    removeExisting(entry.concept, 'specificity', broader)
  }

  // The minimum: top up from the best of what is left, never beside a tag.
  const tagged = [...standing, ...keptOpen.map((e) => e.concept), ...added.map((e) => e.concept)]
  const minimumTags: Entry[] = []
  if (topUp) {
    for (const entry of newcomers.slice().sort((a, b) => b.score - a.score)) {
      if (tagged.length >= rules.minimum || tagged.length >= limit) break
      if (tagged.some((t) => t === entry.concept || beside(t, entry.concept))) continue
      tagged.push(entry.concept)
      minimumTags.push(entry)
    }
  }

  const keptConcepts = new Set([...standing, ...keptOpen.map((e) => e.concept)])
  const tags: FieldTag[] = [
    ...present
      .filter((concept) => keptConcepts.has(concept))
      .map((concept): FieldTag => ({
        concept,
        score: scores.get(concept) ?? null,
        slot: field.pinned?.has(concept) ? {kind: 'pinned'} : {kind: 'existing'},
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

  const holds = new Set(tags.map((tag) => tag.concept))
  const lost = [...dropped.keys()].map(inPlaceOf).filter((concept) => !holds.has(concept))
  return {
    plan: {tags, removed, overLimit: field.limit !== null && tags.length > field.limit},
    lost: [...new Set(lost)],
  }
}

/**
 * #### Field Cap
 * The most tags a field takes under a max (#260, D46): the smaller of its own
 * limit and the max, or the max for a field with no limit. The panel's bars
 * and rows scale to it, and say it as the field's "max N tags".
 *
 * @param limit - the field's own limit, from its `Rule.max`, or 1 for a
 *   single reference; `null` when it has none
 */
export function fieldCap(limit: number | null, max: number): number {
  return Math.min(limit ?? max, max)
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
    if (tag.score === null || tag.slot.kind === 'pinned' || tag.slot.kind === 'existing') {
      throw new Error(`[autoTag] a fresh selection kept ${tag.concept}, which it cannot hold`)
    }
    return {concept: tag.concept, score: tag.score, slot: tag.slot}
  })
}

/**
 * #### Marks
 * The two explicit marks an author sets on a document's field, and the rule
 * that keeps them true to the field (D13 in `session-1-decisions.md`, Andy,
 * 2026-12-06).
 *
 * - **Sticky**, on a term the field holds: Auto Tag never bumps it.
 * - **Excluded**, on a term the field doesn't hold: Auto Tag never proposes it.
 *
 * Each describes the field as it stands, so changing the field can make one
 * stale, and the write that changes the field clears it:
 *
 * - **Removing a sticky term clears its sticky mark.** Re-adding the term later
 *   starts it unmarked.
 * - **Applying an excluded term clears its exclusion,** so a field never holds
 *   an excluded term. The term is not made sticky; an author marks it so if
 *   they want to.
 *
 * Nothing else is inferred from a term added or removed by hand.
 *
 * In the UI sticky is **Pinned** and excluded is **Blocked** (D40); a field's
 * tree sets them (#306).
 *
 * Pure.
 */

import {isRoleRefusal, sentenceOf} from './errorText'
import {CONCEPT_RECORD_TYPE, type MarkKind} from './records'

/** One field's marks, by published concept id. */
export type FieldMarks = {
  sticky: ReadonlySet<string>
  excluded: ReadonlySet<string>
}

/**
 * #### Stale Marks
 * The marks that no longer agree with a field's terms, for the write that
 * changed them to clear: sticky marks on terms the field doesn't hold, and
 * exclusions on terms it does. Each list keeps the order its marks were given.
 *
 * @param terms - the field's terms after the change, by published id
 */
export function staleMarks(
  terms: readonly string[],
  marks: FieldMarks,
): {sticky: string[]; excluded: string[]} {
  const held = new Set(terms)
  return {
    sticky: [...marks.sticky].filter((concept) => !held.has(concept)),
    excluded: [...marks.excluded].filter((concept) => held.has(concept)),
  }
}

/**
 * #### Settled Terms
 * What an author has decided for a field, so AutoTag needn't weigh it (#306):
 * what's pinned and held, and what's blocked and isn't. A mark the field has
 * outgrown settles nothing.
 *
 * @param terms - the field's terms, by published id
 */
export function settledTerms(terms: Iterable<string>, marks: FieldMarks): Set<string> {
  const held = new Set(terms)
  return new Set([
    ...[...marks.sticky].filter((concept) => held.has(concept)),
    ...[...marks.excluded].filter((concept) => !held.has(concept)),
  ])
}

/** #### With Field Mark: the marks with one concept's set, or cleared by `null`. It holds one. */
export function withFieldMark(
  marks: FieldMarks,
  concept: string,
  kind: MarkKind | null,
): FieldMarks {
  const sticky = new Set(marks.sticky)
  const excluded = new Set(marks.excluded)
  sticky.delete(concept)
  excluded.delete(concept)
  if (kind === 'sticky') sticky.add(concept)
  if (kind === 'excluded') excluded.add(concept)
  return {sticky, excluded}
}

/** What one row's button sets, and whether it's set. */
export type RowMark = {kind: MarkKind; marked: boolean}

/**
 * #### Row Mark
 * The one mark a concept's row in a field's tree can set (#306, Andy): Pin on
 * a tag that's applied, or Block on a match that isn't. `null` for any other
 * concept. What's blocked keeps its button, to undo it.
 */
export function rowMark({
  concept,
  applied,
  matched,
  marks,
}: {
  concept: string
  applied: boolean
  /** It has a chip. */
  matched: boolean
  marks: FieldMarks
}): RowMark | null {
  if (applied) return {kind: 'sticky', marked: marks.sticky.has(concept)}
  const marked = marks.excluded.has(concept)
  return marked || matched ? {kind: 'excluded', marked} : null
}

/** What a row's button does, by whether it sets the mark or clears it. */
export const MARK_VERBS: Readonly<Record<MarkKind, {set: string; clear: string}>> = {
  sticky: {set: 'Pin', clear: 'Unpin'},
  excluded: {set: 'Block', clear: 'Unblock'},
}

const PINNED = 'This concept is pinned. AutoTag won’t remove or replace this tag.'
const BLOCKED = 'This concept is blocked. AutoTag won’t recommend this concept for this field.'

/**
 * The button's tooltip, which says all there is to say of a mark (Andy): what
 * it would do; once `marked`, what it means and what clearing it does; and
 * where it can't be cleared, only what it means.
 */
export const MARK_TIPS: Readonly<
  Record<MarkKind, {available: string; marked: string; fixed: string}>
> = {
  sticky: {
    available: 'Pin this concept to keep AutoTag from removing or replacing this tag.',
    marked: `${PINNED} Unpin to let AutoTag replace this tag with a better match if one is found.`,
    fixed: PINNED,
  },
  excluded: {
    available: 'Block this concept to keep AutoTag from recommending this concept for this field.',
    marked: `${BLOCKED} Unblock to let AutoTag recommend this concept for this field if a match is found.`,
    fixed: BLOCKED,
  },
}

/** #### Mark Failed: what to say when a mark couldn't be saved, and was put back as it was. */
export function markFailed(
  label: string,
  kind: MarkKind,
  setting: boolean,
  error: unknown,
): {title: string; text: string} {
  const verb = MARK_VERBS[kind][setting ? 'set' : 'clear']
  return {
    title: `Couldn’t ${verb.toLowerCase()} “${label}”`,
    text: isRoleRefusal(error)
      ? `Your role can’t save pinned or blocked concepts. Ask an administrator to give it Publish access to ${CONCEPT_RECORD_TYPE} documents.`
      : sentenceOf(error),
  }
}

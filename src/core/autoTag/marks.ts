/**
 * #### Marks
 * The two explicit marks an author sets on a document's field, and the rule
 * that keeps them true to the field (D13 in `session-1-decisions.md`, Andy,
 * 2026-12-06).
 *
 * - **Pinned**, on a term the field holds: Auto Tag never bumps it.
 * - **Blocked**, on a term the field doesn't hold: Auto Tag never proposes it.
 *
 * Each describes the field as it stands, so changing the field can make one
 * stale, and the write that changes the field clears it:
 *
 * - **Removing a pinned term unpins it.** Re-adding the term later starts it
 *   unmarked.
 * - **Applying a blocked term unblocks it,** so a field never holds a blocked
 *   term. That doesn't pin it: an author does, if they want to.
 *
 * Nothing else is inferred from a term added or removed by hand.
 *
 * A field's tree sets them (#306). The decisions before D40 call them sticky
 * and excluded.
 *
 * Pure.
 */

import {isRoleRefusal, sentenceOf} from './errorText'
import {CONCEPT_RECORD_TYPE, type MarkKind} from './records'

/** One field's marks, by published concept id. */
export type FieldMarks = {
  pinned: ReadonlySet<string>
  blocked: ReadonlySet<string>
}

/**
 * #### Stale Marks
 * The marks that no longer agree with a field's terms, for the write that
 * changed them to clear: pins on terms the field doesn't hold, and blocks on
 * terms it does. Each list keeps the order its marks were given.
 *
 * @param terms - the field's terms after the change, by published id
 */
export function staleMarks(
  terms: readonly string[],
  marks: FieldMarks,
): {pinned: string[]; blocked: string[]} {
  const held = new Set(terms)
  return {
    pinned: [...marks.pinned].filter((concept) => !held.has(concept)),
    blocked: [...marks.blocked].filter((concept) => held.has(concept)),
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
    ...[...marks.pinned].filter((concept) => held.has(concept)),
    ...[...marks.blocked].filter((concept) => !held.has(concept)),
  ])
}

/** #### With Field Mark: the marks with one concept's set, or cleared by `null`. It holds one. */
export function withFieldMark(
  marks: FieldMarks,
  concept: string,
  kind: MarkKind | null,
): FieldMarks {
  const pinned = new Set(marks.pinned)
  const blocked = new Set(marks.blocked)
  pinned.delete(concept)
  blocked.delete(concept)
  if (kind === 'pinned') pinned.add(concept)
  if (kind === 'blocked') blocked.add(concept)
  return {pinned, blocked}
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
  if (applied) return {kind: 'pinned', marked: marks.pinned.has(concept)}
  const marked = marks.blocked.has(concept)
  return marked || matched ? {kind: 'blocked', marked} : null
}

/** What a row's button does, by whether it sets the mark or clears it. */
export const MARK_VERBS: Readonly<Record<MarkKind, {set: string; clear: string}>> = {
  pinned: {set: 'Pin', clear: 'Unpin'},
  blocked: {set: 'Block', clear: 'Unblock'},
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
  pinned: {
    available: 'Pin this concept to keep AutoTag from removing or replacing this tag.',
    marked: `${PINNED} Unpin to let AutoTag replace this tag with a better match if one is found.`,
    fixed: PINNED,
  },
  blocked: {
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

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
 * Pure.
 */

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

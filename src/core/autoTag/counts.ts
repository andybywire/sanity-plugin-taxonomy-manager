/**
 * #### Counts
 * How many documents of each type the panel's fields list shows, in one
 * ordinary query, no search. Read once when the panel opens and after each run
 * (Andy, 2026-12-08), under the panel's perspective.
 *
 * Pure.
 */

/**
 * #### Document Counts Query
 * One count per type, each type's name passed as a parameter rather than
 * written into the query.
 */
export function documentCountsQuery(types: readonly string[]): {
  query: string
  params: Record<string, string>
} {
  const unique = [...new Set(types)]
  return {
    query: `{${unique.map((_, i) => `"t${i}": count(*[_type == $t${i}])`).join(', ')}}`,
    params: Object.fromEntries(unique.map((type, i) => [`t${i}`, type])),
  }
}

/** #### Document Counts From: the answer, by type; a count missing from it is none. */
export function documentCountsFrom(
  result: Record<string, number | null> | null,
  types: readonly string[],
): Map<string, number> {
  const unique = [...new Set(types)]
  return new Map(unique.map((type, i) => [type, result?.[`t${i}`] ?? 0]))
}

/**
 * #### Reach
 * Which concepts a document's fields could still take (#306): what's worth
 * searching for. A search serves every field, so a concept is left out only
 * when none could take it: it's outside their branches, or an author has pinned
 * or blocked it in each.
 *
 * Pure.
 */

/** A field, by the branch it's filtered to and what an author has settled in it (`settledTerms`). */
export type ReachField = {branchId?: string | null; settled?: ReadonlySet<string>}

/** What one field could take, or several alike. */
export type FieldReach = {
  /** It's filtered to a branch, rather than taking the whole scheme. */
  branch: boolean
  concepts: ReadonlySet<string>
}

/**
 * #### Field Reaches: what each field could take, fields that could take the same counted once.
 *
 * @param candidates - the concepts in play, in the scheme's order
 * @param membersOf - a branch's members
 */
export function fieldReaches(
  fields: readonly ReachField[],
  candidates: readonly string[],
  membersOf: (branchId: string) => ReadonlySet<string>,
): FieldReach[] {
  const reaches = new Map<string, FieldReach>()
  for (const {branchId, settled} of fields) {
    const members = branchId ? membersOf(branchId) : null
    const concepts = candidates.filter(
      (concept) => (!members || members.has(concept)) && !settled?.has(concept),
    )
    reaches.set(JSON.stringify([Boolean(branchId), concepts]), {
      branch: Boolean(branchId),
      concepts: new Set(concepts),
    })
  }
  return [...reaches.values()]
}

/** #### Reachable: every concept at least one field could take. */
export const reachable = (reaches: readonly FieldReach[]): Set<string> =>
  new Set(reaches.flatMap(({concepts}) => [...concepts]))

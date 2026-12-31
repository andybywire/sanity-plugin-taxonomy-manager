/**
 * #### Branch Members
 * The terms a branch-filtered field offers, as `branchFilter`'s own query
 * finds them (#256): the scheme's concepts, not its top concepts, whose
 * broader chain reaches the concept carrying the branch's `conceptId` within
 * five levels. The branch concept itself isn't one. AutoTag proposes nothing
 * for such a field that its input wouldn't offer.
 *
 * The chain is followed through the scheme's own broader concepts, which is
 * where a branch lives; `branchFilter` follows references wherever they lead.
 *
 * Pure.
 */

import type {RunConcept} from './run'

/** How far below its branch `branchFilter` looks: five levels of `broader[]->`. */
export const BRANCH_DEPTH = 5

export function branchMembers(concepts: readonly RunConcept[], branchId: string): Set<string> {
  const roots = new Set(concepts.filter((c) => c.conceptId === branchId).map((c) => c.id))
  const byId = new Map(concepts.map((c) => [c.id, c]))
  const reaches = (concept: RunConcept): boolean => {
    let level = new Set(concept.broader)
    for (let depth = 1; depth <= BRANCH_DEPTH && level.size > 0; depth++) {
      if ([...level].some((id) => roots.has(id))) return true
      level = new Set([...level].flatMap((id) => byId.get(id)?.broader ?? []))
    }
    return false
  }
  return new Set(concepts.filter((c) => !c.top && !roots.has(c.id) && reaches(c)).map((c) => c.id))
}

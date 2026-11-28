import type {ChildConceptTerm, DocumentConcepts} from '../../types'

/**
 * The concepts the tree shows at its root alongside the top concepts.
 *
 * `trunkBuilder` projects *every* member of the scheme into `concepts`, flagging
 * the ones with no broader term inside the scheme. Only those belong at the
 * root; the rest are already rendered under their broader terms.
 */
export function rootOrphans(data: DocumentConcepts | null): ChildConceptTerm[] {
  return (data?.concepts ?? []).filter((concept) => concept?.isOrphan)
}

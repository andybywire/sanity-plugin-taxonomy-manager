import type {ChildConceptTerm, DocumentConcepts, TopConceptTerm} from '../../types'

/**
 * #### Concept Labels
 * Every concept in a tree, by published id, with its preferred label — so an
 * input can name the term it is about to replace before the click, in the
 * tooltip, and after it, in the toast.
 *
 * A concept with more than one broader term appears at several points in the
 * tree and keeps one entry. A concept without a label is left out: it has no
 * name to give, and the caller falls back to generic wording.
 */
export function conceptLabels(tree: DocumentConcepts | null | undefined): Map<string, string> {
  const labels = new Map<string, string>()
  // `?? []`, not a default parameter: GROQ answers a missing list with `null`,
  // which a default does not catch.
  const visit = (
    concepts: ReadonlyArray<TopConceptTerm | ChildConceptTerm | null> | null | undefined,
  ) => {
    for (const concept of concepts ?? []) {
      if (!concept) continue
      if (concept.prefLabel) labels.set(concept.id, concept.prefLabel)
      visit(concept.childConcepts)
    }
  }
  visit(tree?.topConcepts)
  visit(tree?.concepts)
  return labels
}

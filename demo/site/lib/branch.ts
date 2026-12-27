import {ancestors, type Concept, type Vocabulary} from './vocabulary.ts'

export type Branch = {
  concept: Concept
  /** One the page is about. */
  focus: boolean
  children: Branch[]
  /** How many narrower topics it has that the tree leaves out. */
  more: number
}

/**
 * #### Branches
 * The part of the vocabulary around some topics, as trees from the top: every way down to each,
 * and the topics right beneath it. One with two broader topics is in the tree twice.
 */
export function branches(
  vocabulary: Vocabulary,
  focus: readonly Concept[],
  {beneath = true}: {beneath?: boolean} = {},
): Branch[] {
  const wanted = new Set(focus)
  const onTheWay = new Set(focus.flatMap((concept) => [concept, ...ancestors(concept)]))
  const grow = (concept: Concept, path: readonly Concept[]): Branch => {
    const here = [...path, concept]
    const children = concept.narrower.filter(
      (child) => !here.includes(child) && (onTheWay.has(child) || (beneath && wanted.has(concept))),
    )
    return {
      concept,
      focus: wanted.has(concept),
      children: children.map((child) => grow(child, here)),
      more: concept.narrower.length - children.length,
    }
  }
  const roots = [
    ...vocabulary.tops,
    ...vocabulary.concepts.filter(({isTop, broader}) => !isTop && broader.length === 0),
  ]
  return roots.filter((root) => onTheWay.has(root)).map((root) => grow(root, []))
}

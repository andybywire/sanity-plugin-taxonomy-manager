import type {ChildConceptTerm, DocumentConcepts, PendingConcept, TopConceptTerm} from '../../types'

/**
 * #### With Pending Concepts
 * File the concepts a scheme references but that don't exist yet into its
 * tree, as `[new concept]` rows (an empty `prefLabel`, `pending: true`).
 *
 * A concept opened from the Tree View isn't created until its first edit, and
 * the scheme references it from the start, the way Studio writes the parent of
 * a new reference. The trunk query returns those references separately, since
 * there's no document to fetch; this puts them where the editor expects to see
 * them, so a concept opened and abandoned can be found again, finished or
 * removed. Left hidden, its reference would break the scheme's next publish
 * ([#179](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/179)).
 *
 * Where each goes:
 * - **a top concept:** first among the top concepts;
 * - **a concept whose template names a broader term in this tree:** first among
 *   that term's children, wherever the term appears;
 * - **any other concept,** with no broader term, one outside this tree, or no
 *   template at all (an older plugin's reference): at the root, as an orphan.
 *
 * First, because the query orders by `prefLabel` and an empty one sorts first.
 * That's where a new concept appeared when the plugin created it with an empty
 * label, so the row lands where it always has.
 *
 * An id the tree already shows is skipped: the listener can report a concept a
 * moment before the scheme stops calling it missing.
 *
 * Same contract as the other tree transforms: the input is never mutated, and
 * the same reference comes back when there's nothing to add.
 *
 * Pure: reads its argument and returns a tree.
 */
export function withPendingConcepts(data: DocumentConcepts | null): DocumentConcepts | null {
  if (!data) return data
  const present = new Set<string>()
  eachNode(data, (node) => present.add(node.id))
  const pendingTop = (data.pendingTopConcepts ?? []).filter(({id}) => !present.has(id))
  const pending = (data.pendingConcepts ?? []).filter(({id}) => !present.has(id))
  if (pendingTop.length === 0 && pending.length === 0) return data

  const underParent = new Map<string, PendingConcept[]>()
  const atRoot: PendingConcept[] = []
  for (const concept of pending) {
    const broaderId = concept.template?.params?.broaderId
    if (typeof broaderId === 'string' && present.has(broaderId)) {
      underParent.set(broaderId, [...(underParent.get(broaderId) ?? []), concept])
    } else {
      atRoot.push(concept)
    }
  }

  const fileUnder = <T extends ChildConceptTerm | TopConceptTerm>(node: T, level: number): T => {
    const waiting = underParent.get(node.id)
    const children = node.childConcepts?.map((child) => fileUnder(child, level + 1))
    if (!waiting && children === undefined) return node
    return {
      ...node,
      childConcepts: [
        ...(waiting ?? []).map((concept) => pendingNode(concept, level + 1)),
        ...(children ?? []),
      ],
    }
  }

  return {
    ...data,
    topConcepts: [
      ...pendingTop.map((concept) => pendingNode(concept, 0)),
      ...data.topConcepts.map((node) => fileUnder(node, 0)),
    ],
    concepts: [
      ...atRoot.map((concept) => ({...pendingNode(concept, 0), isOrphan: true})),
      ...data.concepts.map((node) => fileUnder(node, node.level ?? 0)),
    ],
  }
}

function pendingNode({id, template}: PendingConcept, level: number): ChildConceptTerm {
  return {id, prefLabel: '', level, pending: true, template}
}

function eachNode(data: DocumentConcepts, visit: (node: ChildConceptTerm) => void): void {
  const walk = (nodes: ChildConceptTerm[] | undefined) => {
    for (const node of nodes ?? []) {
      visit(node)
      walk(node.childConcepts)
    }
  }
  walk(data.topConcepts)
  walk(data.concepts)
}

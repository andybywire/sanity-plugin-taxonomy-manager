import {getPublishedId, type DocumentId} from '@sanity/id-utils'

import type {ChildConceptTerm} from '../../types'

/**
 * #### Reveal Selected
 * Mark every ancestor of a term the field holds with `hasMatchingDescendant`,
 * the flag that opens a row on load in a tree that starts collapsed — so a
 * field's terms are on screen when its tree opens, however deep they sit.
 *
 * The term is revealed rather than opened, so only its ancestors are marked.
 * A flag already set is kept: a selection only ever adds one.
 *
 * Ids are compared in published form, which is how a field holds them. A
 * missing child list — `null` from GROQ as readily as `undefined` — is a leaf.
 * Pure: returns new nodes and never mutates the input.
 */
export function revealSelected<T extends ChildConceptTerm>(
  node: T,
  selectedIds: ReadonlySet<string>,
): T {
  const children = node.childConcepts ?? undefined
  const revealedChildren = children?.map((child) => revealSelected(child, selectedIds))

  const holdsSelected =
    revealedChildren?.some(
      (child) =>
        selectedIds.has(getPublishedId(child.id as DocumentId)) || child.hasMatchingDescendant,
    ) ?? false

  return {
    ...node,
    ...(holdsSelected ? {hasMatchingDescendant: true} : {}),
    ...(revealedChildren ? {childConcepts: revealedChildren} : {}),
  } as T
}

/**
 * #### Holds Term
 * Whether any concept beneath this one is among `ids`, given in published form.
 * For opening the branches that hold a document's matches as they arrive (D98):
 * a row asks it of its own concept, since the flag above is read only when the
 * row mounts.
 */
export function holdsTerm(
  node: Pick<ChildConceptTerm, 'childConcepts'>,
  ids: {has: (id: string) => boolean},
): boolean {
  return (node.childConcepts ?? []).some(
    (child) => ids.has(getPublishedId(child.id as DocumentId)) || holdsTerm(child, ids),
  )
}

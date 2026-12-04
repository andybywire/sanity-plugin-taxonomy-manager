import type {HierarchyFieldKind} from './hierarchyField'
import {conceptReferenceStrength, type ReferenceStrength} from './ids'

/**
 * What the input components store in a field for one concept: the reference
 * Studio's own reference input would store, and nothing more.
 *
 * A reference to a concept that is only a draft, or only in a release, is weak
 * and strengthened on publish, so it survives until its target is published.
 * A reference to a published concept carries neither flag — not even
 * `_weak: false`, which `conceptReferenceStrength` returns for the scheme's own
 * arrays but which a field reference made in Studio does not hold.
 */
export type ConceptFieldReference = {
  _type: 'reference'
  _ref: string
} & Partial<ReferenceStrength>

/**
 * #### Concept Field Reference
 * The reference to store for a concept picked from an input tree.
 *
 * `id` is the published id the tree normalizes every concept to, and
 * `_originalId` the document actually read: a `drafts.` or `versions.` prefix
 * there is what makes the reference weak. A concept without one is published.
 */
export function conceptFieldReference(concept: {
  id: string
  _originalId?: string
}): ConceptFieldReference {
  const strength = conceptReferenceStrength(concept._originalId ?? concept.id)
  return {_type: 'reference', _ref: concept.id, ...(strength._weak ? strength : {})}
}

/** A field value as the input reads it: one reference, or an array of them. */
type FieldItem = {_key?: string; _ref?: string}

// A non-object item (null, in stored data that holds anything) reads as empty
// rather than being dropped, so every item keeps its index: unkeyed copies are
// removed by index path.
const asItem = (item: unknown): FieldItem =>
  item && typeof item === 'object' ? (item as FieldItem) : {}

function fieldItems(kind: HierarchyFieldKind, value: unknown): FieldItem[] {
  if (kind === 'array') return Array.isArray(value) ? value.map(asItem) : []
  return value && typeof value === 'object' ? [asItem(value)] : []
}

/**
 * #### Selected Concept Ids
 * The concepts a field holds, by published id: a reference field's one term,
 * or every term in an array. Duplicates collapse — a concept is selected or it
 * is not, however many copies an array has picked up.
 */
export function selectedConceptIds(kind: HierarchyFieldKind, value: unknown): ReadonlySet<string> {
  return new Set(fieldItems(kind, value).flatMap((item) => (item._ref ? [item._ref] : [])))
}

/** A term clicked in an input tree: its published id, the document read, and its label. */
export type PickedTerm = {id: string; _originalId?: string; label: string}

/**
 * What a click on a term does to the field.
 *
 * - `add` — write the term: set it on an empty reference field, or append it
 *   to an array.
 * - `remove` — take the term out. On a reference field the field is unset
 *   (`paths` is empty). On an array, `paths` names every copy of the term, by
 *   `_key` where an item has one and by index where it does not, last first:
 *   index paths shift as items go, and key paths do not care.
 * - `replace` — a reference field that holds a different term takes this one
 *   instead. `replacedLabel` names the term it held, or is `null` when the tree
 *   cannot — a term outside the field's scheme or branch.
 */
export type TermToggle =
  | {action: 'add'; reference: ConceptFieldReference; label: string}
  | {action: 'remove'; paths: Array<{_key: string} | number>; label: string}
  | {
      action: 'replace'
      reference: ConceptFieldReference
      label: string
      replacedLabel: string | null
    }

/**
 * #### Plan Term Toggle
 * What clicking `picked` in the tree does to a field holding `value`. A term
 * the field holds is removed; any other is added, which on a reference field
 * that already holds a term is a replacement.
 *
 * `labels` is the tree's names for its concepts, by id, which is how a
 * replaced term gets named in the toast that reports it.
 */
export function planTermToggle({
  kind,
  value,
  picked,
  labels,
}: {
  kind: HierarchyFieldKind
  value: unknown
  picked: PickedTerm
  labels: ReadonlyMap<string, string>
}): TermToggle {
  const items = fieldItems(kind, value)
  const label = picked.label

  if (items.some((item) => item._ref === picked.id)) {
    const paths =
      kind === 'array'
        ? items
            .map((item, index) => ({item, index}))
            .filter(({item}) => item._ref === picked.id)
            .reverse()
            .map(({item, index}) => (item._key ? {_key: item._key} : index))
        : []
    return {action: 'remove', paths, label}
  }

  const reference = conceptFieldReference(picked)
  const held = kind === 'reference' ? items[0]?._ref : undefined
  if (held) {
    return {action: 'replace', reference, label, replacedLabel: labels.get(held) ?? null}
  }
  return {action: 'add', reference, label}
}

/**
 * #### Term Toggle Tooltip
 * What hovering a term in an input tree says a click will do: `Remove "X"` for
 * a term the field holds, `Replace "A" with "X"` on a reference field holding
 * another, and `Add "X"` otherwise. The click is implied — it is a tooltip.
 */
export function termToggleTooltip({
  kind,
  conceptId,
  label,
  selectedIds,
  labels,
}: {
  kind: HierarchyFieldKind
  conceptId: string
  label: string
  selectedIds: ReadonlySet<string>
  labels: ReadonlyMap<string, string>
}): string {
  if (selectedIds.has(conceptId)) return `Remove "${label}"`
  const [held] = selectedIds
  if (kind === 'reference' && held) {
    const heldLabel = labels.get(held)
    return heldLabel
      ? `Replace "${heldLabel}" with "${label}"`
      : `Replace the current term with "${label}"`
  }
  return `Add "${label}"`
}

/**
 * #### Panel Selection
 * The scheme panel's choice of fields (D30, D38): which of the fields bound
 * to the scheme are staged, grouped by document type as the panel lists them.
 * A run covers every field AutoTag can tag; the selection decides only what's
 * staged and counted (#253, D41).
 *
 * - **A selection is a set of fields,** by document type and name. It starts
 *   with every field AutoTag can tag.
 * - **Only fields AutoTag can tag count** (`isTaggable`): a field with AutoTag
 *   off, or one that's always read-only, can't be selected, so it never makes
 *   a type read as partly selected.
 * - **A type reads as all, some or none** of its taggable fields, which is
 *   what its checkbox shows: checked, mixed or clear.
 *
 * Pure.
 */

import {isTaggable, type SchemeField} from './fields'
import type {FieldRef, RunChanges} from './run'
import {fieldCap} from './selection'

export type {FieldRef} from './run'

/** The fields selected, by {@link fieldId}. */
export type PanelSelection = ReadonlySet<string>

/** What a type's checkbox shows. */
export type TypeState = 'all' | 'some' | 'none'

/** A document type bound to the scheme, with its fields in the schema's order. */
export type TypeGroup = {documentType: string; documentTitle: string; fields: SchemeField[]}

/** #### Field Id: a field's key in a selection. */
export const fieldId = (field: FieldRef): string => `${field.documentType}\u0000${field.field}`

/** #### Selection Of: a selection holding these fields. */
export function selectionOf(fields: readonly FieldRef[]): PanelSelection {
  return new Set(fields.map(fieldId))
}

/** #### Type Groups: the fields grouped by document type, in the schema's order. */
export function typeGroups(fields: readonly SchemeField[]): TypeGroup[] {
  const groups: TypeGroup[] = []
  for (const field of fields) {
    const group = groups.find((g) => g.documentType === field.documentType)
    if (group) group.fields.push(field)
    else {
      groups.push({
        documentType: field.documentType,
        documentTitle: field.documentTitle,
        fields: [field],
      })
    }
  }
  return groups
}

/** #### Toggle Field: the selection with this field added, or taken out. */
export function toggleField(selection: PanelSelection, field: FieldRef): PanelSelection {
  const next = new Set(selection)
  const id = fieldId(field)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

/** What can be chosen: a field AutoTag can tag, or a narrower rule, such as `canStage` (D85). */
export type CanChoose = (field: SchemeField) => boolean

const taggableOfType = (fields: readonly SchemeField[], type: string, can: CanChoose) =>
  fields.filter((f) => f.documentType === type && can(f))

/** #### Type State: how much of a type's taggable fields the selection holds. */
export function typeState(
  selection: PanelSelection,
  fields: readonly SchemeField[],
  type: string,
  can: CanChoose = isTaggable,
): TypeState {
  const taggable = taggableOfType(fields, type, can)
  const selected = taggable.filter((f) => selection.has(fieldId(f))).length
  if (selected === 0) return 'none'
  return selected === taggable.length ? 'all' : 'some'
}

/**
 * #### Toggle Type
 * Every field the type can tag, selected; or, when they all already are, none
 * of them.
 */
export function toggleType(
  selection: PanelSelection,
  fields: readonly SchemeField[],
  type: string,
  can: CanChoose = isTaggable,
): PanelSelection {
  const next = new Set(selection)
  const taggable = taggableOfType(fields, type, can)
  const all = typeState(selection, fields, type, can) === 'all'
  for (const field of taggable) {
    if (all) next.delete(fieldId(field))
    else next.add(fieldId(field))
  }
  return next
}

/** #### Selected Fields: the selected fields AutoTag can tag, in the schema's order. */
export function selectedFields(
  selection: PanelSelection,
  fields: readonly SchemeField[],
  can: CanChoose = isTaggable,
): SchemeField[] {
  return fields.filter((f) => can(f) && selection.has(fieldId(f)))
}

/**
 * #### Field Limit
 * How many tags a field takes, as step 1 says it: the smaller of its own
 * limit (1 for a single reference) and the max (`fieldCap`, D46), marked as
 * the default when the max is what caps it (#268). `null` for a field with no
 * limit and AutoTag off, where the max doesn't apply.
 *
 * @param max - the panel's max; D46's default until the panel passes its
 *   setting
 */
export function fieldLimit(
  field: SchemeField,
  max: number,
): {tags: number; isDefault: boolean} | null {
  if (field.limit === null && !field.autoTag) return null
  return {tags: fieldCap(field.limit, max), isDefault: field.limit === null || field.limit > max}
}

/** #### Changes Of Type: one type's documents added and edited since the last run (D34). */
export function changesOfType(changes: RunChanges, type: string): {added: number; edited: number} {
  return {
    added: changes.documents.added.filter((d) => d.type === type).length,
    edited: changes.documents.edited.filter((d) => d.type === type).length,
  }
}

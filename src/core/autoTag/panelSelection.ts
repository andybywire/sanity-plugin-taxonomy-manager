/**
 * #### Panel Selection
 * Step 1 of the scheme panel, Select Documents (D30, D38): which of the
 * fields bound to the scheme a run will tag, grouped by document type as the
 * panel lists them.
 *
 * - **A selection is a set of fields,** by document type and name. It's seeded
 *   by `initialSelection` and reset by `lastRunSelection` (`./status`).
 * - **Only fields AutoTag can tag count** (`isTaggable`): a field with AutoTag
 *   off, or one that's always read-only, can't be selected, so it never makes
 *   a type read as partly selected.
 * - **A type reads as all, some or none** of its taggable fields, which is
 *   what its checkbox shows: checked, mixed or clear.
 *
 * Pure.
 */

import {isTaggable, type SchemeField} from './fields'
import type {RunChanges} from './run'
import type {SelectionRules} from './selection'

/** A field by identity: its document type and name. */
export type FieldRef = {documentType: string; field: string}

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

const taggableOfType = (fields: readonly SchemeField[], type: string) =>
  fields.filter((f) => f.documentType === type && isTaggable(f))

/** #### Type State: how much of a type's taggable fields the selection holds. */
export function typeState(
  selection: PanelSelection,
  fields: readonly SchemeField[],
  type: string,
): TypeState {
  const taggable = taggableOfType(fields, type)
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
): PanelSelection {
  const next = new Set(selection)
  const taggable = taggableOfType(fields, type)
  const all = typeState(selection, fields, type) === 'all'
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
): SchemeField[] {
  return fields.filter((f) => isTaggable(f) && selection.has(fieldId(f)))
}

/** #### Same Selection: whether two selections hold the same fields. */
export function sameSelection(a: PanelSelection, b: PanelSelection): boolean {
  return a.size === b.size && [...a].every((id) => b.has(id))
}

/**
 * #### Field Limit
 * How many tags a field takes: its own limit (1 for a single reference), or,
 * for an array with none, the rules' slots, marked as the default (D5).
 * `null` for a field with no limit and AutoTag off, where the rules don't
 * apply.
 */
export function fieldLimit(
  field: SchemeField,
  rules: Readonly<SelectionRules>,
): {tags: number; isDefault: boolean} | null {
  if (field.limit !== null) return {tags: field.limit, isDefault: false}
  if (!field.autoTag) return null
  return {tags: rules.bands.reduce((sum, band) => sum + band.count, 0), isDefault: true}
}

/** #### Changes Of Type: one type's documents added and edited since the last run (D34). */
export function changesOfType(changes: RunChanges, type: string): {added: number; edited: number} {
  return {
    added: changes.documents.added.filter((d) => d.type === type).length,
    edited: changes.documents.edited.filter((d) => d.type === type).length,
  }
}

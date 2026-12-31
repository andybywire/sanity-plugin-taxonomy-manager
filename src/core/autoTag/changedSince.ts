/**
 * #### Changed Since
 * Which of a document's planned changes would undo what an author has done
 * since the plan was made (D115), so staging leaves them.
 *
 * A plan is read when the panel opens, and staged whenever its user is ready.
 * Staging reads each document again just before writing it, and merges: a tag
 * added to an array since is kept beside AutoTag's. What it can't merge, it
 * skips, field by field:
 *
 * - **A single reference** that now holds a concept the plan didn't take out.
 * - **An array** AutoTag's tags would take past the field's own maximum.
 * - **A tag pinned since,** which the plan takes out, and **a concept blocked
 *   since,** which it adds.
 *
 * The panel plans again afterward, from the documents as they are.
 *
 * Pure.
 */

import type {HierarchyFieldKind} from '../hierarchyField'

import type {FieldMarks} from './marks'
import type {RunFieldSpec} from './runQueries'
import {taggedConcepts, type DocumentChange, type FieldChange, type SeedDocument} from './stage'

/** #### Field Limits: a field's own maximum on a document type, or `null` with none. */
export function fieldLimits(
  specs: readonly RunFieldSpec[],
): (type: string, field: string) => number | null {
  const limits = new Map(specs.map((s) => [`${s.documentType}\u0000${s.field}`, s.limit]))
  return (type, field) => limits.get(`${type}\u0000${field}`) ?? null
}

/** Whether a field's change no longer fits the field as it stands. */
function conflicts(
  current: unknown,
  {add, remove}: FieldChange,
  field: {kind: HierarchyFieldKind | null; limit: number | null; marks: FieldMarks},
): boolean {
  const held = new Set(taggedConcepts(current))
  const {pinned, blocked} = field.marks
  if (remove.some((concept) => held.has(concept) && pinned.has(concept))) return true
  const adding = add.filter((concept) => !held.has(concept))
  if (adding.length === 0) return false
  if (adding.some((concept) => blocked.has(concept))) return true
  const staying = [...held].filter((concept) => !remove.includes(concept))
  if (field.kind === 'reference') return staying.length > 0
  return field.limit !== null && staying.length + adding.length > field.limit
}

/**
 * #### Split Changed
 * A document's change, less the fields its author has changed in a way the plan
 * would undo, and those fields. `writable` is `null` when every field has.
 *
 * @param seed - the version staging starts from, just read
 * @param marksOf - the document's marks in a field, just read
 */
export function splitChanged(params: {
  seed: SeedDocument
  change: DocumentChange
  kindOf: (type: string, field: string) => HierarchyFieldKind | null
  limitOf: (type: string, field: string) => number | null
  marksOf: (document: string, field: string) => FieldMarks
}): {writable: DocumentChange | null; skipped: string[]} {
  const {seed, change, kindOf, limitOf, marksOf} = params
  const skipped = change.fields
    .filter((fieldChange) =>
      conflicts(seed[fieldChange.field], fieldChange, {
        kind: kindOf(seed._type, fieldChange.field),
        limit: limitOf(seed._type, fieldChange.field),
        marks: marksOf(change.document, fieldChange.field),
      }),
    )
    .map(({field}) => field)
  if (skipped.length === 0) return {writable: change, skipped}
  const fields = change.fields.filter(({field}) => !skipped.includes(field))
  return {writable: fields.length > 0 ? {document: change.document, fields} : null, skipped}
}

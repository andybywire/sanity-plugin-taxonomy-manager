/**
 * #### Read Only
 * Which of a document's changed fields the current user can't edit, by
 * Studio's own rules (D30, D35), so staging skips them.
 *
 * A document type's `readOnly` and each field's are `true`, `false`, or a
 * function Studio calls with the document and the current user. Studio's
 * compiled schema keeps the type's on the type and the field's on the field's
 * type, and doesn't copy the type's onto its fields, so they're folded here.
 * Studio 7's form state (`resolveCallbackState`) evaluates them like this:
 *
 * - **The document type's first,** with `{document, parent: null, value:
 *   document, currentUser, path: []}`. If it answers `true`, every field is
 *   read-only and no field's function is called.
 * - **A top-level field's** with `{document, parent: document, value:
 *   document[field], currentUser, path: [field]}`.
 * - **Only a strict `true` counts.**
 *
 * Studio's deprecation note for its own resolver says to build that context
 * and call the function, rather than import the resolver from its private
 * internals. A function that throws has no defined result in Studio; here it
 * skips its field, listed with the error, so a field whose check failed is
 * never written.
 *
 * Pure. The current user is passed through untouched.
 */

import type {RunFieldSpec} from './runQueries'
import type {DocumentChange, SeedDocument} from './stage'

/** What Studio passes a conditional `readOnly`: its `ConditionalPropertyCallbackContext`. */
export type ReadOnlyContext = {
  document: unknown
  parent: unknown
  value: unknown
  currentUser: unknown
  path: string[]
}

/** A schema's `readOnly` function. Only a returned `true` makes it read-only. */
export type ReadOnlyCallback = (context: ReadOnlyContext) => unknown

/** The functions among a field's `readOnly` and its document type's: what's checked per document. */
export type ReadOnlyChecks = {document?: ReadOnlyCallback; field?: ReadOnlyCallback}

const isCallback = (value: unknown): value is ReadOnlyCallback => typeof value === 'function'

/**
 * #### Read Only Of
 * A field's read-only rule, with its document type's folded in: `true` when
 * either is always read-only, `'conditional'` when either is a function, and
 * the functions to check per document.
 */
export function readOnlyOf(
  documentReadOnly: unknown,
  fieldReadOnly: unknown,
): {readOnly: boolean | 'conditional'; checks: ReadOnlyChecks | null} {
  if (documentReadOnly === true || fieldReadOnly === true) return {readOnly: true, checks: null}
  const checks: ReadOnlyChecks = {
    ...(isCallback(documentReadOnly) ? {document: documentReadOnly} : {}),
    ...(isCallback(fieldReadOnly) ? {field: fieldReadOnly} : {}),
  }
  return Object.keys(checks).length > 0
    ? {readOnly: 'conditional', checks}
    : {readOnly: false, checks: null}
}

/** #### Read Only Checks Of: a field's checks on a document type, from the run's specs. */
export function readOnlyChecksOf(
  specs: readonly RunFieldSpec[],
): (type: string, field: string) => ReadOnlyChecks | undefined {
  const checks = new Map(specs.map((s) => [`${s.documentType}\u0000${s.field}`, s.readOnly]))
  return (type, field) => checks.get(`${type}\u0000${field}`)
}

/** Whether a check answers `true`, or the error it threw. */
function ask(
  check: ReadOnlyCallback,
  context: ReadOnlyContext,
): {readOnly: boolean; error?: unknown} {
  try {
    return {readOnly: check(context) === true}
  } catch (error) {
    return {readOnly: true, error}
  }
}

/**
 * #### Split Read Only
 * A document's change, less the fields the current user can't edit, and the
 * fields skipped. `writable` is `null` when every changed field is read-only,
 * so the document gets no version. `skipped.error` is the first error a check
 * threw.
 *
 * @param seed - the version staging starts from, read whole when a check needs it
 */
export function splitReadOnly(params: {
  seed: SeedDocument
  change: DocumentChange
  checksOf: (type: string, field: string) => ReadOnlyChecks | undefined
  currentUser: unknown
}): {
  writable: DocumentChange | null
  skipped: {fields: string[]; error?: unknown} | null
} {
  const {seed, change, checksOf, currentUser} = params
  let documentAnswer: {readOnly: boolean; error?: unknown} | null = null
  const writable: DocumentChange['fields'] = []
  const skipped: string[] = []
  let error: unknown

  for (const fieldChange of change.fields) {
    const checks = checksOf(seed._type, fieldChange.field)
    let answer: {readOnly: boolean; error?: unknown} = {readOnly: false}
    if (checks?.document) {
      documentAnswer ??= ask(checks.document, {
        document: seed,
        parent: null,
        value: seed,
        currentUser,
        path: [],
      })
      answer = documentAnswer
    }
    if (!answer.readOnly && checks?.field) {
      answer = ask(checks.field, {
        document: seed,
        parent: seed,
        value: seed[fieldChange.field],
        currentUser,
        path: [fieldChange.field],
      })
    }
    if (answer.readOnly) {
      skipped.push(fieldChange.field)
      if (error === undefined && 'error' in answer) error = answer.error
    } else {
      writable.push(fieldChange)
    }
  }

  if (skipped.length === 0) return {writable: change, skipped: null}
  return {
    writable: writable.length > 0 ? {document: change.document, fields: writable} : null,
    skipped: {fields: skipped, ...(error !== undefined ? {error} : {})},
  }
}

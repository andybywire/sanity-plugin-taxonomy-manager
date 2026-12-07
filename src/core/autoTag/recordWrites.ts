/**
 * #### Record Writes
 * The mutations that put a record change into the Content Lake: what the
 * Studio adapter sends, planned here so their shape is tested.
 *
 * The records are plain documents of types the schema doesn't know (D17),
 * with published-form ids, so there is no draft to create and nothing for
 * Studio to do. Each write starts with `createIfNotExists`, so it works
 * whether or not the record exists yet, and then patches only what it owns:
 *
 * - **A run** sets its concept's query fingerprint, self-match and scores,
 *   and never touches the marks, so an author marking a tag while a pass runs
 *   doesn't lose the mark. Optionally conditional on the revision read, so a
 *   run that merged against stale scores fails rather than overwrite newer
 *   ones.
 * - **A mark** is replaced by its key, one per document and field (D13):
 *   whatever mark was there is unset, then the new one appended.
 * - **A scheme's calibration** is set whole (D12).
 *
 * Pure.
 */

import type {Calibration} from './calibration'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  markKey,
  recordId,
  type ConceptRecord,
  type MarkKind,
} from './records'

/** A mutation as `@sanity/client`'s `mutate()` takes one. */
export type RecordMutation =
  | {createIfNotExists: Record<string, unknown> & {_id: string; _type: string}}
  | {
      patch: {
        id: string
        ifRevisionID?: string
        set?: Record<string, unknown>
        setIfMissing?: Record<string, unknown>
        unset?: string[]
        insert?: {after: string; items: unknown[]}
      }
    }

/** #### Scores Write: a run's scores for one concept, its marks left alone. */
export function scoresWrite(
  record: ConceptRecord,
  options: {ifRevisionID?: string} = {},
): RecordMutation[] {
  return [
    {createIfNotExists: emptyConceptRecord(record.concept)},
    {
      patch: {
        id: record._id,
        ...(options.ifRevisionID ? {ifRevisionID: options.ifRevisionID} : {}),
        set: {
          queryFingerprint: record.queryFingerprint,
          self: record.self,
          scoredAt: record.scoredAt,
          scores: record.scores,
        },
      },
    },
  ]
}

/** #### Mark Write: one document field's mark on a concept, replacing any there was. */
export function markWrite(
  concept: string,
  mark: {doc: string; field: string; kind: MarkKind; at: string},
): RecordMutation[] {
  const id = recordId(concept)
  const _key = markKey(mark.doc, mark.field)
  return [
    {createIfNotExists: emptyConceptRecord(concept)},
    {patch: {id, unset: [`marks[_key=="${_key}"]`]}},
    {
      patch: {
        id,
        setIfMissing: {marks: []},
        insert: {after: 'marks[-1]', items: [{_key, ...mark}]},
      },
    },
  ]
}

/** #### Mark Clear: one document field's mark on a concept, removed. */
export function markClear(concept: string, at: {doc: string; field: string}): RecordMutation[] {
  return [
    {createIfNotExists: emptyConceptRecord(concept)},
    {patch: {id: recordId(concept), unset: [`marks[_key=="${markKey(at.doc, at.field)}"]`]}},
  ]
}

/** #### Calibration Write: a scheme's calibration, held until the user recalibrates (D12). */
export function calibrationWrite(
  scheme: string,
  calibration: Calibration,
  at: string,
): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {patch: {id: recordId(scheme), set: {calibration: {...calibration, at}}}},
  ]
}

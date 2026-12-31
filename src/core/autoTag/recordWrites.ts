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
 * - **A run** sets its concept's query fingerprint, self-match, the schemes
 *   that have scored it and its scores, and never touches the marks, so an author marking a tag while a pass runs
 *   doesn't lose the mark. Saved as it goes (#283), it appends each finished
 *   round's entries instead, and sets them whole when it completes. Optionally conditional on the revision read, so a
 *   run that merged against stale scores fails rather than overwrite newer
 *   ones.
 * - **A document scored from its input** replaces its own entry, and nothing
 *   else (D96), but for what it leaves of an older text ({@link leftoverClear}).
 * - **A mark** is replaced by its key, one per document and field (D13):
 *   whatever mark was there is unset, then the new one appended.
 * - **A scheme's calibration** is set whole (D12), and clears a model change
 *   held for it (#276), which a calibration answers.
 * - **A scheme's last run** is set whole, by a run that searched (D30).
 * - **A scheme's staged release** is set when staging starts, and cleared when
 *   its release can't be created or is cleared (D36).
 *
 * Pure.
 */

import type {Calibration, Floors, ModelShift} from './calibration'
import type {DraftedDocument} from './drafted'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  fieldKey,
  markKey,
  recordId,
  SCHEME_RECORD_TYPE,
  scoreKey,
  type ConceptRecord,
  type ScoreEntry,
  type HeldMatching,
  type LastRun,
  type LastRunField,
  type MarkKind,
  type StagedRelease,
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

/**
 * The most one batch of record mutations may weigh, in bytes of JSON: under
 * the 4 MB a mutation request may be (Sanity's technical limits), with room
 * for the request around them.
 */
export const RECORD_BATCH_BYTES = 3_500_000

const recordIdOf = (mutation: RecordMutation): string =>
  'createIfNotExists' in mutation ? mutation.createIfNotExists._id : mutation.patch.id

/** A value's bytes as JSON, as a mutation request sends it. */
export const bytesOf = (value: unknown): number =>
  new TextEncoder().encode(JSON.stringify(value)).length

/**
 * #### Record Batches
 * A run's record writes, split into requests a mutation request can take
 * (#274): a full pass writes every concept record, which passed 4 MB around
 * 1,900 documents in one request (`capacity.md`).
 *
 * - **Each record's mutations stay together,** in order: its
 *   `createIfNotExists`, then its patches.
 * - **The concept records are packed in order,** as many to a batch as fit
 *   `budget`. A record larger than the budget goes alone, rather than split.
 * - **The scheme record's mutations go last, in a batch of their own:** the
 *   calibration, floors and last run land only after every concept record
 *   has, so a run counts as done only once its records are in.
 *
 * Sent one after another, a batch that fails stops the rest: the next run
 * pays again for what wasn't written, as it did when everything was one
 * request.
 */
export function recordBatches(
  mutations: readonly RecordMutation[],
  budget: number = RECORD_BATCH_BYTES,
): RecordMutation[][] {
  const groups = new Map<string, RecordMutation[]>()
  for (const mutation of mutations) {
    const id = recordIdOf(mutation)
    groups.set(id, [...(groups.get(id) ?? []), mutation])
  }
  const isScheme = (group: readonly RecordMutation[]) =>
    group.some((m) => 'createIfNotExists' in m && m.createIfNotExists._type === SCHEME_RECORD_TYPE)
  const batches: RecordMutation[][] = []
  let batch: RecordMutation[] = []
  // A batch's JSON: its brackets, its mutations, and a comma between each two.
  let bytes = 2
  for (const group of [...groups.values()].filter((g) => !isScheme(g))) {
    const groupBytes = group.reduce((sum, m) => sum + bytesOf(m) + 1, 0)
    if (batch.length > 0 && bytes + groupBytes > budget) {
      batches.push(batch)
      batch = []
      bytes = 2
    }
    batch.push(...group)
    bytes += groupBytes
  }
  if (batch.length > 0) batches.push(batch)
  const scheme = [...groups.values()].filter(isScheme).flat()
  if (scheme.length > 0) batches.push(scheme)
  return batches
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
          scoredFor: record.scoredFor,
          scores: record.scores,
        },
      },
    },
  ]
}

/**
 * #### Scores Append
 * Part of a run's scores for one concept, saved while the run goes on (#283):
 * `record`'s entries for `documents` appended, as `markWrite` appends a mark,
 * rather than its whole `scores` set again at every save. Each document in
 * `replacing`, one the record already held an entry for, has that entry unset
 * by key first, so no document is held twice. A document `record` no longer
 * keeps is only unset.
 *
 * What the run measured of the concept is set beside them: its query
 * fingerprint, self-match, when, and the schemes that have scored it. The
 * marks are never touched. The run's write at completion sets `scores` whole
 * (`scoresWrite`), back in document order.
 *
 * @param record - the record as the run would leave it (`withScores`)
 */
export function scoresAppend(
  record: ConceptRecord,
  change: {documents: readonly string[]; replacing: readonly string[]},
): RecordMutation[] {
  const appending = new Set(change.documents)
  const items = record.scores.filter((entry) => appending.has(entry.doc))
  const unset = change.replacing.map((doc) => `scores[_key=="${scoreKey(doc)}"]`)
  // Sanity's docs give no order for the operations within one patch, so none here depends on one:
  // the insert goes in a patch of its own, after the one that makes sure `scores` is there.
  return [
    {createIfNotExists: emptyConceptRecord(record.concept)},
    {
      patch: {
        id: record._id,
        set: {
          queryFingerprint: record.queryFingerprint,
          self: record.self,
          scoredAt: record.scoredAt,
          scoredFor: record.scoredFor,
        },
        setIfMissing: {scores: []},
        ...(unset.length > 0 ? {unset} : {}),
      },
    },
    ...(items.length > 0 ? [{patch: {id: record._id, insert: {after: 'scores[-1]', items}}}] : []),
  ]
}

/**
 * #### Score Write
 * One document's score for one concept, saved from the document's input (D96):
 * its entry in the record replaced by key, or only removed when no scheme
 * keeps it. Nothing else in the record is touched, so authors saving different
 * documents at once don't overwrite each other, or a mark. The record exists:
 * only a concept the scheme has scored is scored from an input.
 *
 * @param record - the record as the scoring would leave it (`withScores`)
 * @param at - when it was scored, kept on the entry
 */
export function scoreWrite(record: ConceptRecord, doc: string, at: string): RecordMutation[] {
  const items = record.scores.filter((e) => e.doc === doc).map((entry) => ({...entry, at}))
  const unset = [`scores[_key=="${scoreKey(doc)}"]`]
  return [
    {patch: {id: record._id, setIfMissing: {scores: []}, unset}},
    ...(items.length > 0 ? [{patch: {id: record._id, insert: {after: 'scores[-1]', items}}}] : []),
  ]
}

/**
 * #### Leftover Clear
 * Documents' entries in a concept's record that are of a text since scored
 * again without this concept: a shortlist scores a document against some
 * concepts, and the rest would keep the old text's. Undo the edit, and those
 * few would pass for the document's scores. Each is removed, or only given up
 * by the scheme when another keeps it too.
 */
export function leftoverClear(
  record: Pick<ConceptRecord, '_id'>,
  entries: readonly ScoreEntry[],
  scheme: string,
): RecordMutation[] {
  if (entries.length === 0) return []
  const path = (entry: ScoreEntry) => `scores[_key=="${entry._key}"]`
  const shared = entries.filter((entry) => entry.keptBy.some((s) => s !== scheme))
  const unset = entries.filter((entry) => !shared.includes(entry)).map(path)
  return [
    {
      patch: {
        id: record._id,
        ...(shared.length > 0
          ? {
              set: Object.fromEntries(
                shared.map((entry) => [
                  `${path(entry)}.keptBy`,
                  entry.keptBy.filter((s) => s !== scheme),
                ]),
              ),
            }
          : {}),
        ...(unset.length > 0 ? {unset} : {}),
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

/**
 * #### Calibration Write
 * A scheme's calibration, held until the user recalibrates (D12), and the
 * floors the same pass measured, when given, in the same patch (#266). It
 * clears any model change held (#276): a calibration is the answer to one.
 */
export function calibrationWrite(
  scheme: string,
  calibration: Calibration,
  at: string,
  floors?: Floors | null,
): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {
      patch: {
        id: recordId(scheme),
        set: {
          calibration: {...calibration, at},
          ...(floors ? {floors: {...floors, at}} : {}),
          modelShift: null,
        },
      },
    },
  ]
}

/**
 * #### Model Shift Write
 * The embedding-model change a run saw (#276), held until a calibration
 * clears it (`calibrationWrite`).
 */
export function modelShiftWrite(scheme: string, shift: ModelShift, at: string): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {patch: {id: recordId(scheme), set: {modelShift: {...shift, at}}}},
  ]
}

/**
 * #### Floors Write
 * The floors a full pass measured that didn't recalibrate (#266, D41): they
 * refresh at every full pass, while the calibration is held.
 */
export function floorsWrite(scheme: string, floors: Floors, at: string): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {patch: {id: recordId(scheme), set: {floors: {...floors, at}}}},
  ]
}

/**
 * #### Last Run Write
 * A scheme's most recent run, for the panel's "Most recent matches" (D30):
 * when, what it spent, and the fields it covered. The caller sends it with
 * the run's records, so the two land together.
 *
 * A run that spent no search writes nothing: a free rebuild changes nothing a
 * run measured.
 *
 * @param run.fields - the fields the run covered, such as its `RunFieldSpec`s:
 *   since #253 (D41), every field AutoTag can tag. Only their identity is
 *   kept, once each
 */
export function lastRunWrite(
  scheme: string,
  run: {at: string; spent: number; fields: readonly {documentType: string; field: string}[]},
): RecordMutation[] {
  if (run.spent === 0) return []
  const fields = new Map<string, LastRunField>()
  for (const {documentType, field} of run.fields) {
    const _key = fieldKey(documentType, field)
    if (!fields.has(_key)) fields.set(_key, {_key, documentType, field})
  }
  const lastRun: LastRun = {at: run.at, spent: run.spent, fields: [...fields.values()]}
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {patch: {id: recordId(scheme), set: {lastRun}}},
  ]
}

/**
 * #### Staged Write
 * The release the panel is staging into, recorded before it stages (D36),
 * and, when given, the matching settings and thresholds it stages under, held
 * in the same patch (#267): "the last settings used" are the last staged.
 */
export function stagedWrite(
  scheme: string,
  staged: StagedRelease,
  matching?: HeldMatching,
): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {
      patch: {
        id: recordId(scheme),
        set: {staged, ...(matching ? {matching: {...matching, at: staged.at}} : {})},
      },
    },
  ]
}

/**
 * #### Drafted Write
 * What staging to drafts changed, set whole (#272): with a staging's first
 * drafts, in place of the last batch's (#299, D91), which {@link draftedAppend}
 * adds to; after undo, the documents whose request
 * failed, and after publish, the drafts it left too (D92). Cleared when there
 * are none.
 */
export function draftedWrite(
  scheme: string,
  documents: readonly DraftedDocument[],
  at: string,
  /** The documents eligible when the batch was staged (#299, D88), when known. */
  eligible?: number,
  /** AutoTag's own Discard is about to take these drafts away (D92). */
  discarding = false,
): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {
      patch: {
        id: recordId(scheme),
        set: {
          drafted:
            documents.length > 0
              ? {
                  at,
                  documents: [...documents],
                  ...(eligible === undefined ? {} : {eligible}),
                  ...(discarding ? {discarding: true} : {}),
                }
              : null,
        },
      },
    },
  ]
}

/**
 * #### Drafted Append
 * More of the same batch, added to the record as staging goes (D116), after
 * {@link draftedWrite} has set it with the first of them.
 */
export function draftedAppend(
  scheme: string,
  documents: readonly DraftedDocument[],
): RecordMutation[] {
  if (documents.length === 0) return []
  return [
    {
      patch: {
        id: recordId(scheme),
        insert: {after: 'drafted.documents[-1]', items: [...documents]},
      },
    },
  ]
}

/**
 * #### Matching Write
 * The matching settings and thresholds staged under, held without a release:
 * where releases aren't available, staging goes to drafts (#271).
 */
export function matchingWrite(
  scheme: string,
  matching: HeldMatching,
  at: string,
): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {patch: {id: recordId(scheme), set: {matching: {...matching, at}}}},
  ]
}

/** #### Staged Clear: no release recorded, once it's cleared or was never created. */
export function stagedClear(scheme: string): RecordMutation[] {
  return [
    {createIfNotExists: emptySchemeRecord(scheme)},
    {patch: {id: recordId(scheme), set: {staged: null}}},
  ]
}

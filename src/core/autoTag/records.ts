/**
 * #### Score Records
 * Where Auto Tag keeps what it measured and what authors marked: hidden,
 * `liveEdit` documents the plugin ships, one per concept and one per scheme
 * (D3 and D13 in `session-1-decisions.md`). Shaped for the plugin to read, not
 * for people; registered only when Auto Tag is on, and created only when a run
 * writes one.
 *
 * **Not on users' documents, and not on the concept.** Publishing a concept's
 * draft would erase scores kept on it; the scores would enter the concept's
 * own embedding, which is the anchor; and every run would publish concept
 * edits. A concept can sit in several schemes and its raw scores don't depend
 * on any of them, so they are kept raw, and anchored when read, against the
 * scheme's floor.
 *
 * **Ids are strings, never references.** A reference would count the record
 * as a tagged resource in Stats and Tagged Resources (both use
 * `references()`), stop anyone deleting the concept, and list the record as
 * referencing every scored document.
 *
 * **Ids carry a dot,** `autoTag.<published id>`, and Sanity keeps any id with a
 * dot private in a public dataset, so scores stay out of anonymous reads.
 *
 * This module is the records' shape and every change a run makes to one, as
 * record in, record out; the Studio adapter turns them into writes.
 *
 * Pure.
 */

import type {Calibration} from './calibration'
import {hashText} from './fingerprint'
import type {FieldMarks} from './marks'
import type {ScoreMatrix} from './matrix'
import {anchored} from './scale'
import type {SelectionRules} from './selection'

export const CONCEPT_RECORD_TYPE = 'skosConceptAutoTag'
export const SCHEME_RECORD_TYPE = 'skosConceptSchemeAutoTag'

/** How many of each document's best concepts a full pass keeps (the README's "top dozen or so"). */
export const RETAINED_PER_DOCUMENT = 12

const RECORD_ID_PREFIX = 'autoTag.'
const ID_PATTERN = /^[a-zA-Z0-9._-]+$/

/**
 * #### Record Id
 * The record for the concept or scheme with this published id.
 *
 * @throws RangeError for a draft or version id, or one that would make an id
 *   Sanity refuses: more than 128 characters, or characters outside
 *   `a-zA-Z0-9._-`
 */
export function recordId(ownerId: string): string {
  const id = RECORD_ID_PREFIX + ownerId
  if (
    ownerId.startsWith('drafts.') ||
    ownerId.startsWith('versions.') ||
    !ID_PATTERN.test(ownerId) ||
    id.includes('..') ||
    id.length > 128
  ) {
    throw new RangeError(`[autoTag] "${ownerId}" is not a published id a record can be kept for`)
  }
  return id
}

export type MarkKind = 'sticky' | 'excluded'

/** One document's raw score against the record's concept, with the fingerprint of the text scored. */
export type ScoreEntry = {_key: string; doc: string; raw: number; docFingerprint: string}

/** An author's mark on the record's concept, for one document's field (D13). */
export type MarkEntry = {_key: string; doc: string; field: string; kind: MarkKind; at: string}

export type ConceptRecord = {
  _id: string
  _type: typeof CONCEPT_RECORD_TYPE
  /** The concept's published id. */
  concept: string
  /** The fingerprint of the query its scores answer, or `null` before any. */
  queryFingerprint: string | null
  /** The raw score of the concept's own document in that query. */
  self: number | null
  scoredAt: string | null
  /** Sorted by document id. */
  scores: ScoreEntry[]
  marks: MarkEntry[]
}

/** A field a run tagged, by identity: its type and name, keyed for the record's array. */
export type LastRunField = {_key: string; documentType: string; field: string}

/**
 * The most recent run that searched (D30): when it finished, the searches it
 * spent, and the fields it tagged. A field's kind, limit and content fields
 * aren't kept: they come from the schema when it's read, so a stored copy
 * could go stale.
 */
export type LastRun = {at: string; spent: number; fields: LastRunField[]}

/** The release the scheme panel staged into, and when (D36): one at a time (`./staged`). */
export type StagedRelease = {release: string; at: string}

export type SchemeRecord = {
  _id: string
  _type: typeof SCHEME_RECORD_TYPE
  /** The scheme document's published id. */
  scheme: string
  /** The held calibration, and when it was made (D12). */
  calibration: (Calibration & {at: string}) | null
  /** Rules set for this scheme over the project's defaults (D4). */
  rules: Partial<SelectionRules> | null
  /** The most recent run that searched. Absent from a record written before it was kept. */
  lastRun?: LastRun | null
  /** The release the panel staged into. Absent from a record written before it was kept. */
  staged?: StagedRelease | null
}

export function emptyConceptRecord(concept: string): ConceptRecord {
  return {
    _id: recordId(concept),
    _type: CONCEPT_RECORD_TYPE,
    concept,
    queryFingerprint: null,
    self: null,
    scoredAt: null,
    scores: [],
    marks: [],
  }
}

export function emptySchemeRecord(scheme: string): SchemeRecord {
  return {
    _id: recordId(scheme),
    _type: SCHEME_RECORD_TYPE,
    scheme,
    calibration: null,
    rules: null,
    lastRun: null,
    staged: null,
  }
}

/**
 * #### Retain Scores
 * Which of a full pass's pairs the records keep: each document's `keep` best
 * concepts, ranked on the anchored scale against `floor` (raw scores from
 * different queries can't be ranked against each other), filed by concept.
 *
 * Bounded by documents rather than concepts, because a concept-side bound could
 * drop a document's best concept, which the minimum tag and re-evaluation both
 * need. Every concept is listed, an empty list for one no document kept, so a
 * writer knows to clear its old scores. Ties keep the matrix's concept order.
 */
export function retainScores(
  matrix: ScoreMatrix,
  floor: number,
  keep: number = RETAINED_PER_DOCUMENT,
): Map<string, {doc: string; raw: number}[]> {
  const retained = new Map(
    matrix.concepts.map((concept) => [concept.id, [] as {doc: string; raw: number}[]]),
  )
  for (const doc of matrix.docs) {
    const ranked = matrix.concepts
      .map((concept) => {
        const raw = concept.scores[doc.id]
        if (typeof raw !== 'number') {
          throw new Error(
            `[autoTag] the matrix has no score for document ${doc.id} against concept ${concept.id}`,
          )
        }
        return {concept: concept.id, raw, score: anchored(raw, concept.self, floor)}
      })
      .sort((a, b) => b.score - a.score)
    for (const pair of ranked.slice(0, keep)) {
      retained.get(pair.concept)!.push({doc: doc.id, raw: pair.raw})
    }
  }
  return retained
}

const byDoc = (a: {doc: string}, b: {doc: string}) => (a.doc < b.doc ? -1 : a.doc > b.doc ? 1 : 0)

/**
 * #### With Scores
 * `record` after a run that queried its concept over the documents in
 * `run.scope`: their entries become the run's scores (a document in scope and
 * not among them is dropped), and entries for documents outside the scope are
 * kept. When the query itself changed, every earlier entry goes, since it
 * answered another query. Marks are kept.
 */
export function withScores(
  record: ConceptRecord,
  run: {
    queryFingerprint: string
    self: number
    scoredAt: string
    scope: readonly string[]
    scores: readonly {doc: string; raw: number; docFingerprint: string}[]
  },
): ConceptRecord {
  const scope = new Set(run.scope)
  const kept =
    record.queryFingerprint === run.queryFingerprint
      ? record.scores.filter((entry) => !scope.has(entry.doc))
      : []
  const fresh = run.scores.map((score): ScoreEntry => ({_key: hashText(score.doc), ...score}))
  return {
    ...record,
    queryFingerprint: run.queryFingerprint,
    self: run.self,
    scoredAt: run.scoredAt,
    scores: [...kept, ...fresh].sort(byDoc),
  }
}

/**
 * #### Current Scores
 * The entries still true of their documents: those whose fingerprint matches
 * the document's text now. A stale entry is ignored rather than deleted, and
 * the next run that scores its document replaces it.
 */
export function currentScores(
  record: ConceptRecord,
  docFingerprints: ReadonlyMap<string, string>,
): ScoreEntry[] {
  return record.scores.filter((entry) => docFingerprints.get(entry.doc) === entry.docFingerprint)
}

/** The key of a document field's mark: one per document and field (D13). */
export const markKey = (doc: string, field: string) => hashText(`${doc}\n${field}`)

/** The key of a field in the last run's list, one per document type and field. */
export const fieldKey = (documentType: string, field: string) =>
  hashText(`${documentType}\n${field}`)

/** #### With Mark: one mark per document and field, replacing any there was. */
export function withMark(
  record: ConceptRecord,
  mark: {doc: string; field: string; kind: MarkKind; at: string},
): ConceptRecord {
  const _key = markKey(mark.doc, mark.field)
  const entry: MarkEntry = {_key, ...mark}
  const marks = record.marks.some((m) => m._key === _key)
    ? record.marks.map((m) => (m._key === _key ? entry : m))
    : [...record.marks, entry]
  return {...record, marks}
}

/** #### Without Mark: the document and field's mark cleared, if there was one. */
export function withoutMark(
  record: ConceptRecord,
  at: {doc: string; field: string},
): ConceptRecord {
  const _key = markKey(at.doc, at.field)
  return {...record, marks: record.marks.filter((entry) => entry._key !== _key)}
}

/**
 * #### Field Marks
 * One document field's marks, gathered from the concepts' records: which
 * concepts are sticky there, and which excluded. What selection reads
 * (`./selection`), and what `staleMarks` checks against the field (`./marks`).
 */
export function fieldMarks(
  records: readonly ConceptRecord[],
  doc: string,
  field: string,
): FieldMarks {
  const sticky = new Set<string>()
  const excluded = new Set<string>()
  for (const record of records) {
    for (const mark of record.marks) {
      if (mark.doc !== doc || mark.field !== field) continue
      if (mark.kind === 'sticky') sticky.add(record.concept)
      else excluded.add(record.concept)
    }
  }
  return {sticky, excluded}
}

/** #### Scheme Record With Calibration: the calibration held, with when it was made (D12). */
export function schemeRecordWithCalibration(
  record: SchemeRecord,
  calibration: Calibration,
  at: string,
): SchemeRecord {
  return {...record, calibration: {...calibration, at}}
}

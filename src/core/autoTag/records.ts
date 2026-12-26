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
 * **A concept can sit in several schemes, and its record is shared** (#251,
 * D39). A raw score doesn't depend on the scheme, but two things about a
 * record do: which documents it keeps, each document's best concepts ranked
 * within the scheme that ran, and whether it is current for a scheme. So each
 * entry names the schemes that kept it, `keptBy`, and the record names the
 * schemes that have searched its current query, `scoredFor`.
 *
 * This module is the records' shape and every change a run makes to one, as
 * record in, record out; the Studio adapter turns them into writes.
 *
 * Pure.
 */

import type {Calibration, Floors, ModelShift} from './calibration'
import type {DraftedDocument, DraftedRecord} from './drafted'
import type {SelectionSettings, Thresholds} from './settings'
import {hashText} from './fingerprint'
import type {FieldMarks} from './marks'
import type {ScoreMatrix} from './matrix'
import {anchored} from './scale'
import {isScored} from './search'
import type {AutoTagRules} from './selection'

export const CONCEPT_RECORD_TYPE = 'skosConceptAutoTag'
export const SCHEME_RECORD_TYPE = 'skosConceptSchemeAutoTag'

/**
 * How many of each document's best concepts a full pass keeps (the README's
 * "top dozen or so"), and as many within each branch its fields are filtered
 * to (#275).
 */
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

export type MarkKind = 'pinned' | 'blocked'

/**
 * One document's raw score against the record's concept, with the fingerprint
 * of the text scored, and the schemes whose runs kept it (sorted). Each
 * scheme's membership was decided on that text.
 */
export type ScoreEntry = {
  _key: string
  doc: string
  raw: number
  docFingerprint: string
  keptBy: string[]
  /**
   * When it was scored, for one scored from its document's input (D96).
   * Absent from a run's, which the record's `scoredAt` dates.
   */
  at?: string
}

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
  /**
   * The schemes whose runs have searched that query and chosen what to keep
   * (sorted). A changed query resets it to the scheme that ran.
   */
  scoredFor: string[]
  /**
   * Sorted by document id when written whole; a run saved as it went (#283)
   * appends, so it may not be. Nothing reads it in order.
   */
  scores: ScoreEntry[]
  marks: MarkEntry[]
}

/** A field a run tagged, by identity: its type and name, keyed for the record's array. */
export type LastRunField = {_key: string; documentType: string; field: string}

/**
 * The most recent run that searched (D30): when it finished, the searches it
 * spent, and the fields it covered. A field's kind, limit and content fields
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
  /**
   * The floors the last full pass measured, and when (#266, D41). Absent from
   * a record written before they were kept: the calibration's minimums stand
   * in until its next full pass.
   */
  floors?: (Floors & {at: string}) | null
  /**
   * The matching settings the panel last staged under, with the thresholds
   * they staged at, and when (#267, D46). The panel opens on them, and at
   * their level the thresholds are held (D12). Absent before anything was
   * staged.
   */
  matching?: (HeldMatching & {at: string}) | null
  /**
   * What staging to drafts changed, for undo and publish (#272). Absent or
   * `null` when nothing is recorded.
   */
  drafted?: DraftedRecord | null
  /** Rules set for this scheme over the project's defaults (D4). */
  rules: Partial<AutoTagRules> | null
  /** The most recent run that searched. Absent from a record written before it was kept. */
  lastRun?: LastRun | null
  /** The release the panel staged into. Absent from a record written before it was kept. */
  staged?: StagedRelease | null
  /**
   * The embedding-model change a run saw in its self-matches, and when (#276,
   * D3): held so the panel keeps advising a recalibration until one clears it.
   * Absent from a record written before it was kept.
   */
  modelShift?: HeldModelShift | null
}

export function emptyConceptRecord(concept: string): ConceptRecord {
  return {
    _id: recordId(concept),
    _type: CONCEPT_RECORD_TYPE,
    concept,
    queryFingerprint: null,
    self: null,
    scoredAt: null,
    scoredFor: [],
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
    floors: null,
    matching: null,
    drafted: null,
    modelShift: null,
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

/** The key of a document's entry in a concept record's `scores`: one per document. */
export const scoreKey = (doc: string) => hashText(doc)

/** One document a run searched for the record's concept: its score, and whether the run's scheme keeps it. */
export type SearchedScore = {doc: string; raw: number; docFingerprint: string; kept: boolean}

const sortedUnique = (values: Iterable<string>) => [...new Set(values)].sort()

/**
 * #### With Scores
 * `record` after a run of `run.scheme` that queried its concept over the
 * documents in `run.scores`, every one it searched.
 *
 * - **Each searched document's membership for the scheme is set:** in where
 *   the run keeps it, out where it doesn't. Its score is the fresh one.
 * - **Other schemes' memberships stay while the document's text is
 *   unchanged.** A changed text clears them, since they were decided on the
 *   old text; those schemes then find the document edited and score it
 *   themselves.
 * - **An entry no scheme keeps is deleted.** Documents the run didn't search
 *   keep their entries as they were.
 * - **A changed query drops every earlier entry,** since each answered
 *   another query, and `scoredFor` restarts with the scheme that ran.
 *
 * Marks are kept. `scores` comes back sorted by document, though a run saved
 * as it went (#283) leaves a record's entries out of that order until its
 * next whole write: nothing reads them in order.
 */
export function withScores(
  record: ConceptRecord,
  run: {
    scheme: string
    queryFingerprint: string
    self: number
    scoredAt: string
    scores: readonly SearchedScore[]
  },
): ConceptRecord {
  const sameQuery = record.queryFingerprint === run.queryFingerprint
  const earlier = new Map((sameQuery ? record.scores : []).map((entry) => [entry.doc, entry]))
  const searchedDocs = new Set(run.scores.map((score) => score.doc))
  const unsearched = [...earlier.values()].filter((entry) => !searchedDocs.has(entry.doc))
  const searched = run.scores.flatMap(({kept, ...score}): ScoreEntry[] => {
    const before = earlier.get(score.doc)
    const others =
      before && before.docFingerprint === score.docFingerprint
        ? before.keptBy.filter((scheme) => scheme !== run.scheme)
        : []
    const keptBy = sortedUnique(kept ? [...others, run.scheme] : others)
    return keptBy.length > 0 ? [{_key: scoreKey(score.doc), ...score, keptBy}] : []
  })
  return {
    ...record,
    queryFingerprint: run.queryFingerprint,
    self: run.self,
    scoredAt: run.scoredAt,
    scoredFor: sameQuery ? sortedUnique([...record.scoredFor, run.scheme]) : [run.scheme],
    scores: [...unsearched, ...searched].sort(byDoc),
  }
}

/**
 * #### Is Current For
 * Whether `record` answers the query with this fingerprint for `scheme`: the
 * query is the one its scores answer, and the scheme has searched it and chosen
 * what to keep. A record current for another scheme isn't, for this one: what
 * it keeps was chosen against that scheme's concepts.
 */
export function isCurrentFor(
  record: ConceptRecord,
  queryFingerprint: string,
  scheme: string,
): boolean {
  return (
    record.self !== null &&
    record.queryFingerprint === queryFingerprint &&
    record.scoredFor.includes(scheme)
  )
}

/**
 * #### Current Scores
 * The entries `scheme` kept that are still true of their documents: those
 * whose fingerprint matches the document's text now. A stale entry is ignored
 * rather than deleted, and the next run that scores its document replaces it.
 * So is a score of 0, which a run past a search's nearest 200 could have
 * stored before zeros were dropped (#280): it was never a score.
 */
export function currentScores(
  record: ConceptRecord,
  scheme: string,
  docFingerprints: ReadonlyMap<string, string>,
): ScoreEntry[] {
  return record.scores.filter(
    (entry) =>
      entry.keptBy.includes(scheme) &&
      docFingerprints.get(entry.doc) === entry.docFingerprint &&
      isScored(entry.raw),
  )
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
 * concepts are pinned there, and which blocked. What selection reads
 * (`./selection`), and what `staleMarks` checks against the field (`./marks`).
 */
export function fieldMarks(
  records: readonly ConceptRecord[],
  doc: string,
  field: string,
): FieldMarks {
  const pinned = new Set<string>()
  const blocked = new Set<string>()
  for (const record of records) {
    for (const mark of record.marks) {
      if (mark.doc !== doc || mark.field !== field) continue
      if (mark.kind === 'pinned') pinned.add(record.concept)
      if (mark.kind === 'blocked') blocked.add(record.concept)
    }
  }
  return {pinned, blocked}
}

/** #### Scheme Record With Calibration: the calibration held, with when it was made (D12). */
/**
 * #### Held Floors
 * The floors a scheme's record holds (#266), as a run takes them; `null` for
 * a record written before they were kept, or none, as GROQ and an older record
 * may give it.
 */
export function heldFloors(record: Pick<SchemeRecord, 'floors'> | null): Floors | null {
  const floors = record?.floors
  return floors ? {strong: floors.strong, good: floors.good} : null
}

/**
 * The matching settings last staged under, and the thresholds they staged at
 * (#267): what a run carries from its scheme record.
 */
export type HeldMatching = {settings: SelectionSettings; thresholds: Thresholds}

/**
 * What fills a gap in saved settings: the defaults before Strong matches became
 * one (#318, D110), so a scheme already staged never changes with the default.
 * Nothing writes settings with a gap.
 */
const EARLIER_SETTINGS: Readonly<SelectionSettings> = Object.freeze({
  precision: 'strict',
  existingTags: 'reevaluate',
  matches: 'every-field',
  min: 1,
  max: 4,
})

/**
 * #### Held Matching
 * The settings and thresholds a scheme's record holds (#267), as a run takes
 * them; `null` for a record that holds none, or none, which is how a scheme
 * that takes today's defaults is told from one with settings of its own (D110).
 */
export function heldMatching(record: Pick<SchemeRecord, 'matching'> | null): HeldMatching | null {
  const matching = record?.matching
  if (!matching) return null
  const saved: {[K in keyof SelectionSettings]?: SelectionSettings[K] | null} =
    matching.settings ?? {}
  return {
    settings: {
      precision: saved.precision ?? EARLIER_SETTINGS.precision,
      existingTags: saved.existingTags ?? EARLIER_SETTINGS.existingTags,
      matches: saved.matches ?? EARLIER_SETTINGS.matches,
      min: saved.min ?? EARLIER_SETTINGS.min,
      max: saved.max ?? EARLIER_SETTINGS.max,
    },
    thresholds: matching.thresholds,
  }
}

/** A model change a run saw, with when (#276). */
export type HeldModelShift = ModelShift & {at: string}

/**
 * #### Held Model Shift
 * The model change a scheme's record holds (#276), as a run takes it, with
 * when it was seen; `null` for a record that holds none, or none.
 */
export function heldModelShift(
  record: Pick<SchemeRecord, 'modelShift'> | null,
): HeldModelShift | null {
  return record?.modelShift ?? null
}

/** #### Recorded Drafts: a scheme record's drafted documents, none when it holds none (#272). */
export function recordedDrafts(record: Pick<SchemeRecord, 'drafted'> | null): DraftedDocument[] {
  return record?.drafted?.documents ?? []
}

export function schemeRecordWithCalibration(
  record: SchemeRecord,
  calibration: Calibration,
  at: string,
): SchemeRecord {
  return {...record, calibration: {...calibration, at}}
}

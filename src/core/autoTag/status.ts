/**
 * #### Status
 * What the scheme panel shows before a run, whatever its layout: the readiness
 * report, every field bound to the scheme with its coverage and document
 * count, the concepts, and the scheme's calibration. It's read when the panel
 * opens and again after each run (Andy, 2026-12-08), so it's computed from
 * one-shot reads, never listeners.
 *
 * Pure.
 */

import type {DraftRevisions} from './drafted'
import {taggedDrafts, type TaggedDrafts} from './rounds'
import {isTaggable, type SchemeField} from './fields'
import {conceptTextNotes, type ConceptTextNote, hasQueryText} from './query'
import {
  fieldWarnings,
  readinessReport,
  typeCoverage,
  type Coverage,
  type FieldWarning,
  type ReadinessInput,
  type ReadinessReport,
} from './readiness'
import {NO_DRAFTS, type ConceptDrafts} from './published'
import {heldModelShift, type HeldModelShift, type LastRun, type SchemeRecord} from './records'
import type {RunFieldSpec} from './runQueries'
import {stagedStatus, type OpenStaged, type ReleaseState} from './staged'
import {isCandidateConcept, type AutoTagRules} from './selection'

/** A field bound to the scheme, Auto Tag on or off, with what the fields list shows. */
export type FieldStatus = SchemeField & {
  coverage: Coverage
  /** Documents of the field's type, under the panel's perspective; `null` before they're counted. */
  documents: number | null
  /** What will cost it results, or leave it none (#277); empty for a field AutoTag can't write. */
  warnings: FieldWarning[]
}

/** The scheme's concepts, counted. The notes count only the concepts that can tag. */
export type ConceptCounts = {
  total: number
  /** Candidates under the scheme's rules. */
  canTag: number
  /** Top concepts the rules leave out: they group the others rather than tag. */
  grouping: number
  noDefinition: number
  noExample: number
  tooLong: number
  /** Those with no text at all, left out: there's nothing to match on (D121). */
  noText: number
}

export type AutoTagStatus = {
  readiness: ReadinessReport
  fields: FieldStatus[]
  concepts: ConceptCounts
  /** The held calibration and when it was made, or `null` before the first run. */
  calibration: SchemeRecord['calibration']
  /** The most recent run that searched (D30), or `null` before one. */
  lastRun: LastRun | null
  /** The open release the scheme last staged into (D36), or `null`: Stage is blocked while there's one. */
  staged: OpenStaged | null
  /** The scheme's rules: the project's, with the scheme's own. */
  rules: AutoTagRules
  /** The embedding-model change a run saw, held until a calibration (#276), or `null` (#286). */
  modelShift: HeldModelShift | null
  /** What a run doesn't evaluate as it stands: only published concepts are (#289). */
  drafts: ConceptDrafts
  /**
   * Every concept of the scheme by published id, its name as published (D73):
   * the Staging Preview names each segment's concepts with them (#297).
   */
  conceptNames: ReadonlyMap<string, string>
  /**
   * AutoTag's drafts still as it left them, waiting to be published or
   * discarded (#299, D88), or `null` with none: Tag's Tagged drafts.
   */
  taggedDrafts: TaggedDrafts | null
}

/**
 * #### Auto Tag Status
 * @param input.counts - documents by type, or `null` before they're counted
 * @param input.rules - the scheme's rules: the project's, with the scheme's own
 */
export function autoTagStatus(
  input: ReadinessInput & {
    counts: ReadonlyMap<string, number> | null
    schemeRecord: SchemeRecord | null
    /** The document of the release the scheme record names as staged, or `null`. */
    release: ReleaseState | null
    rules: AutoTagRules
    /** What a run doesn't evaluate as it stands (#289); nothing, when absent. */
    drafts?: ConceptDrafts
    /**
     * The current draft revision of each document the drafts record names
     * (#299): which drafts are still as AutoTag left them. None, when absent.
     */
    draftRevisions?: DraftRevisions
  },
): AutoTagStatus {
  const allowed = input.concepts.filter((c) => isCandidateConcept(c, input.rules))
  const candidates = allowed.filter(hasQueryText)
  const notes = candidates.map(conceptTextNotes)
  const count = (note: ConceptTextNote) => notes.filter((n) => n.includes(note)).length
  return {
    readiness: readinessReport(input),
    fields: input.fields.map((f) => ({
      ...f,
      coverage: typeCoverage(input.settings, input.coverage, f.documentType),
      documents: input.counts?.get(f.documentType) ?? null,
      warnings: isTaggable(f) ? fieldWarnings(f, input) : [],
    })),
    concepts: {
      total: input.concepts.length,
      canTag: candidates.length,
      grouping: input.concepts.length - allowed.length,
      noDefinition: count('no-definition'),
      noExample: count('no-example'),
      tooLong: count('too-long'),
      noText: allowed.length - candidates.length,
    },
    calibration: input.schemeRecord?.calibration ?? null,
    lastRun: input.schemeRecord?.lastRun ?? null,
    staged: stagedStatus(input.schemeRecord?.staged, input.release),
    rules: input.rules,
    modelShift: heldModelShift(input.schemeRecord),
    drafts: input.drafts ?? NO_DRAFTS,
    // A concept with no label reads "Untitled", as Studio titles such a document.
    conceptNames: new Map(input.concepts.map((c) => [c.id, c.prefLabel || 'Untitled'])),
    taggedDrafts: taggedDrafts(input.schemeRecord?.drafted, input.draftRevisions ?? new Map()),
  }
}

/**
 * #### Run Specs
 * The selected fields, as a run prepares with them. A field Auto Tag can't tag
 * is left out.
 */
export function runSpecs(fields: readonly SchemeField[]): RunFieldSpec[] {
  return fields.filter(isTaggable).map((field) => ({
    documentType: field.documentType,
    field: field.field,
    kind: field.kind,
    limit: field.limit,
    contentFields: [...(field.autoTag?.contentFields ?? [])],
    ...(field.branchId ? {branchId: field.branchId} : {}),
    ...(field.readOnlyChecks ? {readOnly: field.readOnlyChecks} : {}),
    ...(field.liveEdit ? {liveEdit: true as const} : {}),
  }))
}

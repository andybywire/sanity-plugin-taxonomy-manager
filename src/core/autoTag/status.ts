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

import {isTaggable, type SchemeField} from './fields'
import {conceptTextNotes, type ConceptTextNote} from './query'
import {
  readinessReport,
  typeCoverage,
  type Coverage,
  type ReadinessInput,
  type ReadinessReport,
} from './readiness'
import type {LastRun, SchemeRecord} from './records'
import type {RunConcept} from './run'
import type {RunFieldSpec} from './runQueries'
import {stagedStatus, type OpenStaged, type ReleaseState} from './staged'
import {isCandidateConcept, type SelectionRules} from './selection'

/** A field bound to the scheme, Auto Tag on or off, with what the fields list shows. */
export type FieldStatus = SchemeField & {
  coverage: Coverage
  /** Documents of the field's type, under the panel's perspective; `null` before they're counted. */
  documents: number | null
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
  /** The scheme's rules: the project's, with the scheme's own. A field's default limit reads them. */
  rules: SelectionRules
}

/**
 * #### Auto Tag Status
 * @param input.counts - documents by type, or `null` before they're counted
 * @param input.rules - the scheme's rules: the project's, with the scheme's own
 */
export function autoTagStatus(
  input: Omit<ReadinessInput, 'concepts'> & {
    concepts: readonly RunConcept[]
    counts: ReadonlyMap<string, number> | null
    schemeRecord: SchemeRecord | null
    /** The document of the release the scheme record names as staged, or `null`. */
    release: ReleaseState | null
    rules: SelectionRules
  },
): AutoTagStatus {
  const candidates = input.concepts.filter((c) => isCandidateConcept(c, input.rules))
  const notes = candidates.map(conceptTextNotes)
  const count = (note: ConceptTextNote) => notes.filter((n) => n.includes(note)).length
  return {
    readiness: readinessReport(input),
    fields: input.fields.map((f) => ({
      ...f,
      coverage: typeCoverage(input.settings, input.coverage, f.documentType),
      documents: input.counts?.get(f.documentType) ?? null,
    })),
    concepts: {
      total: input.concepts.length,
      canTag: candidates.length,
      grouping: input.concepts.length - candidates.length,
      noDefinition: count('no-definition'),
      noExample: count('no-example'),
      tooLong: count('too-long'),
    },
    calibration: input.schemeRecord?.calibration ?? null,
    lastRun: input.schemeRecord?.lastRun ?? null,
    staged: stagedStatus(input.schemeRecord?.staged, input.release),
    rules: input.rules,
  }
}

/** A field the last run tagged, by identity. */
export type FieldIdentity = {documentType: string; field: string}

/**
 * #### Last Run Selection
 * What "Reset to the most recent run" selects (D30): the fields the last run
 * tagged that can still be tagged, in the schema's order, and the ones it
 * can't select, in the run's order, so the panel can say why one was left out.
 * A field can't be selected when it's gone from the schema or no longer bound
 * to the scheme, when Auto Tag is off for it, or when it's always read-only.
 *
 * @param fields - every field bound to the scheme, from the schema walk
 */
export function lastRunSelection(
  fields: readonly SchemeField[],
  lastRun: LastRun,
): {selected: SchemeField[]; dropped: FieldIdentity[]} {
  const same = (a: FieldIdentity, b: FieldIdentity) =>
    a.documentType === b.documentType && a.field === b.field
  const selected = fields.filter(
    (field) => isTaggable(field) && lastRun.fields.some((ran) => same(ran, field)),
  )
  const dropped = lastRun.fields
    .filter((ran) => !selected.some((field) => same(field, ran)))
    .map(({documentType, field}) => ({documentType, field}))
  return {selected, dropped}
}

/**
 * #### Initial Selection
 * What's selected when the panel opens (D30, D33): the last run's fields that
 * can still be tagged, or, before any run, every field that can be.
 *
 * @param fields - every field bound to the scheme, from the schema walk
 */
export function initialSelection(
  fields: readonly SchemeField[],
  lastRun: LastRun | null,
): SchemeField[] {
  return lastRun ? lastRunSelection(fields, lastRun).selected : fields.filter(isTaggable)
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
    ...(field.readOnlyChecks ? {readOnly: field.readOnlyChecks} : {}),
  }))
}

/**
 * #### Readiness
 * What the scheme's Auto Tag panel shows when it opens: which document types
 * can be tagged, through which fields, and what stops a run or will cost it
 * results. Everything it reads costs no search (D2 in
 * `session-1-decisions.md`).
 *
 * - **The dataset's embeddings settings,** from the project's settings
 *   endpoint: on or off, the projection, and the status. Settings that can't
 *   be read, for a role that may not read them, warn and let a run go on
 *   (D17).
 * - **Each type's coverage,** from evaluating the projection against one of
 *   its documents in an ordinary query (`./coverage`): `projected` when the
 *   projection names the type, `unprojected` when it leaves the type out. With
 *   no projection, every document is embedded whole.
 * - **The fields** bound to the scheme (`./fields`), and **the concepts' text**
 *   (`./query`).
 * - **What leaves a field with poor results or none** (#277,
 *   {@link fieldWarnings}): a tag field the projection embeds, and a branch
 *   with no terms.
 *
 * **Coverage warns; it never blocks** (D19, Andy, 2026-12-07). Two searches
 * found a type the projection leaves out still embedded, whole, against
 * Sanity's documentation. So such a type can be tagged, and the panel says its
 * embedding is the whole document's rather than the projection's. The same
 * goes for the concepts, whose own documents anchor every query (`./scale`).
 *
 * Pure.
 */

import {branchMembers} from './branch'
import {isTaggable, type SchemeField} from './fields'
import {conceptTextNotes, type ConceptTextNote} from './query'
import type {RunConcept} from './run'

/** The dataset's embeddings settings, as the project API returns them. */
export type EmbeddingsSettings = {
  enabled: boolean
  /** The GROQ projection, or `null` when the whole document is embedded. */
  projection: string | null
  status: 'ready' | 'updating' | 'error'
}

/** Whether two reads of the settings answered the same (#291). */
export function sameEmbeddingsSettings(
  a: EmbeddingsSettings | null,
  b: EmbeddingsSettings | null,
): boolean {
  if (a === null || b === null) return a === b
  return a.enabled === b.enabled && a.projection === b.projection && a.status === b.status
}

/**
 * How a type's documents are embedded: `projected` from the fields the
 * projection names, `unprojected` whole, as a type the projection leaves out
 * is (D19), or `unknown` with no document to test.
 */
export type Coverage = 'projected' | 'unprojected' | 'unknown'

export type ReadinessInput = {
  /** `null` when the settings couldn't be read. */
  settings: EmbeddingsSettings | null
  /** By type name, `skosConcept` included. A type missing is `unknown`. */
  coverage: ReadonlyMap<string, Coverage>
  /**
   * The names of the fields the projection outputs, for each type it names
   * (#277, `projectedFieldsFromResult`). Empty with no projection.
   */
  projectedFields: ReadonlyMap<string, readonly string[]>
  fields: readonly SchemeField[]
  /** The scheme's concepts, as a run reads them: their text, and where they sit. */
  concepts: readonly RunConcept[]
}

/**
 * Something that stops a run. A tagged type or the concepts left out of a
 * projection are among them since #290: their documents aren't embedded
 * (measured on `dev`), so they can't be matched or can't anchor a match.
 */
export type ReadinessProblem =
  | 'embeddings-off'
  | 'embeddings-updating'
  | 'embeddings-error'
  | 'no-fields'
  | 'types-not-projected'
  | 'concepts-not-projected'

/** Something a run can go on despite, which the panel says. */
export type ReadinessWarning = 'settings-unknown' | 'no-projection' | 'concepts-coverage-unknown'

/**
 * Something about one field that will cost it results, or leave it none, which
 * the panel says beside the field (#277). None stops a run.
 *
 * - **`tags-embedded`:** the projection embeds the tag field itself, so
 *   tagging changes what's embedded (D41). Each document staged then counts
 *   as edited, and the next refresh re-scores it; and its own tags feed its
 *   matches.
 * - **`branch-missing`:** no concept in the scheme carries the field's branch,
 *   so it has nothing to propose (D44), in AutoTag or in its own input.
 * - **`branch-empty`:** the branch's concept is in the scheme, with nothing
 *   beneath it: nothing to propose either.
 */
export type FieldWarning = 'tags-embedded' | 'branch-missing' | 'branch-empty'

/** One document type the scheme's terms are used on. */
export type TypeReadiness = {
  documentType: string
  documentTitle: string
  /** `unprojected` is a warning the panel shows on the type, never a block (D19). */
  coverage: Coverage
  /** The fields Auto Tag can write: on for Auto Tag, and not always read-only. */
  fields: SchemeField[]
}

export type ReadinessReport = {
  canRun: boolean
  problems: ReadinessProblem[]
  warnings: ReadinessWarning[]
  /**
   * The titles of the tagged types a projection leaves out (#290), which stop
   * a run; empty with no projection, which embeds every document whole.
   */
  notProjected: string[]
  /** In schema order; only types with a field Auto Tag can write. */
  types: TypeReadiness[]
  /** The concepts whose text will cost them results. None stops a run. */
  concepts: {id: string; prefLabel: string | null; notes: ConceptTextNote[]}[]
}

const SETTINGS_PROBLEMS: Record<EmbeddingsSettings['status'], ReadinessProblem | null> = {
  ready: null,
  updating: 'embeddings-updating',
  error: 'embeddings-error',
}

/**
 * #### Type Coverage
 * How a type's documents are embedded: with embeddings on and no projection,
 * every document is embedded whole; otherwise as the coverage probe found,
 * or `unknown` for a type it didn't test.
 */
export function typeCoverage(
  settings: EmbeddingsSettings | null,
  coverage: ReadonlyMap<string, Coverage>,
  type: string,
): Coverage {
  const wholeDocuments = settings?.enabled === true && settings.projection === null
  return wholeDocuments ? 'unprojected' : (coverage.get(type) ?? 'unknown')
}

/**
 * #### Field Warnings
 * What will cost a field its results, or leave it none (#277): see
 * {@link FieldWarning}. A type embedded whole, with no projection or one that
 * leaves it out, embeds its tag fields too, as references; its coverage
 * warning already says to add it to the projection, so it isn't repeated
 * here. The tag field is found by name among what the projection outputs, so
 * one renamed or folded into another field isn't.
 */
export function fieldWarnings(
  field: Pick<SchemeField, 'documentType' | 'field' | 'branchId'>,
  input: Pick<ReadinessInput, 'settings' | 'coverage' | 'projectedFields' | 'concepts'>,
): FieldWarning[] {
  const warnings: FieldWarning[] = []
  const projected = typeCoverage(input.settings, input.coverage, field.documentType) === 'projected'
  if (projected && input.projectedFields.get(field.documentType)?.includes(field.field)) {
    warnings.push('tags-embedded')
  }
  const {branchId} = field
  if (branchId) {
    if (!input.concepts.some((c) => c.conceptId === branchId)) warnings.push('branch-missing')
    else if (branchMembers(input.concepts, branchId).size === 0) warnings.push('branch-empty')
  }
  return warnings
}

/** #### Readiness Report: what the panel shows, from what it read. */
export function readinessReport(input: ReadinessInput): ReadinessReport {
  const problems: ReadinessProblem[] = []
  const warnings: ReadinessWarning[] = []
  const {settings} = input

  if (!settings) warnings.push('settings-unknown')
  else if (!settings.enabled) problems.push('embeddings-off')
  else {
    const problem = SETTINGS_PROBLEMS[settings.status]
    if (problem) problems.push(problem)
    if (settings.projection === null) warnings.push('no-projection')
  }

  // With embeddings on and no projection, every document is embedded whole,
  // which the one `no-projection` warning says for every type at once.
  const wholeDocuments = settings?.enabled === true && settings.projection === null
  const coverageOf = (type: string): Coverage => typeCoverage(settings, input.coverage, type)

  if (!wholeDocuments) {
    const conceptCoverage = coverageOf('skosConcept')
    if (conceptCoverage === 'unprojected') problems.push('concepts-not-projected')
    else if (conceptCoverage === 'unknown') warnings.push('concepts-coverage-unknown')
  }

  const writable = input.fields.filter(isTaggable)
  const types: TypeReadiness[] = []
  for (const field of writable) {
    let type = types.find((t) => t.documentType === field.documentType)
    if (!type) {
      type = {
        documentType: field.documentType,
        documentTitle: field.documentTitle,
        coverage: coverageOf(field.documentType),
        fields: [],
      }
      types.push(type)
    }
    type.fields.push(field)
  }
  if (types.length === 0) problems.push('no-fields')
  // A projection that leaves a tagged type out leaves its documents unembedded (#290): with no
  // projection, `unprojected` means embedded whole, and nothing is left out.
  const notProjected = wholeDocuments
    ? []
    : types.filter((t) => t.coverage === 'unprojected').map((t) => t.documentTitle)
  if (notProjected.length > 0) problems.push('types-not-projected')

  const concepts = input.concepts.flatMap((concept) => {
    const notes = conceptTextNotes(concept)
    return notes.length > 0 ? [{id: concept.id, prefLabel: concept.prefLabel ?? null, notes}] : []
  })

  return {canRun: problems.length === 0, problems, warnings, notProjected, types, concepts}
}

/** What the dataset's embeddings settings decide: reading them again may clear it (#291). */
const SETUP_PROBLEMS: ReadonlySet<ReadinessProblem> = new Set([
  'embeddings-off',
  'embeddings-updating',
  'embeddings-error',
  'types-not-projected',
  'concepts-not-projected',
])
const SETUP_WARNINGS: ReadonlySet<ReadinessWarning> = new Set([
  'settings-unknown',
  'concepts-coverage-unknown',
])

/**
 * #### Awaits Embeddings Setup
 * Whether something the dataset's embeddings settings decide stops a run, or
 * they couldn't be read (#291): embeddings off, updating or in error, a tagged
 * type or the concepts left out of the projection. The panel reads the
 * settings again when the browser tab regains focus while it does, since
 * they're changed outside Studio, with the CLI. Having no field to tag isn't
 * among them: that's a schema change, which Studio picks up itself.
 */
export function awaitsEmbeddingsSetup(report: Pick<ReadinessReport, 'problems' | 'warnings'>) {
  return (
    report.problems.some((problem) => SETUP_PROBLEMS.has(problem)) ||
    report.warnings.some((warning) => SETUP_WARNINGS.has(warning))
  )
}

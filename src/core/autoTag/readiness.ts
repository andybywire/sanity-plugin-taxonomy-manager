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
 *   its documents in an ordinary query: a covered type returns its fields, a
 *   type the projection leaves out returns `{}` (measured on `autotag`,
 *   2026-12-07). With no projection, every document is embedded whole.
 * - **The fields** bound to the scheme (`./fields`), and **the concepts' text**
 *   (`./query`).
 *
 * The concepts have to be embedded, since every query reads its concept's own
 * document as its self-match (`./scale`). A type the projection leaves out
 * can't be selected, and shows why.
 *
 * Pure.
 */

import type {SchemeField} from './fields'
import {conceptTextNotes, type ConceptText, type ConceptTextNote} from './query'

/** The dataset's embeddings settings, as the project API returns them. */
export type EmbeddingsSettings = {
  enabled: boolean
  /** The GROQ projection, or `null` when the whole document is embedded. */
  projection: string | null
  status: 'ready' | 'updating' | 'error'
}

/** Whether a type's documents are embedded. */
export type Coverage = 'embedded' | 'not-embedded' | 'unknown'

export type ReadinessInput = {
  /** `null` when the settings couldn't be read. */
  settings: EmbeddingsSettings | null
  /** By type name, `skosConcept` included. A type missing is `unknown`. */
  coverage: ReadonlyMap<string, Coverage>
  fields: readonly SchemeField[]
  concepts: readonly (ConceptText & {id: string})[]
}

/** Something that stops a run. */
export type ReadinessProblem =
  | 'embeddings-off'
  | 'embeddings-updating'
  | 'embeddings-error'
  | 'concepts-not-embedded'
  | 'no-fields'

/** Something a run can go on despite, which the panel says. */
export type ReadinessWarning = 'settings-unknown' | 'no-projection' | 'concepts-coverage-unknown'

/** One document type the scheme's terms are used on. */
export type TypeReadiness = {
  documentType: string
  documentTitle: string
  coverage: Coverage
  /** The fields Auto Tag can write: on for Auto Tag, and not always read-only. */
  fields: SchemeField[]
  /** False when the projection leaves the type out. */
  selectable: boolean
}

export type ReadinessReport = {
  canRun: boolean
  problems: ReadinessProblem[]
  warnings: ReadinessWarning[]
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

  // With embeddings on and no projection, every document is embedded whole.
  const wholeDocuments = settings?.enabled === true && settings.projection === null
  const coverageOf = (type: string): Coverage =>
    wholeDocuments ? 'embedded' : (input.coverage.get(type) ?? 'unknown')

  const conceptCoverage = coverageOf('skosConcept')
  if (conceptCoverage === 'not-embedded') problems.push('concepts-not-embedded')
  else if (conceptCoverage === 'unknown') warnings.push('concepts-coverage-unknown')

  const writable = input.fields.filter((field) => field.autoTag && field.readOnly !== true)
  const types: TypeReadiness[] = []
  for (const field of writable) {
    let type = types.find((t) => t.documentType === field.documentType)
    if (!type) {
      const coverage = coverageOf(field.documentType)
      type = {
        documentType: field.documentType,
        documentTitle: field.documentTitle,
        coverage,
        fields: [],
        selectable: coverage !== 'not-embedded',
      }
      types.push(type)
    }
    type.fields.push(field)
  }
  if (!types.some((type) => type.selectable)) problems.push('no-fields')

  const concepts = input.concepts.flatMap((concept) => {
    const notes = conceptTextNotes(concept)
    return notes.length > 0 ? [{id: concept.id, prefLabel: concept.prefLabel ?? null, notes}] : []
  })

  return {canRun: problems.length === 0, problems, warnings, types, concepts}
}

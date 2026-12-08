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
 *
 * **Coverage warns; it never blocks** (D19, Andy, 2026-12-07). Two searches
 * found a type the projection leaves out still embedded, whole, against
 * Sanity's documentation. So such a type can be tagged, and the panel says its
 * embedding is the whole document's rather than the projection's. The same
 * goes for the concepts, whose own documents anchor every query (`./scale`).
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
  fields: readonly SchemeField[]
  concepts: readonly (ConceptText & {id: string})[]
}

/** Something that stops a run. */
export type ReadinessProblem =
  'embeddings-off' | 'embeddings-updating' | 'embeddings-error' | 'no-fields'

/** Something a run can go on despite, which the panel says. */
export type ReadinessWarning =
  'settings-unknown' | 'no-projection' | 'concepts-not-projected' | 'concepts-coverage-unknown'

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
    if (conceptCoverage === 'unprojected') warnings.push('concepts-not-projected')
    else if (conceptCoverage === 'unknown') warnings.push('concepts-coverage-unknown')
  }

  const writable = input.fields.filter((field) => field.autoTag && field.readOnly !== true)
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

  const concepts = input.concepts.flatMap((concept) => {
    const notes = conceptTextNotes(concept)
    return notes.length > 0 ? [{id: concept.id, prefLabel: concept.prefLabel ?? null, notes}] : []
  })

  return {canRun: problems.length === 0, problems, warnings, types, concepts}
}

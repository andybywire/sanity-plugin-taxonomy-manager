/**
 * #### Run Queries
 * What a scheme run reads before it plans (`./run`), as GROQ and as the
 * engine's inputs: the scheme's concepts, and the documents in scope. Both are
 * ordinary queries, never semantic ones, so reading them costs no search.
 *
 * The documents' fingerprints are of exactly what the index embeds: the
 * dataset's projection, applied to each document in the same query
 * (`@{…}`, measured on `autotag`, 2026-12-07), or with no projection the whole
 * document, less its system fields and the tag fields being written, so tagging
 * a document doesn't make it look changed (D3). A document the projection
 * leaves out is embedded whole too (D19), so it's read again whole and
 * fingerprinted the same way (#278): the projection's own output for it is
 * `{}`, the same for every such document, so an edit to one was never noticed.
 *
 * Pure.
 */

import {getPublishedId, type DocumentId} from '@sanity/id-utils'

import type {HierarchyFieldKind} from '../hierarchyField'

import {chunkContent} from './chunks'
import {isObjectProjection} from './coverage'
import {documentFingerprint} from './fingerprint'
import {QUERY_FIELDS} from './query'
import type {ReadOnlyChecks} from './readOnly'
import type {RunConcept, RunDocument} from './run'

/**
 * The scheme's concepts: their ids in the scheme's order, which are top
 * concepts, and each concept's text and broader concepts. `$scheme` is the
 * scheme document's published id.
 */
export const SCHEME_CONCEPTS_QUERY = `*[_type == "skosConceptScheme" && _id == $scheme][0]{
  "top": coalesce(topConcepts[]._ref, []),
  "ids": coalesce(topConcepts[]._ref, []) + coalesce(concepts[]._ref, []),
  "concepts": *[_type == "skosConcept" && _id in coalesce(^.topConcepts[]._ref, []) + coalesce(^.concepts[]._ref, [])]{
    _id, conceptId, ${QUERY_FIELDS.join(', ')}, "broader": coalesce(broader[]._ref, [])
  }
}`

/** What {@link SCHEME_CONCEPTS_QUERY} answers. */
export type SchemeConceptsResult = {
  top: string[]
  ids: string[]
  concepts: {
    _id: string
    conceptId?: string | null
    prefLabel: string
    definition?: string | null
    example?: string | null
    broader: string[]
  }[]
} | null

/**
 * #### Run Concepts From
 * The engine's concepts, in the scheme's order. A broader concept outside the
 * scheme isn't part of its hierarchy, so it's left out, and whether a concept
 * has narrower concepts is read from the others' broader concepts.
 */
export function runConceptsFrom(result: SchemeConceptsResult): RunConcept[] {
  if (!result) return []
  const order = new Map(result.ids.map((id, i) => [id, i]))
  const inScheme = new Set(result.ids)
  const top = new Set(result.top)
  const broaderOf = new Map(
    result.concepts.map((c) => [c._id, c.broader.filter((id) => inScheme.has(id))]),
  )
  const narrowed = new Set([...broaderOf.values()].flat())
  return [...result.concepts]
    .sort((a, b) => (order.get(a._id) ?? 0) - (order.get(b._id) ?? 0))
    .map(({_id, broader: _broader, ...text}) => ({
      id: _id,
      ...text,
      top: top.has(_id),
      hasNarrower: narrowed.has(_id),
      broader: broaderOf.get(_id) ?? [],
    }))
}

/** One field a run tags, on one document type, with what Auto Tag needs to read it. */
export type RunFieldSpec = {
  documentType: string
  /** A top-level field's name. */
  field: string
  /** A single reference or an array of them: how staging writes it. */
  kind: HierarchyFieldKind
  limit: number | null
  /** The fields its documents' text is chunked from (`./fieldOptions`). */
  contentFields: readonly string[]
  /**
   * The `readOnly` functions to check per document when staging: the field's
   * and its document type's (`./readOnly`). Absent when neither is a function.
   */
  readOnly?: ReadOnlyChecks
  /** The branch its filter names, when it has one (#256). */
  branchId?: string
  /**
   * Its document type publishes on edit (`liveEdit`): staging to drafts skips
   * it, since a draft can't hold its changes (#271). Absent otherwise.
   */
  liveEdit?: true
}

/** A top-level field name: safe to write into a query. */
const FIELD_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)]
}

/** A field name, checked before it's written into a query. @throws Error for anything else */
export function checkedField(name: string): string {
  if (!FIELD_NAME.test(name)) {
    throw new Error(`[autoTag] "${name}" is not a top-level field name a run can read`)
  }
  return name
}

/**
 * #### Run Documents Query
 * One query for every document of the types in scope: when it was created and
 * last updated, each one's tag fields, its content fields, and what the index
 * embeds of it. The dates are for ordering (#297, D76): the Staging Preview's
 * rows, and staging's batches. Titles aren't read here: each type's preview
 * decides its own, so the panel takes them from Studio's preview store.
 *
 * @param ids - only these documents, by published id: one scored from its
 *   input (D96)
 * @throws Error for a field name that isn't a plain top-level name, or a
 *   projection that isn't one object projection, rather than write either
 *   into the query
 */
export function runDocumentsQuery(
  specs: readonly RunFieldSpec[],
  projection: string | null,
  ids?: readonly string[],
): {query: string; params: {types: string[]; ids?: string[]}} {
  const fields = unique(specs.map((s) => checkedField(s.field)))
  const content = unique(specs.flatMap((s) => s.contentFields.map(checkedField)))
  if (projection !== null && !isObjectProjection(projection)) {
    throw new Error('[autoTag] the embeddings projection is not an object projection')
  }
  const object = (names: string[]) => `{${names.map((n) => `"${n}": ${n}`).join(', ')}}`
  const embedded = projection === null ? '@' : `@${projection.trim()}`
  return {
    query:
      `*[_type in $types${ids ? ' && _id in $ids' : ''}] | order(_id) {_id, _type, _createdAt, _updatedAt, ` +
      `"fields": ${object(fields)}, "content": ${object(content)}, "embedded": ${embedded}}`,
    params: {types: unique(specs.map((s) => s.documentType)), ...(ids ? {ids: [...ids]} : {})},
  }
}

/** One row of {@link runDocumentsQuery}'s answer. */
export type RunDocumentRow = {
  _id: string
  _type: string
  _createdAt?: string
  _updatedAt?: string
  fields: Record<string, unknown>
  content: Record<string, unknown>
  embedded: unknown
}

/**
 * #### Left Out By Projection
 * The documents whose projection output came back empty: those the projection
 * leaves out, which Sanity embeds whole (D19, #278). They're read again whole
 * ({@link WHOLE_DOCUMENTS_QUERY}). GROQ can't tell an empty object in the query
 * itself: `{} == {}` is `false` (measured, 2026-12-18). With no projection,
 * every document was read whole already.
 */
export function leftOutByProjection(
  rows: readonly Pick<RunDocumentRow, '_id' | 'embedded'>[],
  projection: string | null,
): string[] {
  if (projection === null) return []
  const isEmpty = (value: unknown) =>
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0
  return rows.filter((row) => isEmpty(row.embedded)).map((row) => row._id)
}

/**
 * The documents a projection leaves out, read whole, by published id, under
 * the same perspective as the run's documents (#278).
 */
export const WHOLE_DOCUMENTS_QUERY = '*[_id in $ids]'

/** A field's terms, by published id: one reference, or an array of them. */
export function termIds(value: unknown): string[] {
  const refs = Array.isArray(value) ? value : value ? [value] : []
  return refs.flatMap((item) => {
    const ref = (item as {_ref?: unknown} | null)?._ref
    return typeof ref === 'string' ? [getPublishedId(ref as DocumentId)] : []
  })
}

/**
 * Whether what the index embeds of a document holds any text: words, or a
 * number, at any depth. Its system fields and a switch left as it opened aren't.
 */
function holdsText(value: unknown, omit: readonly string[] = []): boolean {
  if (typeof value === 'string') return value.trim() !== ''
  if (typeof value === 'number') return true
  if (Array.isArray(value)) return value.some((item) => holdsText(item))
  if (value === null || typeof value !== 'object') return false
  return Object.entries(value).some(
    ([key, held]) => !key.startsWith('_') && !omit.includes(key) && holdsText(held),
  )
}

/**
 * #### Run Documents From
 * The engine's documents. Each gets its fields' terms and limits, its text
 * chunked from its content fields (each read once, in the order its fields
 * name them), and its fingerprint. A document of a type no spec names is
 * skipped, and one with no text is marked `blank` (D118).
 *
 * @param whole - the documents the projection left out, read whole, by id
 *   ({@link leftOutByProjection}): each is fingerprinted as with no projection
 */
export function runDocumentsFrom(
  rows: readonly RunDocumentRow[],
  specs: readonly RunFieldSpec[],
  projection: string | null,
  whole: ReadonlyMap<string, unknown> = new Map(),
): RunDocument[] {
  const specsByType = new Map<string, RunFieldSpec[]>()
  for (const spec of specs) {
    const list = specsByType.get(spec.documentType)
    if (list) list.push(spec)
    else specsByType.set(spec.documentType, [spec])
  }
  return rows.flatMap((row): RunDocument[] => {
    const typeSpecs = specsByType.get(row._type)
    if (!typeSpecs) return []
    const contentFields = unique(typeSpecs.flatMap((s) => s.contentFields))
    const tagFields = typeSpecs.map((s) => s.field)
    const chunks = chunkContent(contentFields.map((field) => row.content?.[field]))
    // One the projection leaves out is embedded whole, as it's fingerprinted.
    const embedded = whole.has(row._id) ? whole.get(row._id) : row.embedded
    const blank = chunks.length === 0 && !holdsText(embedded, tagFields)
    return [
      {
        id: row._id,
        type: row._type,
        ...(typeof row._createdAt === 'string' ? {createdAt: row._createdAt} : {}),
        ...(typeof row._updatedAt === 'string' ? {updatedAt: row._updatedAt} : {}),
        fingerprint:
          projection === null
            ? documentFingerprint(row.embedded, tagFields)
            : whole.has(row._id)
              ? documentFingerprint(whole.get(row._id), tagFields)
              : documentFingerprint(row.embedded),
        chunks,
        ...(blank ? {blank: true as const} : {}),
        fields: typeSpecs.map((s) => ({
          field: s.field,
          existing: termIds(row.fields?.[s.field]),
          limit: s.limit,
          ...(s.branchId ? {branchId: s.branchId} : {}),
        })),
      },
    ]
  })
}

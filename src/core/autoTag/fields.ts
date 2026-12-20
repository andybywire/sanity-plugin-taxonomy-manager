/**
 * #### Scheme Fields
 * Where a scheme's terms are used: the document types with a field bound to
 * the scheme, found by walking the schema (D4 in `session-1-decisions.md`).
 *
 * A field is bound when its `schemeFilter()` or `branchFilter()` names the
 * scheme, read from the options the filter carries (`./fieldOptions`). A field
 * with any other filter, or none, is not one Auto Tag can know about. The walk
 * covers top-level fields of document types; fields nested in objects or
 * arrays wait for later (D4).
 *
 * Pure.
 */

import type {StagingTarget} from './target'
import {
  hierarchyFieldFilter,
  hierarchyFieldKind,
  type HierarchyFieldKind,
  type HierarchyFieldSchemaType,
} from '../hierarchyField'

import {readFilterOptions, type AutoTagFieldConfig} from './fieldOptions'
import {readOnlyOf, type ReadOnlyChecks} from './readOnly'
import {readRuleMax} from './ruleMax'

/** A field as a compiled schema holds it: what the walk reads of one. */
export type SchemaFieldLike = {
  name: string
  type: HierarchyFieldSchemaType & {
    name?: string
    title?: string
    validation?: unknown
    readOnly?: unknown
  }
}

/** A schema type as `useSchema().get()` gives it: what the walk reads of one. */
export type SchemaTypeLike = {
  name: string
  title?: string
  jsonType?: string
  type?: {name?: string}
  /** A document type's own `readOnly`, which Studio applies to every field in it. */
  readOnly?: unknown
  /** The type publishes on edit, with no draft (#271). */
  liveEdit?: unknown
  fields?: readonly SchemaFieldLike[]
}

/** A field bound to the scheme, and what Auto Tag needs to know about it. */
export type SchemeField = {
  documentType: string
  documentTitle: string
  /** The field's name, its path in the document. */
  field: string
  fieldTitle: string
  kind: HierarchyFieldKind
  schemeId: string
  branchId: string | null
  /** `null` when Auto Tag is off for the field. */
  autoTag: AutoTagFieldConfig | null
  /** From `Rule.max` for an array; 1 for a single reference; `null` when none is set or readable. */
  limit: number | null
  /**
   * The field's `readOnly` with its document type's folded in (`./readOnly`):
   * `true` when either is always read-only, `conditional` when either is a
   * function, decided per document when staging.
   */
  readOnly: boolean | 'conditional'
  /** The functions to check when `readOnly` is `conditional`. */
  readOnlyChecks?: ReadOnlyChecks
  /**
   * Its document type publishes on edit (`liveEdit`), so a draft can't hold a
   * change to it: staging to drafts skips it (#271). Absent otherwise.
   */
  liveEdit?: true
}

/**
 * #### Is Taggable
 * Whether Auto Tag can tag a field: it's on for the field, and the field isn't
 * always read-only. A field whose `readOnly` is a function is decided per
 * document when staging (D30).
 */
export function isTaggable(field: SchemeField): boolean {
  return field.autoTag !== null && field.readOnly !== true
}

/**
 * #### Can Stage
 * Whether a field can be chosen to stage (D85): AutoTag can tag it, and its
 * type doesn't publish on edit where staging goes to drafts, since a draft
 * can't hold its changes (D54). While where staging goes is being read, it
 * counts.
 */
export function canStage(field: SchemeField, target: StagingTarget | null): boolean {
  return isTaggable(field) && !(field.liveEdit && target === 'drafts')
}

/** The plugin's own types, whose fields hold the scheme's structure, not its tags. */
const PLUGIN_TYPES = new Set(['skosConcept', 'skosConceptScheme'])

const isDocumentType = (type: SchemaTypeLike) => type.type?.name === 'document'

/**
 * #### Scheme Fields
 * Every top-level field of a document type bound to the scheme with this
 * `schemeId`, in schema order. Fields with Auto Tag off are listed too, so the
 * panel can say why one isn't offered.
 */
export function schemeFields(types: readonly SchemaTypeLike[], schemeId: string): SchemeField[] {
  return types
    .filter((type) => isDocumentType(type) && !PLUGIN_TYPES.has(type.name))
    .flatMap((type) =>
      (type.fields ?? []).flatMap((field): SchemeField[] => {
        const options = readFilterOptions(hierarchyFieldFilter(field.type))
        if (!options || options.schemeId !== schemeId) return []
        const kind = hierarchyFieldKind(field.type)
        const {readOnly, checks} = readOnlyOf(type.readOnly, field.type.readOnly)
        return [
          {
            documentType: type.name,
            documentTitle: type.title ?? type.name,
            field: field.name,
            fieldTitle: field.type.title ?? field.name,
            kind,
            schemeId: options.schemeId,
            branchId: options.branchId,
            autoTag: options.autoTag,
            limit: kind === 'reference' ? 1 : readRuleMax(field.type.validation),
            readOnly,
            ...(checks ? {readOnlyChecks: checks} : {}),
            ...(type.liveEdit === true ? {liveEdit: true as const} : {}),
          },
        ]
      }),
    )
}

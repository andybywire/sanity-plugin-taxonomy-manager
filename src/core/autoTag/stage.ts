/**
 * #### Stage
 * Staging a scheme run's tags to a Release (D7, D27), or, where releases
 * aren't available, to each document's draft (#271, D53): what changes, the
 * seed each document's version starts from, the fields' new values, and the
 * Actions API actions that write them.
 *
 * - **The seed** is the document's version in the release if it already has
 *   one, otherwise its draft, otherwise the published document (D7). The
 *   plugin's own structural edits seed from published (ADR 0008); a tagging
 *   pass keeps an editor's work in progress instead.
 * - **The version is copied, not held.** `version.create` takes the seed's id
 *   as `baseId`, guarded by its revision, and a `document.edit` on the version
 *   in the same request sets the tag fields. A document already in the release
 *   gets the edit alone, which is what makes staging again safe.
 * - **One request per document** (D27), so each lands whole or not at all.
 *
 * Pure.
 */

import {DocumentId, getDraftId, getPublishedId, getVersionId} from '@sanity/id-utils'

import type {HierarchyFieldKind} from '../hierarchyField'
import {conceptReferenceStrength} from '../ids'

import type {ConceptRecord} from './records'
import type {RunSelection} from './run'
import {checkedField, type RunFieldSpec} from './runQueries'

/** One field's change: the concepts to add, and the ones to take off. */
export type FieldChange = {field: string; add: string[]; remove: string[]}

/** What applying an outcome changes on one document, by published id. */
export type DocumentChange = {document: string; fields: FieldChange[]}

/** A version of a document, as staging reads it: its identity, and its tag fields. */
export type SeedDocument = {_id: string; _rev: string; _type: string; [field: string]: unknown}

/** An Actions API action, as `client.request` sends it. */
export type StagingAction = {actionType: string; [key: string]: unknown}

/**
 * #### Tag Changes
 * Per document, the fields that change under the chosen selection: one
 * combination of the staging choices. Documents and fields that don't change
 * are left out.
 */
export function tagChanges(selection: RunSelection): DocumentChange[] {
  const changes: DocumentChange[] = []
  for (const [document, plans] of selection) {
    const fields: FieldChange[] = []
    for (const [field, plan] of plans) {
      const add = plan.tags.filter((t) => t.status === 'added').map((t) => t.concept)
      const remove = plan.removed.map((r) => r.concept)
      if (add.length + remove.length > 0) fields.push({field, add, remove})
    }
    if (fields.length > 0) changes.push({document, fields})
  }
  return changes
}

/**
 * #### Seed For
 * The version a document's staged version starts from, and whether it's
 * already in the release. `null` for a document with no version at all.
 *
 * @param found - the versions read, by id
 */
export function seedFor(
  document: string,
  release: string,
  found: ReadonlyMap<string, SeedDocument>,
): {seed: SeedDocument; inRelease: boolean} | null {
  const id = DocumentId(document)
  const version = found.get(getVersionId(id, release))
  if (version) return {seed: version, inRelease: true}
  const base = found.get(getDraftId(id)) ?? found.get(document)
  return base ? {seed: base, inRelease: false} : null
}

const refOf = (item: unknown): string | null => {
  const ref = (item as {_ref?: unknown} | null)?._ref
  return typeof ref === 'string' ? getPublishedId(DocumentId(ref)) : null
}

/**
 * #### Tagged Concepts
 * The concepts a tag field's value holds, by published id, in order: an
 * array's, or a single reference's.
 */
export function taggedConcepts(value: unknown): string[] {
  const items: unknown[] = Array.isArray(value) ? value : [value]
  return items.map(refOf).filter((concept) => concept !== null)
}

/** What staging needs to know beyond the change. */
export type StagingContext = {
  /** The concepts with a published version, by id: the others are referenced weakly. */
  published: ReadonlySet<string>
  /** A new array item key. */
  newKey: () => string
}

function reference(concept: string, context: StagingContext) {
  const original = context.published.has(concept) ? concept : getDraftId(DocumentId(concept))
  return {_type: 'reference', _ref: concept, ...conceptReferenceStrength(original)}
}

/**
 * #### Staged Field Value
 * A field's value after the change, from its value in the seed. In an array,
 * the items for concepts that stay are kept as they are, keys and strength
 * included; removed concepts drop out; added ones are appended, once. A
 * single-reference field takes its added concept, or `null` to be cleared
 * when its concept is only removed.
 */
export function stagedFieldValue(
  current: unknown,
  change: FieldChange,
  kind: HierarchyFieldKind,
  context: StagingContext,
): unknown {
  const remove = new Set(change.remove)
  if (kind === 'reference') {
    if (change.add.length > 0) return reference(change.add[0], context)
    const held = refOf(current)
    return held !== null && remove.has(held) ? null : (current ?? null)
  }
  const items = Array.isArray(current) ? current : []
  const kept = items.filter((item) => {
    const held = refOf(item)
    return held === null || !remove.has(held)
  })
  const present = new Set(kept.map(refOf))
  const added = change.add
    .filter((concept) => !present.has(concept))
    .map((concept) => ({...reference(concept, context), _key: context.newKey()}))
  return [...kept, ...added]
}

/**
 * The patch that sets a document's changed fields, from the seed's values:
 * `set` for a field with a value, `unset` for one cleared.
 *
 * @throws Error for a field the seed's type doesn't bind to the scheme, rather
 *   than write it blind
 */
function stagedPatch(
  seed: SeedDocument,
  change: DocumentChange,
  kindOf: (type: string, field: string) => HierarchyFieldKind | null,
  context: StagingContext,
): {set?: Record<string, unknown>; unset?: string[]} {
  const set: Record<string, unknown> = {}
  const unset: string[] = []
  for (const fieldChange of change.fields) {
    const kind = kindOf(seed._type, fieldChange.field)
    if (!kind) {
      throw new Error(
        `[autoTag] "${fieldChange.field}" isn't a field ${seed._type} binds to the scheme`,
      )
    }
    const value = stagedFieldValue(seed[fieldChange.field], fieldChange, kind, context)
    if (value === null) unset.push(fieldChange.field)
    else set[fieldChange.field] = value
  }
  return {
    ...(Object.keys(set).length > 0 ? {set} : {}),
    ...(unset.length > 0 ? {unset} : {}),
  }
}

/**
 * #### Staging Actions
 * One document's request: `version.create` from the seed, unless the document
 * is already in the release, then the `document.edit` that sets its fields.
 *
 * @param kindOf - a field's kind on a document type, or `null` when the type
 *   doesn't bind that field to the scheme
 * @throws Error for a field the seed's type doesn't bind to the scheme, rather
 *   than write it blind
 */
export function stagingActions(
  params: {
    release: string
    seed: SeedDocument
    inRelease: boolean
    change: DocumentChange
    kindOf: (type: string, field: string) => HierarchyFieldKind | null
  } & StagingContext,
): StagingAction[] {
  const {release, seed, inRelease, change, kindOf} = params
  const publishedId = change.document
  const versionId = getVersionId(DocumentId(publishedId), release)
  const edit: StagingAction = {
    actionType: 'sanity.action.document.edit',
    publishedId,
    versionId,
    patch: stagedPatch(seed, change, kindOf, params),
  }
  if (inRelease) return [edit]
  return [
    {
      actionType: 'sanity.action.document.version.create',
      publishedId,
      versionId,
      baseId: seed._id,
      ifBaseRevisionId: seed._rev,
    },
    edit,
  ]
}

/**
 * #### Draft Seed For
 * Where releases aren't available (#271, D53): the version a document's
 * draft edit works from, its draft, or its published document when it has
 * none, and whether it had a draft. `null` for a document with no version.
 *
 * @param found - the versions read, by id (`draftSeedIds`)
 */
export function draftSeedFor(
  document: string,
  found: ReadonlyMap<string, SeedDocument>,
): {seed: SeedDocument; hasDraft: boolean} | null {
  const draft = found.get(getDraftId(DocumentId(document)))
  if (draft) return {seed: draft, hasDraft: true}
  const published = found.get(document)
  return published ? {seed: published, hasDraft: false} : null
}

/** #### Draft Seed Ids: every version a draft edit could work from, published and draft. */
export function draftSeedIds(changes: readonly DocumentChange[]): string[] {
  return changes.flatMap(({document}) => [document, getDraftId(DocumentId(document))])
}

/**
 * #### Draft Actions
 * One document's request where releases aren't available (#271, D53): a
 * `document.edit` on its draft, setting the changed fields from the seed's
 * values. The Actions API makes the draft from the published document when
 * there's none, as Studio's form does.
 *
 * @throws Error for a field the seed's type doesn't bind to the scheme
 */
export function draftActions(
  params: {
    seed: SeedDocument
    change: DocumentChange
    kindOf: (type: string, field: string) => HierarchyFieldKind | null
  } & StagingContext,
): StagingAction[] {
  const {seed, change, kindOf} = params
  return [
    {
      actionType: 'sanity.action.document.edit',
      draftId: getDraftId(DocumentId(change.document)),
      publishedId: change.document,
      patch: stagedPatch(seed, change, kindOf, params),
    },
  ]
}

/**
 * #### Live Edit Types
 * The document types that publish on edit (`liveEdit`), which a draft can't
 * hold: staging to drafts skips their documents (#271, D53).
 */
export function liveEditTypes(specs: readonly RunFieldSpec[]): Set<string> {
  return new Set(specs.filter((s) => s.liveEdit).map((s) => s.documentType))
}

/**
 * #### Release Create Action
 * A new release, in its own request: release and document actions can't share
 * one. Its type is left undecided, for the user to schedule or publish.
 */
export function releaseCreateAction(id: string, title: string): StagingAction {
  return {
    actionType: 'sanity.action.release.create',
    releaseId: id,
    metadata: {title, releaseType: 'undecided'},
  }
}

/**
 * #### Seed Ids
 * Every version a document's seed could be: published, draft, and its version
 * in the release. Read together, under `raw`.
 */
export function seedIds(changes: readonly DocumentChange[], release: string): string[] {
  return changes.flatMap(({document}) => {
    const id = DocumentId(document)
    return [document, getDraftId(id), getVersionId(id, release)]
  })
}

/**
 * #### Staging Seeds Query
 * The seeds' identity, revision and tag fields, each field once. When a field
 * being staged, or its document type, has a `readOnly` function, the seeds are
 * read whole: the function may read any field of the document, as Studio's
 * form gives it the whole document (D35).
 *
 * @throws Error for a field name that isn't a plain top-level name
 */
export function stagingSeedsQuery(specs: readonly RunFieldSpec[]): string {
  const query = taggedVersionsQuery(specs.map((s) => s.field))
  return specs.some((s) => s.readOnly) ? '*[_id in $ids]' : query
}

/**
 * #### Staging Group Query
 * What staging reads just before it writes a group of documents (D115): their
 * seeds, by `$ids` ({@link stagingSeedsQuery}), and what the concepts' records
 * hold of these documents' marks, by `$records` and `$documents`, so a pin or a
 * block set since the plan counts.
 */
export function stagingGroupQuery(specs: readonly RunFieldSpec[]): string {
  return (
    `{"seeds": ${stagingSeedsQuery(specs)}, ` +
    '"marked": *[_id in $records]{concept, "marks": coalesce(marks[doc in $documents], [])}}'
  )
}

/** What {@link stagingGroupQuery} answers. */
export type StagingGroup = {
  seeds: SeedDocument[]
  marked: Pick<ConceptRecord, 'concept' | 'marks'>[]
}

/**
 * #### Tagged Versions Query
 * Versions' identity, revision and the named tag fields, each field once.
 *
 * @throws Error for a field name that isn't a plain top-level name
 */
export function taggedVersionsQuery(fields: readonly string[]): string {
  const checked = [...new Set(fields.map((field) => checkedField(field)))]
  return `*[_id in $ids]{_id, _rev, _type, ${checked.map((f) => `"${f}": ${f}`).join(', ')}}`
}

/** #### Field Kinds: a field's kind on a document type, or `null` when the type doesn't bind it. */
export function fieldKinds(
  specs: readonly RunFieldSpec[],
): (type: string, field: string) => HierarchyFieldKind | null {
  const kinds = new Map(specs.map((s) => [`${s.documentType}\u0000${s.field}`, s.kind]))
  return (type, field) => kinds.get(`${type}\u0000${field}`) ?? null
}

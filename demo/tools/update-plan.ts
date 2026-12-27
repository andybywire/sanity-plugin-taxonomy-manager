import {isDeepStrictEqual} from 'node:util'

import type {ImportDocument} from './manifest.ts'
import {publishedId} from './reset.ts'

/** A stored document, or a draft or release version of one. */
export type StoredDocument = {_id: string; _type: string; _rev: string; [field: string]: unknown}

/** One document's change: the fields it sets, and what each held before, `null` for none. */
export type Change = {
  id: string
  /** The revision the change was worked out from. A later one refuses it. */
  rev: string
  set: Record<string, unknown>
  before: Record<string, unknown>
}

export type UpdatePlan = {changes: Change[]; problems: string[]}

/** What Sanity keeps on a document itself. */
const OWN = new Set(['_id', '_type', '_rev', '_createdAt', '_updatedAt'])

const isEmpty = (value: unknown) =>
  value === undefined || value === null || (Array.isArray(value) && value.length === 0)
/** What an entry says, whatever its key: a reference by what it refers to. */
const said = (entry: unknown) =>
  typeof entry === 'object' && entry !== null && '_ref' in entry ? entry._ref : entry
const entries = (value: unknown) => (Array.isArray(value) ? value : [value]).map(said)

/**
 * #### Plan Update
 * The changes that bring stored documents up to their package's files, in the named fields alone.
 * **It only adds.** It's for documents nobody has touched since the import, so it reports, and
 * the caller must stop on, anything that says otherwise:
 *
 * - a document that isn't there, or has a draft or a release version, which would later undo it
 * - any other field that isn't what the files say
 * - a named field holding something the files don't, which someone may have chosen
 *
 * @param wanted - the documents as the package's files have them
 * @param fields - the fields to bring up to date, by document type
 */
export function planUpdate(
  wanted: readonly ImportDocument[],
  stored: readonly StoredDocument[],
  fields: Readonly<Record<string, readonly string[]>>,
): UpdatePlan {
  const problems: string[] = []
  const byId = new Map(stored.map((document) => [document._id, document]))
  const ids = new Set(wanted.map(({_id}) => _id))
  for (const {_id} of stored)
    if (_id !== publishedId(_id) && ids.has(publishedId(_id)))
      problems.push(`${publishedId(_id)} has an unpublished copy, ${_id}`)

  const changes = wanted.flatMap((document): Change[] => {
    const {_id, _type} = document
    const held = byId.get(_id)
    const named = fields[_type]
    if (!named) throw new Error(`no fields to update are named for ${_type}`)
    if (!held) {
      problems.push(`${_id} isn't in the dataset`)
      return []
    }
    for (const field of new Set([...Object.keys(document), ...Object.keys(held)]))
      if (!OWN.has(field) && !named.includes(field))
        if (!isDeepStrictEqual(document[field], held[field]))
          problems.push(`${_id}: ${field} isn't as it was imported`)
    if (held._type !== _type) problems.push(`${_id} is a ${held._type}, not a ${_type}`)

    const set: Change['set'] = {}
    const before: Change['before'] = {}
    for (const field of named) {
      const [value, holds] = [document[field], held[field]]
      if (isEmpty(value) && isEmpty(holds)) continue
      const extra = isEmpty(holds)
        ? []
        : entries(holds).filter((entry) => isEmpty(value) || !entries(value).includes(entry))
      if (extra.length > 0) {
        problems.push(`${_id}: ${field} holds ${extra.join(', ')}, which the files don't`)
        continue
      }
      if (isDeepStrictEqual(entries(value), isEmpty(holds) ? [] : entries(holds))) continue
      set[field] = value
      before[field] = holds ?? null
    }
    return Object.keys(set).length > 0 ? [{id: _id, rev: held._rev, set, before}] : []
  })
  return {changes, problems}
}

/**
 * #### Plan Undo
 * The changes that put back what an update replaced. A field that no longer holds what the update
 * set has been edited since, so it's reported rather than undone.
 */
export function planUndo(made: readonly Change[], stored: readonly StoredDocument[]): UpdatePlan {
  const problems: string[] = []
  const byId = new Map(stored.map((document) => [document._id, document]))
  const changes = made.flatMap(({id, set, before}): Change[] => {
    const held = byId.get(id)
    if (!held) {
      problems.push(`${id} isn't in the dataset`)
      return []
    }
    const edited = Object.keys(set).filter(
      (field) => !isDeepStrictEqual(held[field] ?? null, set[field]),
    )
    if (edited.length > 0) {
      problems.push(`${id}: ${edited.join(', ')} changed since the update`)
      return []
    }
    return [{id, rev: held._rev, set: before, before: set}]
  })
  return {changes, problems}
}

/** #### Patch Of: a change as Sanity's patch, refused if the document has changed since. */
export function patchOf({id, rev, set}: Change) {
  const fields = Object.entries(set)
  const filled = Object.fromEntries(fields.filter(([, value]) => value !== null))
  const emptied = fields.filter(([, value]) => value === null).map(([field]) => field)
  return {
    patch: {
      id,
      ifRevisionID: rev,
      ...(Object.keys(filled).length > 0 ? {set: filled} : {}),
      ...(emptied.length > 0 ? {unset: emptied} : {}),
    },
  }
}

export type TagField = {
  /** The field, which the front matter's key is named for. */
  name: string
  /** The most tags it takes, or `one` for a field that holds a reference and not a list. */
  max: number | 'one'
}

/**
 * #### Tag Values
 * The tags a document was written to have, as its fields hold them, within each field's limit.
 * What doesn't fit is left out and reported.
 *
 * @param concepts - each concept's document id and identifier, by label
 */
export function tagValues(
  where: string,
  intent: Readonly<Record<string, readonly string[]>>,
  fields: readonly TagField[],
  concepts: ReadonlyMap<string, {id: string; conceptId: string}>,
): {values: Record<string, unknown>; left: string[]} {
  const left: string[] = []
  const values: Record<string, unknown> = {}
  for (const {name, max} of fields) {
    const labels = [...new Set(intent[name] ?? [])]
    const known = labels.filter((label) => concepts.has(label))
    for (const label of labels)
      if (!concepts.has(label)) left.push(`${where}: ${name} "${label}" isn't a concept`)
    const most = max === 'one' ? 1 : max
    for (const label of known.slice(most))
      left.push(`${where}: ${name} "${label}" is past its limit of ${most}`)
    const references = known.slice(0, most).map((label) => {
      const {id, conceptId} = concepts.get(label)!
      return {_key: conceptId, _ref: id, _type: 'reference'}
    })
    if (references.length === 0) continue
    values[name] = max === 'one' ? {_ref: references[0]._ref, _type: 'reference'} : references
  }
  return {values, left}
}

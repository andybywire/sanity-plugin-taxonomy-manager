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

/** A draft's removal, with everything it held, so that an undo can put it back. */
export type Removal = {id: string; rev: string; removed: StoredDocument}
/** A removed draft, put back. */
export type Return = {id: string; restored: StoredDocument}
export type Step = Change | Removal | Return

/** A label or an outside link the files have dropped, and what a moved label is shown as now. */
export type Removed = {id: string; field: string; entry: string; shownAs?: string}

export type UpdatePlan = {changes: Change[]; problems: string[]; removed: Removed[]}

/** What Sanity keeps on a document itself. A draft's `_system` names the revision it began from. */
const OWN = new Set(['_id', '_type', '_rev', '_createdAt', '_updatedAt', '_system'])

const isEmpty = (value: unknown) =>
  value === undefined || value === null || (Array.isArray(value) && value.length === 0)
/** What an entry says, whatever its key: a reference by what it refers to. */
const said = (entry: unknown) =>
  typeof entry === 'object' && entry !== null && '_ref' in entry ? entry._ref : entry
const entries = (value: unknown) => (Array.isArray(value) ? value : [value]).map(said)

/** The alternate label a document's files have for a hidden one, whatever its capitals. */
const shownLabel = (document: ImportDocument, hidden: string) =>
  entries(document.altLabel ?? []).find(
    (label): label is string =>
      typeof label === 'string' && label.toLowerCase() === hidden.toLowerCase(),
  )

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * #### Only Adds
 * Whether one value has everything another does, exactly, and only more besides. A missing value has
 * nothing to lose. A list, a text and a number have no gaps to fill, so each has to be the same.
 */
function onlyAdds(held: unknown, value: unknown): boolean {
  if (held === undefined || held === null) return value !== undefined
  if (!isRecord(held) || !isRecord(value)) return isDeepStrictEqual(held, value)
  return Object.keys(held).every((key) => onlyAdds(held[key], value[key]))
}

/** #### Added Facts: the path of each value that one has and the other doesn't, for a report. */
export function addedFacts(held: unknown, value: unknown, path: string): string[] {
  if (held === undefined || held === null) return isEmpty(value) ? [] : [path]
  if (!isRecord(held) || !isRecord(value)) return []
  return Object.keys(value).flatMap((key) => addedFacts(held[key], value[key], `${path}.${key}`))
}

/**
 * #### Plan Update
 * The changes that bring stored documents up to their package's files, in the named fields alone.
 * **It adds, and takes nothing away unless told to.** It's for documents nobody has touched since the
 * import, so it reports, and the caller must stop on, anything that says otherwise:
 *
 * - a document that isn't there, or has a draft or a release version, which would later undo it
 * - any other field that isn't what the files say, or, with `addFacts`, that says anything they don't
 * - a named field holding something the files don't, which someone may have chosen
 *
 * Two things a field holds and the files don't are taken out, and listed in `removed`. One is a hidden
 * label that the files show on the same concept now, as `altLabel`, whatever its capitals: nothing is
 * lost. The other is a label or an outside link named in `remove`, exactly. Relations and tags are
 * never removed by name.
 *
 * @param wanted - the documents as the package's files have them
 * @param fields - the fields to bring up to date, by document type
 * @param replaceable - the documents whose named fields may be replaced outright, and emptied where
 *   the files have nothing ({@link autoTagged})
 * @param addFacts - fill in what a document's other fields don't have yet, where everything they do
 *   have is as the files say. A document with anything else different gets none of them.
 * @param remove - labels and outside links to take out, where the files don't have them
 */
export function planUpdate(
  wanted: readonly ImportDocument[],
  stored: readonly StoredDocument[],
  fields: Readonly<Record<string, readonly string[]>>,
  replaceable: ReadonlySet<string> = new Set(),
  {addFacts = false, remove = new Set()}: {addFacts?: boolean; remove?: ReadonlySet<string>} = {},
): UpdatePlan {
  const problems: string[] = []
  const removed: Removed[] = []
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
    const facts: string[] = []
    let edited = false
    for (const field of new Set([...Object.keys(document), ...Object.keys(held)])) {
      if (OWN.has(field) || named.includes(field)) continue
      if (isDeepStrictEqual(document[field], held[field])) continue
      if (addFacts && onlyAdds(held[field], document[field])) facts.push(field)
      else {
        edited = true
        problems.push(`${_id}: ${field} isn't as it was imported`)
      }
    }
    if (held._type !== _type) problems.push(`${_id} is a ${held._type}, not a ${_type}`)

    const set: Change['set'] = {}
    const before: Change['before'] = {}
    for (const field of named) {
      const [value, holds] = [document[field], held[field]]
      if (isEmpty(value) && isEmpty(holds)) continue
      const extra =
        isEmpty(holds) || replaceable.has(_id)
          ? []
          : [holds]
              .flat()
              .filter((entry) => isEmpty(value) || !entries(value).includes(said(entry)))
      const dropped = extra.flatMap((entry): Removed[] => {
        if (typeof entry !== 'string') return []
        const shownAs = field === 'hiddenLabel' ? shownLabel(document, entry) : undefined
        if (shownAs !== undefined) return [{id: _id, field, entry, shownAs}]
        return remove.has(entry) ? [{id: _id, field, entry}] : []
      })
      removed.push(...dropped)
      const chosen = extra.filter((entry) => !dropped.some((one) => one.entry === entry))
      if (chosen.length > 0) {
        const holding = chosen.map(said).join(', ')
        problems.push(`${_id}: ${field} holds ${holding}, which the files don't`)
        continue
      }
      if (isDeepStrictEqual(entries(value), isEmpty(holds) ? [] : entries(holds))) continue
      set[field] = value ?? null
      before[field] = holds ?? null
    }
    for (const field of edited ? [] : facts) {
      set[field] = document[field]
      before[field] = held[field] ?? null
    }
    return Object.keys(set).length > 0 ? [{id: _id, rev: held._rev, set, before}] : []
  })
  for (const name of remove)
    if (!removed.some(({entry}) => entry === name))
      problems.push(`"${name}" can’t be removed: no concept holds it that the files don’t give it`)
  return {changes, problems, removed}
}

/** What AutoTag's scheme record says of a draft it wrote: the revision it left. */
export type StagedDraft = {rev: string | null; hadDraft: boolean}

/** A scheme record, as far as this reads it. */
type Recorded = {
  drafted?: {documents: readonly ({document: string} & StagedDraft)[]} | null
}

/**
 * #### Staged Drafts
 * What every scheme's record says of each document it staged, by published id. Several schemes
 * stage into one draft where a document has fields for each, so a document can have several.
 */
export function stagedDrafts(records: readonly Recorded[]): Map<string, StagedDraft[]> {
  const staged = new Map<string, StagedDraft[]>()
  for (const {drafted} of records)
    for (const {document, rev, hadDraft} of drafted?.documents ?? [])
      staged.set(document, [...(staged.get(document) ?? []), {rev, hadDraft}])
  return staged
}

export type DraftPlan = {
  removals: Removal[]
  /** Documents with a copy that isn't AutoTag's alone, by published id, and why. */
  left: {id: string; why: string}[]
}

/**
 * #### Plan Drafts
 * The drafts that hold nothing but tags AutoTag staged, which the reviewed tags replace. A draft
 * goes only when AutoTag made it, nobody has saved it since, and it says what its published
 * version says in every field but the tag fields. **Anything else may be someone's own work,** so
 * its document is listed, for the caller to leave alone altogether.
 *
 * Where several schemes staged into a draft, only the first can have made it, and only the last
 * left the revision it has now. So one record has to say the first, and one the second.
 *
 * @param tagFields - each content type's tag fields
 * @param staged - what AutoTag's records say of each document they staged ({@link stagedDrafts})
 */
export function planDrafts(
  stored: readonly StoredDocument[],
  tagFields: Readonly<Record<string, readonly string[]>>,
  staged: ReadonlyMap<string, readonly StagedDraft[]>,
): DraftPlan {
  const byId = new Map(stored.map((document) => [document._id, document]))
  const removals: Removal[] = []
  const left = new Map<string, string>()
  for (const document of stored) {
    const id = publishedId(document._id)
    if (id === document._id) continue
    const published = byId.get(id)
    const tags = tagFields[document._type]
    const stagings = staged.get(id) ?? []
    const other = [...new Set([...Object.keys(document), ...Object.keys(published ?? {})])].filter(
      (field) =>
        !OWN.has(field) &&
        !tags?.includes(field) &&
        !isDeepStrictEqual(document[field], published?.[field]),
    )
    const why = !document._id.startsWith('drafts.')
      ? `${document._id} is in a release`
      : !published
        ? 'it has never been published'
        : published._type !== document._type
          ? `its draft is a ${document._type}`
          : !tags
            ? `a ${document._type} has no tags for AutoTag to stage`
            : other.length > 0
              ? `its draft also changes ${other.join(', ')}`
              : !stagings.some(({hadDraft}) => !hadDraft)
                ? "AutoTag didn't make its draft"
                : !stagings.some(({rev}) => rev === document._rev)
                  ? 'its draft was saved after AutoTag staged it'
                  : null
    if (why) left.set(id, why)
    else removals.push({id: document._id, rev: document._rev, removed: document})
  }
  return {
    removals: removals.filter(({id}) => !left.has(publishedId(id))),
    left: [...left].map(([id, why]) => ({id, why})),
  }
}

export type AutoTagged = {
  /** Documents whose tags are exactly AutoTag's, which may be replaced. */
  replaceable: ReadonlySet<string>
  /** Documents whose tags may be someone's own, and why. */
  left: {id: string; why: string}[]
}

/**
 * #### Auto Tagged
 * The documents whose published tags the reviewed ones can replace: every tag field holds exactly
 * what a recorded run gave it, in the run's order, and there's no unpublished copy. **Anything else
 * may be someone's own work,** so it's listed, for the caller to leave alone altogether. A document
 * that has the reviewed tags already is neither, and nor is one that isn't in the dataset, which
 * {@link planUpdate} reports.
 *
 * @param tagFields - each content type's tag fields
 * @param given - the concepts the run gave each document's fields, by document id
 */
export function autoTagged(
  wanted: readonly ImportDocument[],
  stored: readonly StoredDocument[],
  tagFields: Readonly<Record<string, readonly string[]>>,
  given: ReadonlyMap<string, Readonly<Record<string, readonly string[]>>>,
): AutoTagged {
  const replaceable = new Set<string>()
  const left: AutoTagged['left'] = []
  const holding = (value: unknown) => (isEmpty(value) ? [] : entries(value))
  for (const document of wanted) {
    const {_id, _type} = document
    const fields = tagFields[_type]
    const held = stored.find((other) => other._id === _id)
    if (!fields || !held) continue
    const copy = stored.find((other) => other._id !== _id && publishedId(other._id) === _id)
    const tags = given.get(_id)
    const other = fields.filter(
      (field) => !isDeepStrictEqual(holding(held[field]), [...(tags?.[field] ?? [])]),
    )
    if (copy) left.push({id: _id, why: `it has an unpublished copy, ${copy._id}`})
    else if (
      fields.every((field) => isDeepStrictEqual(holding(held[field]), holding(document[field])))
    )
      continue
    else if (!tags) left.push({id: _id, why: 'there is no record of what AutoTag gave it'})
    else if (other.length > 0)
      left.push({id: _id, why: `its ${other.join(' and ')} aren't exactly what AutoTag gave`})
    else replaceable.add(_id)
  }
  return {replaceable, left}
}

export type UndoPlan = {changes: (Change | Return)[]; problems: string[]}

/**
 * #### Plan Undo
 * The changes that put back what an update replaced, and the drafts it removed. A field that no
 * longer holds what the update set has been edited since, so it's reported rather than undone. So
 * is a document with a new draft.
 */
export function planUndo(
  made: readonly (Change | Removal)[],
  stored: readonly StoredDocument[],
): UndoPlan {
  const problems: string[] = []
  const byId = new Map(stored.map((document) => [document._id, document]))
  const changes = made.flatMap((step): UndoPlan['changes'] => {
    if ('removed' in step) {
      if (!byId.has(step.id)) return [{id: step.id, restored: step.removed}]
      problems.push(`${step.id} is there again, made since the update`)
      return []
    }
    const {id, set, before} = step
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

/** A document as Sanity takes it: the revision and the time it was last changed are its own. */
const content = ({_rev, _updatedAt, ...rest}: StoredDocument) => rest

/**
 * #### Mutations Of
 * A step as Sanity's mutations. Each is refused if its document has changed since it was read. A
 * delete takes no revision of its own, so a patch that changes nothing goes first, to check it.
 */
export function mutationsOf(step: Step) {
  if ('restored' in step) return [{create: content(step.restored)}]
  if ('removed' in step) {
    const {id, rev} = step
    return [{patch: {id, ifRevisionID: rev, unset: ['demoUpdateCheck']}}, {delete: {id}}]
  }
  return [patchOf(step)]
}

/** #### Not Landed: what a dataset read back afterwards doesn't have as the steps left it. */
export function notLanded(steps: readonly Step[], after: readonly StoredDocument[]): string[] {
  const byId = new Map(after.map((document) => [document._id, document]))
  return steps.flatMap((step) => {
    const held = byId.get(step.id)
    if ('removed' in step) return held ? [`${step.id} is still there`] : []
    if (!held) return [`${step.id} isn't there`]
    if ('restored' in step)
      return isDeepStrictEqual(content(held), content(step.restored))
        ? []
        : [`${step.id} isn't as it was`]
    return Object.entries(step.set)
      .filter(([field, value]) => !isDeepStrictEqual(held[field] ?? null, value))
      .map(([field]) => `${step.id}: ${field} isn't as it was set`)
  })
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
  /** The labels it takes, for a field filtered to a branch. */
  offers?: ReadonlySet<string>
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
  for (const {name, max, offers} of fields) {
    const labels = [...new Set(intent[name] ?? [])]
    const known = labels.filter((label) => concepts.has(label) && (!offers || offers.has(label)))
    for (const label of labels)
      if (!concepts.has(label)) left.push(`${where}: ${name} "${label}" isn't a concept`)
      else if (!known.includes(label))
        left.push(`${where}: ${name} "${label}" is outside the branch it takes`)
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

/**
 * #### Drafted
 * What a drafts staging changed (#272, D53, D54), kept on the scheme record
 * so it can be undone, and so the drafts AutoTag made can be published.
 *
 * - **Per document:** whether it had a draft before AutoTag's edit, the
 *   draft's revision after it, and its tag fields' values before, as JSON
 *   text. A reference stored on the record would be a real reference, and
 *   would keep the concept it names from being deleted.
 *   It also holds the concepts AutoTag left in each field (#299, D91), as ids
 *   in JSON text, so undo can tell AutoTag's tags from an editor's.
 * - **A draft discarded in Studio** goes with AutoTag's tags on it, so they're
 *   staged again (D92). The published document's revision at staging tells a
 *   draft discarded, which leaves it, from one published, which moves it.
 * - **Each batch's record replaces the last one's** (#299, D91).
 * - **"Nobody has edited it since"** means the draft's revision is still the
 *   one AutoTag's edit left.
 * - **Undo:** a draft AutoTag created is discarded; one that existed has its
 *   tag fields put back. A draft edited since keeps its edits, and only the tag
 *   fields still holding what AutoTag wrote are put back (#299, D91).
 * - **Publish:** only a draft AutoTag created, guarded by its revision and the
 *   published document's at staging (D113). A draft that existed may hold an
 *   editor's unfinished work, and one whose published document has moved on
 *   would put back what it said before.
 *
 * Pure.
 */

import {DocumentId, getDraftId} from '@sanity/id-utils'

import {hashText} from './fingerprint'
import {taggedConcepts, type DocumentChange, type SeedDocument, type StagingAction} from './stage'

/** One document as the drafts writer reports it (`useStageToDrafts`). */
export type DraftedEdit = {
  /** Published id. */
  document: string
  /** It had a draft before AutoTag's edit. */
  hadDraft: boolean
  /** The draft's revision after AutoTag's edit: the request's transaction; `null` if unknown. */
  rev: string | null
  /** The published document's revision at staging, `null` with none (#299, D92). */
  publishedRev?: string | null
  /** Each field AutoTag changed, as it was before: `null` for a field that was empty. */
  before: Record<string, unknown>
  /** The concepts AutoTag left in each field it changed, in order (#299, D91). */
  after?: Record<string, string[]>
}

/** A field's value, as JSON text. */
type FieldText = {_key: string; field: string; value: string}

/** One document as the scheme record keeps it. */
export type DraftedDocument = {
  _key: string
  document: string
  hadDraft: boolean
  rev: string | null
  /** The published document's revision at staging. Absent in records from before it (D92). */
  publishedRev?: string | null
  /** Each changed field's value before AutoTag, as JSON text. */
  before: FieldText[]
  /** The concepts AutoTag left in each, as JSON text. Absent in records from before it (#299). */
  after?: FieldText[]
}

/**
 * A drafts staging as the scheme record keeps it, and when it was last added
 * to. `eligible`, the documents eligible when the batch was staged (#299,
 * D88): once drafted, those documents read as tagged, so it can't be worked
 * out again. Absent in records from before it. `discarding` while AutoTag's own
 * Discard takes the drafts away, so no other Studio puts them back (D92).
 */
export type DraftedRecord = {
  at: string
  documents: DraftedDocument[]
  eligible?: number
  discarding?: true
}

/** #### Drafted Entries: the writer's report, in the record's form. */
export function draftedEntries(edits: readonly DraftedEdit[]): DraftedDocument[] {
  return edits.map((edit) => ({
    _key: hashText(edit.document),
    document: edit.document,
    hadDraft: edit.hadDraft,
    rev: edit.rev,
    ...(edit.publishedRev === undefined ? {} : {publishedRev: edit.publishedRev}),
    before: fieldTexts(edit.before),
    ...(edit.after ? {after: fieldTexts(edit.after)} : {}),
  }))
}

const fieldTexts = (values: Record<string, unknown>): FieldText[] =>
  Object.entries(values).map(([field, value]) => ({
    _key: field,
    field,
    value: JSON.stringify(value ?? null),
  }))

/** Each recorded document's draft revision now, by published id; a document missing has no draft. */
export type DraftRevisions = ReadonlyMap<string, string>

/** Whether nobody has edited a draft since AutoTag's edit. */
const untouched = (entry: DraftedDocument, now: string | undefined) =>
  entry.rev !== null && now === entry.rev

/**
 * What undo does to one recorded document:
 *
 * - `discard`: a draft AutoTag created, untouched since;
 * - `restore`: a draft that existed, its tag fields put back, or one edited
 *   since, only the tag fields still as AutoTag left them;
 * - `edited`: a draft edited since, with nothing of AutoTag's left to take out;
 * - `gone`: no draft now, published or discarded since.
 */
export type UndoStep =
  | {document: string; outcome: 'discard' | 'restore'; actions: StagingAction[]}
  | {document: string; outcome: 'edited' | 'gone'}

/** The request that puts tag fields back as they were, clearing one that was empty. */
function restoreActions(document: string, fields: readonly FieldText[]): StagingAction[] {
  const set: Record<string, unknown> = {}
  const unset: string[] = []
  for (const {field, value} of fields) {
    const parsed: unknown = JSON.parse(value)
    if (parsed === null) unset.push(field)
    else set[field] = parsed
  }
  return [
    {
      actionType: 'sanity.action.document.edit',
      draftId: getDraftId(DocumentId(document)),
      publishedId: document,
      patch: {
        ...(Object.keys(set).length > 0 ? {set} : {}),
        ...(unset.length > 0 ? {unset} : {}),
      },
    },
  ]
}

/**
 * The fields of an edited draft still holding what AutoTag wrote (#299, D91).
 * A field its editor changed is theirs, and tags published since are the
 * published document's. None where the record doesn't say what AutoTag wrote.
 */
function stillTagged(
  entry: DraftedDocument,
  versions: ReadonlyMap<string, SeedDocument>,
): FieldText[] {
  const draft = versions.get(getDraftId(DocumentId(entry.document)))
  if (!draft) return []
  const published = versions.get(entry.document)
  const written = new Map(entry.after?.map(({field, value}) => [field, value]))
  const holds = (version: SeedDocument, field: string) =>
    JSON.stringify(taggedConcepts(version[field])) === written.get(field)
  return entry.before.filter(
    ({field}) => holds(draft, field) && !(published && holds(published, field)),
  )
}

/**
 * #### Edited Since
 * The recorded documents whose draft someone has edited since AutoTag, and
 * whose record says what AutoTag wrote: undo reads their tag fields first.
 */
export function editedSince(
  entries: readonly DraftedDocument[],
  drafts: DraftRevisions,
): DraftedDocument[] {
  return entries.filter((entry) => {
    const now = drafts.get(entry.document)
    return now !== undefined && !untouched(entry, now) && entry.after !== undefined
  })
}

/**
 * #### Undo Steps: one per recorded document, in the record's order.
 *
 * @param versions - the draft and published versions of the documents edited
 *   since ({@link editedSince}), by id
 */
export function undoSteps(
  entries: readonly DraftedDocument[],
  drafts: DraftRevisions,
  versions: ReadonlyMap<string, SeedDocument> = new Map(),
): UndoStep[] {
  return entries.map((entry): UndoStep => {
    const {document} = entry
    const now = drafts.get(document)
    if (now === undefined) return {document, outcome: 'gone'}
    if (!untouched(entry, now)) {
      const fields = stillTagged(entry, versions)
      if (fields.length === 0) return {document, outcome: 'edited'}
      return {document, outcome: 'restore', actions: restoreActions(document, fields)}
    }
    if (entry.hadDraft) {
      return {document, outcome: 'restore', actions: restoreActions(document, entry.before)}
    }
    const draftId = getDraftId(DocumentId(document))
    return {
      document,
      outcome: 'discard',
      actions: [{actionType: 'sanity.action.document.discard', draftId}],
    }
  })
}

/**
 * #### Discarded Since
 * The recorded documents with no draft now (#299, D92). `restage`: their draft
 * was discarded in Studio, the published document unmoved since staging, with
 * what AutoTag changed, to stage again. `gone`: published since, deleted, or
 * recorded without enough to tell.
 *
 * @param versions - the documents' draft and published versions, by id
 */
export function discardedSince(
  entries: readonly DraftedDocument[],
  versions: ReadonlyMap<string, SeedDocument>,
): {restage: DocumentChange[]; gone: string[]} {
  const restage: DocumentChange[] = []
  const gone: string[] = []
  for (const {document, publishedRev, before, after} of entries) {
    if (versions.has(getDraftId(DocumentId(document)))) continue
    const published = versions.get(document)
    const written = new Map(
      after?.map(({field, value}) => [field, JSON.parse(value) as string[]] as const),
    )
    const fields =
      published && published._rev === publishedRev
        ? before.flatMap(({field, value}) => {
            const now = written.get(field)
            if (!now) return []
            const was = taggedConcepts(JSON.parse(value))
            const add = now.filter((concept) => !was.includes(concept))
            const remove = was.filter((concept) => !now.includes(concept))
            return add.length + remove.length > 0 ? [{field, add, remove}] : []
          })
        : []
    if (fields.length > 0) restage.push({document, fields})
    else gone.push(document)
  }
  return {restage, gone}
}

/**
 * What publish does to one recorded document:
 *
 * - `publish`: a draft AutoTag created, untouched since, guarded by its
 *   revision and the published document's;
 * - `had-draft`: a draft that existed before, which may hold unfinished work;
 * - `edited`: a draft edited since;
 * - `outdated`: a draft whose published document has changed since staging, or
 *   is gone (D113): it holds the document as it was;
 * - `gone`: no draft now.
 */
export type PublishStep =
  | {document: string; outcome: 'publish'; actions: StagingAction[]}
  | {document: string; outcome: 'had-draft' | 'edited' | 'outdated' | 'gone'}

/**
 * #### Publish Steps: one per recorded document, in the record's order.
 *
 * @param versions - the documents' published versions, by id, to find those that
 *   have moved. Not read, none is `outdated`, and the guard alone catches one
 */
export function publishSteps(
  entries: readonly DraftedDocument[],
  drafts: DraftRevisions,
  versions?: ReadonlyMap<string, SeedDocument>,
): PublishStep[] {
  return entries.map((entry): PublishStep => {
    const {document} = entry
    const now = drafts.get(document)
    if (now === undefined) return {document, outcome: 'gone'}
    if (entry.hadDraft) return {document, outcome: 'had-draft'}
    if (!untouched(entry, now)) return {document, outcome: 'edited'}
    // Absent in records from before it was kept (D92).
    const {publishedRev} = entry
    if (publishedRev && versions && versions.get(document)?._rev !== publishedRev) {
      return {document, outcome: 'outdated'}
    }
    return {
      document,
      outcome: 'publish',
      actions: [
        {
          actionType: 'sanity.action.document.publish',
          draftId: getDraftId(DocumentId(document)),
          publishedId: document,
          ifDraftRevisionId: entry.rev,
          ...(publishedRev ? {ifPublishedRevisionId: publishedRev} : {}),
        },
      ],
    }
  })
}

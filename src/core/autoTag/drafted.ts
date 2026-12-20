/**
 * #### Drafted
 * What a drafts staging changed (#272, D53, D54), kept on the scheme record
 * so it can be undone, and so the drafts AutoTag made can be published.
 *
 * - **Per document:** whether it had a draft before AutoTag's edit, the
 *   draft's revision after it, and its tag fields' values before, as JSON
 *   text. A reference stored on the record would be a real reference, and
 *   would keep the concept it names from being deleted.
 * - **A second staging of the same document** keeps the first one's state
 *   before AutoTag, with the latest revision, so undo goes back to where
 *   AutoTag started.
 * - **"Nobody has edited it since"** means the draft's revision is still the
 *   one AutoTag's edit left. A draft edited since is left to its editor by
 *   both undo and publish.
 * - **Undo:** a draft AutoTag created is discarded; one that existed has its
 *   tag fields put back.
 * - **Publish:** only a draft AutoTag created, guarded by its revision. A draft
 *   that existed may hold an editor's unfinished work.
 *
 * Pure.
 */

import {DocumentId, getDraftId} from '@sanity/id-utils'

import {hashText} from './fingerprint'
import type {StagingAction} from './stage'

/** One document as the drafts writer reports it (`useStageToDrafts`). */
export type DraftedEdit = {
  /** Published id. */
  document: string
  /** It had a draft before AutoTag's edit. */
  hadDraft: boolean
  /** The draft's revision after AutoTag's edit: the request's transaction; `null` if unknown. */
  rev: string | null
  /** Each field AutoTag changed, as it was before: `null` for a field that was empty. */
  before: Record<string, unknown>
}

/** One document as the scheme record keeps it. */
export type DraftedDocument = {
  _key: string
  document: string
  hadDraft: boolean
  rev: string | null
  /** Each changed field's value before AutoTag, as JSON text. */
  before: {_key: string; field: string; value: string}[]
}

/**
 * A drafts staging as the scheme record keeps it, and when it was last added
 * to. `eligible`, the documents eligible when the batch was staged (#299,
 * D88): once drafted, those documents read as tagged, so it can't be worked
 * out again. Absent in records from before it.
 */
export type DraftedRecord = {at: string; documents: DraftedDocument[]; eligible?: number}

/** #### Drafted Entries: the writer's report, in the record's form. */
export function draftedEntries(edits: readonly DraftedEdit[]): DraftedDocument[] {
  return edits.map((edit) => ({
    _key: hashText(edit.document),
    document: edit.document,
    hadDraft: edit.hadDraft,
    rev: edit.rev,
    before: Object.entries(edit.before).map(([field, value]) => ({
      _key: field,
      field,
      value: JSON.stringify(value ?? null),
    })),
  }))
}

/**
 * #### Merge Drafted
 * The record after another drafts staging: a document already recorded keeps
 * its first state before AutoTag, gaining only fields first changed now, and
 * takes the latest revision; the others are added.
 */
export function mergeDrafted(
  previous: readonly DraftedDocument[],
  next: readonly DraftedDocument[],
): DraftedDocument[] {
  const merged = new Map(previous.map((entry) => [entry.document, entry]))
  for (const entry of next) {
    const earlier = merged.get(entry.document)
    if (!earlier) {
      merged.set(entry.document, entry)
      continue
    }
    const known = new Set(earlier.before.map((b) => b.field))
    merged.set(entry.document, {
      ...earlier,
      rev: entry.rev,
      before: [...earlier.before, ...entry.before.filter((b) => !known.has(b.field))],
    })
  }
  return [...merged.values()]
}

/** Each recorded document's draft revision now, by published id; a document missing has no draft. */
export type DraftRevisions = ReadonlyMap<string, string>

/** Whether nobody has edited a draft since AutoTag's edit. */
const untouched = (entry: DraftedDocument, now: string | undefined) =>
  entry.rev !== null && now === entry.rev

/**
 * What undo does to one recorded document:
 *
 * - `discard`: a draft AutoTag created, untouched since;
 * - `restore`: a draft that existed, untouched since, its tag fields put back;
 * - `edited`: a draft edited since, left to its editor;
 * - `gone`: no draft now, published or discarded since.
 */
export type UndoStep =
  | {document: string; outcome: 'discard' | 'restore'; actions: StagingAction[]}
  | {document: string; outcome: 'edited' | 'gone'}

/** #### Undo Steps: one per recorded document, in the record's order. */
export function undoSteps(entries: readonly DraftedDocument[], drafts: DraftRevisions): UndoStep[] {
  return entries.map((entry): UndoStep => {
    const {document} = entry
    const now = drafts.get(document)
    if (now === undefined) return {document, outcome: 'gone'}
    if (!untouched(entry, now)) return {document, outcome: 'edited'}
    const draftId = getDraftId(DocumentId(document))
    if (!entry.hadDraft) {
      return {
        document,
        outcome: 'discard',
        actions: [{actionType: 'sanity.action.document.discard', draftId}],
      }
    }
    const set: Record<string, unknown> = {}
    const unset: string[] = []
    for (const {field, value} of entry.before) {
      const parsed: unknown = JSON.parse(value)
      if (parsed === null) unset.push(field)
      else set[field] = parsed
    }
    return {
      document,
      outcome: 'restore',
      actions: [
        {
          actionType: 'sanity.action.document.edit',
          draftId,
          publishedId: document,
          patch: {
            ...(Object.keys(set).length > 0 ? {set} : {}),
            ...(unset.length > 0 ? {unset} : {}),
          },
        },
      ],
    }
  })
}

/**
 * What publish does to one recorded document:
 *
 * - `publish`: a draft AutoTag created, untouched since, guarded by its
 *   revision;
 * - `had-draft`: a draft that existed before, which may hold unfinished work;
 * - `edited`: a draft edited since;
 * - `gone`: no draft now.
 */
export type PublishStep =
  | {document: string; outcome: 'publish'; actions: StagingAction[]}
  | {document: string; outcome: 'had-draft' | 'edited' | 'gone'}

/** #### Publish Steps: one per recorded document, in the record's order. */
export function publishSteps(
  entries: readonly DraftedDocument[],
  drafts: DraftRevisions,
): PublishStep[] {
  return entries.map((entry): PublishStep => {
    const {document} = entry
    const now = drafts.get(document)
    if (now === undefined) return {document, outcome: 'gone'}
    if (entry.hadDraft) return {document, outcome: 'had-draft'}
    if (!untouched(entry, now)) return {document, outcome: 'edited'}
    return {
      document,
      outcome: 'publish',
      actions: [
        {
          actionType: 'sanity.action.document.publish',
          draftId: getDraftId(DocumentId(document)),
          publishedId: document,
          ifDraftRevisionId: entry.rev,
        },
      ],
    }
  })
}

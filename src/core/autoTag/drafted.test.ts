import {describe, expect, it} from 'vitest'

import {
  draftedEntries,
  mergeDrafted,
  publishSteps,
  undoSteps,
  type DraftedDocument,
} from './drafted'

const ref = (id: string, key: string) => ({_type: 'reference', _ref: id, _key: key})

/** One document as the writer reports it: had a draft or not, its revision after, its fields before. */
const edit = (
  document: string,
  over: Partial<{hadDraft: boolean; rev: string | null; before: Record<string, unknown>}> = {},
) => ({
  document,
  hadDraft: false,
  rev: `t-${document}`,
  before: {themes: [ref('c1', 'k1')]},
  ...over,
})

// #272: what a drafts staging changed, so it can be undone, and AutoTag's own drafts published.
describe('draftedEntries', () => {
  it("records each document's draft revision, and its fields before as JSON text, never as references", () => {
    const [entry] = draftedEntries([
      edit('d1', {before: {themes: [ref('c1', 'k1')], primary: null}}),
    ])
    expect(entry).toEqual({
      _key: expect.any(String) as string,
      document: 'd1',
      hadDraft: false,
      rev: 't-d1',
      before: [
        {_key: 'themes', field: 'themes', value: JSON.stringify([ref('c1', 'k1')])},
        {_key: 'primary', field: 'primary', value: 'null'},
      ],
    })
    // A stored `_ref` would be a reference, keeping the concept from being deleted.
    expect(JSON.stringify(entry)).not.toMatch(/"_ref":/)
  })

  it('keys each entry by its document, so a merge can find it', () => {
    const [a, b] = draftedEntries([edit('d1'), edit('d2')])
    expect(a._key).not.toBe(b._key)
    expect(draftedEntries([edit('d1')])[0]._key).toBe(a._key)
  })
})

describe('mergeDrafted', () => {
  it("keeps a document's first state before AutoTag, with its latest revision, and adds the rest", () => {
    const first = draftedEntries([edit('d1', {hadDraft: false, before: {themes: []}})])
    const second = draftedEntries([
      edit('d1', {hadDraft: true, rev: 't2', before: {themes: [ref('c9', 'k9')], mood: []}}),
      edit('d2'),
    ])
    const [d1, d2] = mergeDrafted(first, second)
    expect(d1).toMatchObject({document: 'd1', hadDraft: false, rev: 't2'})
    // themes as it was before the first staging; mood, first staged now, as it was before this one.
    expect(d1.before.map((b) => [b.field, b.value])).toEqual([
      ['themes', '[]'],
      ['mood', '[]'],
    ])
    expect(d2.document).toBe('d2')
  })
})

/** Each document's draft revision now; a document missing has no draft. */
const drafts = (revs: Record<string, string>) => new Map(Object.entries(revs))

describe('undoSteps', () => {
  const entries: DraftedDocument[] = draftedEntries([
    edit('created'),
    edit('existed', {hadDraft: true, before: {themes: [ref('c1', 'k1')], primary: null}}),
    edit('edited'),
    edit('gone'),
  ])
  const now = drafts({created: 't-created', existed: 't-existed', edited: 'someone-else'})

  it('discards a draft AutoTag created that nobody has edited since', () => {
    const [created] = undoSteps(entries, now)
    expect(created).toEqual({
      document: 'created',
      outcome: 'discard',
      actions: [{actionType: 'sanity.action.document.discard', draftId: 'drafts.created'}],
    })
  })

  it('puts back the tag fields of a draft that existed, clearing one that was empty', () => {
    const existed = undoSteps(entries, now)[1]
    expect(existed).toEqual({
      document: 'existed',
      outcome: 'restore',
      actions: [
        {
          actionType: 'sanity.action.document.edit',
          draftId: 'drafts.existed',
          publishedId: 'existed',
          patch: {set: {themes: [ref('c1', 'k1')]}, unset: ['primary']},
        },
      ],
    })
  })

  it('leaves a draft edited since to its editor, and notes one already published or discarded', () => {
    const [, , edited, gone] = undoSteps(entries, now)
    expect(edited).toEqual({document: 'edited', outcome: 'edited'})
    expect(gone).toEqual({document: 'gone', outcome: 'gone'})
  })

  it("treats a draft whose revision wasn't recorded as edited, never discarding it blind", () => {
    const [unknown] = undoSteps(draftedEntries([edit('d1', {rev: null})]), drafts({d1: 'r'}))
    expect(unknown.outcome).toBe('edited')
  })
})

describe('publishSteps', () => {
  const entries = draftedEntries([
    edit('created'),
    edit('existed', {hadDraft: true}),
    edit('edited'),
    edit('gone'),
  ])
  const now = drafts({created: 't-created', existed: 't-existed', edited: 'someone-else'})

  it('publishes a draft AutoTag created and nobody has edited since, guarded by its revision', () => {
    expect(publishSteps(entries, now)[0]).toEqual({
      document: 'created',
      outcome: 'publish',
      actions: [
        {
          actionType: 'sanity.action.document.publish',
          draftId: 'drafts.created',
          publishedId: 'created',
          ifDraftRevisionId: 't-created',
        },
      ],
    })
  })

  it('leaves a draft that existed, or was edited since, to its editor, and notes one gone', () => {
    expect(publishSteps(entries, now).slice(1)).toEqual([
      {document: 'existed', outcome: 'had-draft'},
      {document: 'edited', outcome: 'edited'},
      {document: 'gone', outcome: 'gone'},
    ])
  })
})

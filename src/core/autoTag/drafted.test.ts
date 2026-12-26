import {describe, expect, it} from 'vitest'

import {
  discardedSince,
  draftedEntries,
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

  // #299, D91: what AutoTag wrote, so Discard can tell its tags from an editor's.
  it('records the concepts AutoTag left in each field, as JSON text', () => {
    const [entry] = draftedEntries([{...edit('d1'), after: {themes: ['c1', 'c2'], primary: []}}])
    expect(entry.after).toEqual([
      {_key: 'themes', field: 'themes', value: '["c1","c2"]'},
      {_key: 'primary', field: 'primary', value: '[]'},
    ])
  })

  it('keys each entry by its document, so a merge can find it', () => {
    const [a, b] = draftedEntries([edit('d1'), edit('d2')])
    expect(a._key).not.toBe(b._key)
    expect(draftedEntries([edit('d1')])[0]._key).toBe(a._key)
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

// #299, D91: Discard takes AutoTag's tags out of a draft edited since, and nothing else.
describe('undoSteps, for a draft edited since', () => {
  const before = {themes: [ref('c1', 'k1')], primary: null}
  const [entry] = draftedEntries([
    {...edit('d1', {before}), after: {themes: ['c1', 'c2'], primary: ['c3']}},
  ])
  const now = drafts({d1: 'someone-else'})
  const version = (_id: string, fields: Record<string, unknown>) =>
    [_id, {_id, _rev: 'r', _type: 'article', ...fields}] as const
  const written = {themes: [ref('c1', 'k1'), ref('c2', 'k2')], primary: ref('c3', 'k3')}
  const steps = (...found: ReturnType<typeof version>[]) => undoSteps([entry], now, new Map(found))

  it('puts back the tag fields still holding what AutoTag wrote, never discarding the draft', () => {
    expect(steps(version('drafts.d1', written))).toEqual([
      {
        document: 'd1',
        outcome: 'restore',
        actions: [
          {
            actionType: 'sanity.action.document.edit',
            draftId: 'drafts.d1',
            publishedId: 'd1',
            patch: {set: {themes: before.themes}, unset: ['primary']},
          },
        ],
      },
    ])
  })

  it('leaves a tag field its editor changed', () => {
    const [step] = steps(version('drafts.d1', {...written, themes: [ref('c2', 'k2')]}))
    expect(step).toMatchObject({outcome: 'restore', actions: [{patch: {unset: ['primary']}}]})
    expect(JSON.stringify(step)).not.toContain('themes')
  })

  it('leaves the draft alone when its editor changed every tag field', () => {
    expect(steps(version('drafts.d1', {themes: [], primary: ref('c9', 'k9')}))).toEqual([
      {document: 'd1', outcome: 'edited'},
    ])
  })

  it('leaves tags published since: they are the published document’s now', () => {
    expect(steps(version('drafts.d1', written), version('d1', written))).toEqual([
      {document: 'd1', outcome: 'edited'},
    ])
  })
})

// #299, D92: Studio's "Discard changes" takes AutoTag's tags with the draft, so they're put back.
describe('discardedSince', () => {
  const [entry] = draftedEntries([
    {
      ...edit('d1', {before: {themes: [ref('c1', 'k1')], primary: null}}),
      publishedRev: 'p1',
      after: {themes: ['c2'], primary: ['c3']},
    },
  ])
  const published = (_rev: string) => new Map([['d1', {_id: 'd1', _rev, _type: 'article'}]])

  it('answers what AutoTag changed, to make again, where the published document hasn’t moved', () => {
    expect(discardedSince([entry], published('p1'))).toEqual({
      restage: [
        {
          document: 'd1',
          fields: [
            {field: 'themes', add: ['c2'], remove: ['c1']},
            {field: 'primary', add: ['c3'], remove: []},
          ],
        },
      ],
      gone: [],
    })
  })

  it('takes a document published since, deleted, or never published as done with', () => {
    expect(discardedSince([entry], published('p2'))).toEqual({restage: [], gone: ['d1']})
    expect(discardedSince([entry], new Map())).toEqual({restage: [], gone: ['d1']})
    const {publishedRev: _rev, ...older} = entry
    expect(discardedSince([older], published('p1'))).toEqual({restage: [], gone: ['d1']})
  })

  it('leaves a document that still has a draft alone', () => {
    const draft = {_id: 'drafts.d1', _rev: 'x', _type: 'article'}
    const versions = new Map([...published('p1'), ['drafts.d1', draft] as const])
    expect(discardedSince([entry], versions)).toEqual({restage: [], gone: []})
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

  // D113: a draft holds its document as it was at staging, so publishing one over a newer
  // published version would undo whatever a release, a script or a sync put there since.
  describe('when the published document may have moved since staging', () => {
    const staged = draftedEntries([{...edit('d'), publishedRev: 'p1'}])
    const draft = drafts({d: 't-d'})
    const published = (_rev: string) => new Map([['d', {_id: 'd', _rev, _type: 'article'}]])

    it('guards the published revision too, where the record holds it', () => {
      expect(publishSteps(staged, draft, published('p1'))[0]).toMatchObject({
        outcome: 'publish',
        actions: [{ifDraftRevisionId: 't-d', ifPublishedRevisionId: 'p1'}],
      })
    })

    it('leaves one whose published version has changed, or is gone', () => {
      const outdated = [{document: 'd', outcome: 'outdated'}]
      expect(publishSteps(staged, draft, published('p2'))).toEqual(outdated)
      expect(publishSteps(staged, draft, new Map())).toEqual(outdated)
    })

    it('still guards it when the published versions were not read', () => {
      expect(publishSteps(staged, draft)[0]).toMatchObject({
        outcome: 'publish',
        actions: [{ifPublishedRevisionId: 'p1'}],
      })
    })
  })
})

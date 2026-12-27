import {describe, expect, it} from 'vitest'

import {draftedEntries} from './drafted'
import {
  publishedLine,
  settlingNote,
  taggedDrafts,
  taggedDraftsLine,
  unpublishedEditsNote,
  draftsWaiting,
  failureStreak,
  nextRound,
  REPEATED_FAILURES,
  ROUND_SIZE,
} from './rounds'

const change = (document: string) => ({
  document,
  fields: [{field: 'themes', add: ['c'], remove: []}],
})

// #273: at most 1,000 documents a round, to a release or to drafts.
describe('nextRound', () => {
  it('takes every change when there are no more than a round holds', () => {
    expect(ROUND_SIZE).toBe(1000)
    const changes = ['d1', 'd2'].map(change)
    expect(nextRound(changes)).toEqual({round: changes, remaining: 0})
  })

  it('takes the first thousand, in the order given, and counts the rest', () => {
    const changes = Array.from({length: 2500}, (_, i) => change(`d${i}`))
    const {round, remaining} = nextRound(changes)
    expect(round).toHaveLength(1000)
    expect(round[0].document).toBe('d0')
    expect(round[999].document).toBe('d999')
    expect(remaining).toBe(1500)
  })
})

describe('failureStreak', () => {
  it('stops after the same error for several documents in a row', () => {
    expect(REPEATED_FAILURES).toBe(5)
    const streak = failureStreak()
    const quota = new Error('Document limit reached')
    for (let i = 1; i < REPEATED_FAILURES; i++) expect(streak.fail(quota)).toBe(false)
    expect(streak.fail(quota)).toBe(true)
  })

  it('starts again after a success, or a different error', () => {
    const streak = failureStreak()
    const quota = new Error('Document limit reached')
    for (let i = 1; i < REPEATED_FAILURES; i++) streak.fail(quota)
    streak.succeed()
    expect(streak.fail(quota)).toBe(false)
    for (let i = 2; i < REPEATED_FAILURES; i++) streak.fail(quota)
    expect(streak.fail(new Error('409 revision changed'))).toBe(false)
  })

  it("reads an error's message, or what was thrown", () => {
    const streak = failureStreak()
    for (let i = 1; i < REPEATED_FAILURES; i++) streak.fail('rate limited')
    expect(streak.fail('rate limited')).toBe(true)
  })
})

/** Each recorded document's draft revision now. */
const drafts = (revs: Record<string, string>) => new Map(Object.entries(revs))

describe('the drafts a round waits for', () => {
  const recorded = draftedEntries([
    {document: 'created', hadDraft: false, rev: 't1', before: {}},
    {document: 'existed', hadDraft: true, rev: 't2', before: {}},
    {document: 'edited', hadDraft: false, rev: 't3', before: {}},
    {document: 'published', hadDraft: false, rev: 't4', before: {}},
  ])
  const now = drafts({created: 't1', existed: 't2', edited: 'someone-else'})

  it('waits for the drafts AutoTag made that are unpublished and untouched', () => {
    expect(draftsWaiting(recorded, now)).toEqual(['created'])
  })

  it("doesn't wait for drafts left to their editors, nor for ones gone", () => {
    expect(draftsWaiting(recorded, drafts({existed: 't2', edited: 'x'}))).toEqual([])
  })
})

// #299, D88: the Tagged drafts list, Publish's count, and the eligible count recorded with them.
describe('taggedDrafts', () => {
  const entry = (document: string, hadDraft: boolean, rev: string) => ({
    _key: document,
    document,
    hadDraft,
    rev,
    before: [],
  })
  // d1 made by AutoTag and untouched; d2 a draft that was there before, untouched; d3 edited since.
  const record = {
    at: 't',
    documents: [entry('d1', false, 'r1'), entry('d2', true, 'r2'), entry('d3', false, 'r3')],
    eligible: 78,
  }
  const revisions = new Map([
    ['d1', 'r1'],
    ['d2', 'r2'],
    ['d3', 'edited'],
  ])

  // #299, D91: a draft someone has edited stays, marked, whether before AutoTag or since.
  it('lists every draft still there, in the order staged, and which hold unpublished edits', () => {
    expect(taggedDrafts(record, revisions)).toEqual({
      documents: ['d1', 'd2', 'd3'],
      edited: ['d2', 'd3'],
      gone: [],
      publishable: 1,
      eligible: 78,
    })
  })

  // #299, D92: a draft gone is checked, then written again or dropped from the record.
  it('keeps a draft that’s gone listed until it’s checked, and lists nothing with no record', () => {
    expect(taggedDrafts(record, new Map([['d1', 'r1']]))).toMatchObject({
      documents: ['d1', 'd2', 'd3'],
      edited: [],
      gone: ['d2', 'd3'],
      publishable: 1,
    })
    expect(taggedDrafts({...record, documents: []}, revisions)).toBeNull()
    expect(taggedDrafts(null, revisions)).toBeNull()
  })

  it('reads a record from before the eligible count as not knowing it', () => {
    const {eligible: _eligible, ...older} = record
    expect(taggedDrafts(older, revisions)?.eligible).toBeNull()
  })
})

describe('taggedDraftsLine', () => {
  it('says how many of the eligible documents were drafted', () => {
    expect(
      taggedDraftsLine({
        documents: ['d1', 'd2'],
        edited: [],
        gone: [],
        publishable: 2,
        eligible: 78,
      }),
    ).toBe('2 of 78 eligible documents')
    expect(
      taggedDraftsLine({documents: ['d1'], edited: [], gone: [], publishable: 1, eligible: 1}),
    ).toBe('1 of 1 eligible document')
  })

  it('counts the drafts alone where the eligible count was never recorded', () => {
    expect(
      taggedDraftsLine({
        documents: ['d1', 'd2'],
        edited: [],
        gone: [],
        publishable: 2,
        eligible: null,
      }),
    ).toBe('2 drafts')
    expect(
      taggedDraftsLine({documents: ['d1'], edited: [], gone: [], publishable: 1, eligible: null}),
    ).toBe('1 draft')
  })
})

// #299, D92: Andy's wording, for drafts Publish leaves.
describe('unpublishedEditsNote', () => {
  const drafts = {documents: ['a', 'b'], gone: [], publishable: 0, eligible: 9}
  it('says Publish leaves them, while it has others to publish', () => {
    expect(unpublishedEditsNote({...drafts, edited: ['a'], publishable: 1})).toBe(
      'Documents with unpublished edits made outside of AutoTag will not be published as part of this batch. You can publish them individually here, or clear them in the next step and publish them later from the standard Studio document list.',
    )
  })

  it('says how to go on once only they are left', () => {
    expect(unpublishedEditsNote({...drafts, edited: ['a', 'b']})).toBe(
      'Publish drafts with unpublished edits individually or clear them from this list to continue applying tags.',
    )
  })

  it('says nothing when there are none', () => {
    expect(unpublishedEditsNote({...drafts, edited: [], publishable: 2})).toBeNull()
  })
})

describe('settlingNote', () => {
  it('says how far it has got (D129)', () => {
    expect(settlingNote({mode: 'publish', done: 20, total: 1000})).toBe('Publishing 20 of 1,000…')
    expect(settlingNote({mode: 'undo', done: 0, total: 7})).toBe('Discarding 0 of 7…')
  })
})

describe('publishedLine', () => {
  it('says what was published, and what stays in draft', () => {
    expect(publishedLine({published: 7, failed: 0, left: 3})).toBe(
      '7 documents published. 3 documents with unpublished changes outside of AutoTag remain in the draft state.',
    )
    expect(publishedLine({published: 1, failed: 0, left: 1})).toBe(
      '1 document published. 1 document with unpublished changes outside of AutoTag remains in the draft state.',
    )
  })

  it('says which drafts are out of date, and what to do about them (D113)', () => {
    expect(publishedLine({published: 5, failed: 0, left: 0, outdated: 1})).toBe(
      '5 documents published. 1 draft is out of date: its published document has changed since AutoTag tagged it. Discard the draft, then tag the document again.',
    )
    expect(publishedLine({published: 0, failed: 0, left: 1, outdated: 2})).toBe(
      '0 documents published. 1 document with unpublished changes outside of AutoTag remains in the draft state. 2 drafts are out of date: their published documents have changed since AutoTag tagged them. Discard the drafts, then tag the documents again.',
    )
  })

  it('leaves out what did not happen, and says when some failed', () => {
    expect(publishedLine({published: 7, failed: 0, left: 0})).toBe('7 documents published.')
    expect(publishedLine({published: 5, failed: 2, left: 0})).toBe(
      '5 documents published, 2 failed.',
    )
  })
})

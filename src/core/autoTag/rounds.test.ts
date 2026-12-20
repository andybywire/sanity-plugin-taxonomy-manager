import {describe, expect, it} from 'vitest'

import {draftedEntries} from './drafted'
import {
  priorDraftsNote,
  taggedDrafts,
  taggedDraftsLine,
  draftsWaiting,
  failureStreak,
  nextRound,
  REPEATED_FAILURES,
  ROUND_SIZE,
  stillDrafted,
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

  it('keeps in the record only drafts still as AutoTag left them, dropping edited and gone ones', () => {
    expect(stillDrafted(recorded, now).map((e) => e.document)).toEqual(['created', 'existed'])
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

  it('lists the drafts still as AutoTag left them, in the order staged, and counts what Publish covers', () => {
    expect(taggedDrafts(record, revisions)).toEqual({
      documents: ['d1', 'd2'],
      publishable: 1,
      eligible: 78,
    })
  })

  it('has nothing to list once none is as AutoTag left it, or with no record', () => {
    expect(taggedDrafts(record, new Map([['d1', 'x']]))).toBeNull()
    expect(taggedDrafts(null, revisions)).toBeNull()
  })

  it('reads a record from before the eligible count as not knowing it', () => {
    const {eligible: _eligible, ...older} = record
    expect(taggedDrafts(older, revisions)?.eligible).toBeNull()
  })
})

describe('taggedDraftsLine', () => {
  it('says how many of the eligible documents were drafted', () => {
    expect(taggedDraftsLine({documents: ['d1', 'd2'], publishable: 2, eligible: 78})).toBe(
      '2 of 78 eligible documents',
    )
    expect(taggedDraftsLine({documents: ['d1'], publishable: 1, eligible: 1})).toBe(
      '1 of 1 eligible document',
    )
  })

  it('counts the drafts alone where the eligible count was never recorded', () => {
    expect(taggedDraftsLine({documents: ['d1', 'd2'], publishable: 2, eligible: null})).toBe(
      '2 drafts',
    )
    expect(taggedDraftsLine({documents: ['d1'], publishable: 1, eligible: null})).toBe('1 draft')
  })
})

// Andy's review (D89): the list counts a draft that was there before AutoTag; Publish doesn't.
describe('priorDraftsNote', () => {
  it('says why Publish counts fewer than the list, when it does', () => {
    expect(priorDraftsNote({documents: ['a', 'b', 'c'], publishable: 2, eligible: 9})).toBe(
      '1 draft was there before AutoTag. Publish leaves it to its editor.',
    )
    expect(priorDraftsNote({documents: ['a', 'b', 'c'], publishable: 1, eligible: 9})).toBe(
      '2 drafts were there before AutoTag. Publish leaves them to their editors.',
    )
  })

  it('says nothing when they agree', () => {
    expect(priorDraftsNote({documents: ['a', 'b'], publishable: 2, eligible: 9})).toBeNull()
  })
})

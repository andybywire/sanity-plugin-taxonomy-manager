import {describe, expect, it} from 'vitest'

import {draftedEntries} from './drafted'
import {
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

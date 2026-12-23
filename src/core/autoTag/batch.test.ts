import {describe, expect, it} from 'vitest'

import {
  BATCH_SIZES,
  SORT_LABELS,
  SORT_ORDERS,
  batchCount,
  batchFrom,
  batchSizeFor,
  batchSizeLabel,
  batchSizes,
  releaseTitle,
  stageLabel,
  untaggedIn,
  type BatchOptions,
} from './batch'
import type {DocumentDates, FieldInput, RunFields} from './run'
import type {DocumentChange} from './stage'

const change = (document: string): DocumentChange => ({
  document,
  fields: [{field: 'themes', add: ['x'], remove: []}],
})

// Read in id order. Created Dec 1, 3, 2 and 4; updated Dec 9, 6, 8 and 7. d4 has tags already.
const CHANGES = ['d1', 'd2', 'd3', 'd4'].map(change)
const DATES = new Map<string, DocumentDates>([
  ['d1', {createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z'}],
  ['d2', {createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-06T00:00:00Z'}],
  ['d3', {createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-08T00:00:00Z'}],
  ['d4', {createdAt: '2026-12-04T00:00:00Z', updatedAt: '2026-12-07T00:00:00Z'}],
])
const CONTEXT = {dates: DATES, untagged: (document: string) => document !== 'd4'}
const options = (over: Partial<BatchOptions> = {}): BatchOptions => ({
  order: 'newest',
  untaggedOnly: false,
  size: 'all',
  ...over,
})
const ids = (changes: readonly DocumentChange[]) => changes.map((c) => c.document)

describe('batchFrom', () => {
  it('orders every eligible document across the chosen types, newest created first by default', () => {
    const {eligible, batch} = batchFrom(CHANGES, CONTEXT, options())
    expect(ids(eligible)).toEqual(['d4', 'd2', 'd3', 'd1'])
    expect(ids(batch)).toEqual(['d4', 'd2', 'd3', 'd1'])
  })

  it('orders by the most recently updated, or the oldest created', () => {
    expect(ids(batchFrom(CHANGES, CONTEXT, options({order: 'updated'})).eligible)).toEqual([
      'd1',
      'd3',
      'd4',
      'd2',
    ])
    expect(ids(batchFrom(CHANGES, CONTEXT, options({order: 'oldest'})).eligible)).toEqual([
      'd1',
      'd3',
      'd2',
      'd4',
    ])
  })

  it('keeps only documents with no tags yet in the chosen fields, under Untagged documents only', () => {
    expect(ids(batchFrom(CHANGES, CONTEXT, options({untaggedOnly: true})).eligible)).toEqual([
      'd2',
      'd3',
      'd1',
    ])
  })

  // #308, D97: Untagged documents only is off with none.
  it('counts the untagged ones, whether or not only they’re kept', () => {
    expect(batchFrom(CHANGES, CONTEXT, options()).untagged).toBe(3)
    expect(batchFrom(CHANGES, CONTEXT, options({untaggedOnly: true})).untagged).toBe(3)
    expect(batchFrom(CHANGES, {...CONTEXT, untagged: () => false}, options()).untagged).toBe(0)
  })

  it('stages the first of them, as many as the batch size', () => {
    const many = Array.from({length: 30}, (_, i) => change(`d${String(i).padStart(2, '0')}`))
    const {eligible, batch} = batchFrom(
      many,
      {dates: new Map(), untagged: () => true},
      options({size: 25}),
    )
    expect(eligible).toHaveLength(30)
    // Undated, they keep id order.
    expect(ids(batch)).toEqual(ids(many).slice(0, 25))
  })

  it('puts a document read without its date last, and breaks a tie by id', () => {
    const dates = new Map<string, DocumentDates>([
      ['b', {createdAt: '2026-12-02T00:00:00Z'}],
      ['a', {createdAt: '2026-12-02T00:00:00Z'}],
    ])
    const changes = ['c', 'b', 'a'].map(change)
    for (const order of SORT_ORDERS) {
      expect(
        ids(batchFrom(changes, {dates, untagged: () => true}, options({order})).eligible),
      ).toEqual(['a', 'b', 'c'])
    }
  })
})

describe('untaggedIn', () => {
  const input = (existing: string[]): FieldInput => ({
    candidates: [],
    state: {existing, limit: null},
  })
  const fields: RunFields = new Map([
    [
      'd1',
      new Map([
        ['themes', input([])],
        ['subject', input([])],
      ]),
    ],
    [
      'd2',
      new Map([
        ['themes', input([])],
        ['subject', input(['c1'])],
      ]),
    ],
  ])

  it('reads a document as untagged when none of its chosen fields holds a tag', () => {
    const untagged = untaggedIn(fields)
    expect(untagged('d1')).toBe(true)
    expect(untagged('d2')).toBe(false)
  })
})

describe('batchSizes', () => {
  // Andy's review (D86): from 10, and from the default down.
  it('offers all of them first, then each size below the total, largest first', () => {
    expect(batchSizes(78)).toEqual(['all', 50, 25, 10])
    expect(batchSizes(107)).toEqual(['all', 100, 50, 25, 10])
    expect(batchSizes(10)).toEqual(['all'])
    expect(batchSizes(1000)).toEqual(['all', 500, 250, 100, 50, 25, 10])
  })

  it('never offers more than 1,000, a round, so all of them only up to that', () => {
    expect(batchSizes(1500)).toEqual([...BATCH_SIZES].reverse())
    expect(BATCH_SIZES[0]).toBe(10)
  })
})

describe('batchSizeFor', () => {
  it('keeps the size chosen while it is offered', () => {
    expect(batchSizeFor(50, 107)).toBe(50)
  })

  it('falls back to all of them, or to 1,000 past that, once it is not', () => {
    expect(batchSizeFor(250, 107)).toBe('all')
    expect(batchSizeFor('all', 1500)).toBe(1000)
  })
})

describe('batchCount', () => {
  it('counts the documents a size stages', () => {
    expect(batchCount('all', 107)).toBe(107)
    expect(batchCount(25, 107)).toBe(25)
    expect(batchCount(25, 10)).toBe(10)
    expect(batchCount('all', 1500)).toBe(1000)
  })
})

describe('labels', () => {
  it('names the orders, in the order Figma lists them', () => {
    expect(SORT_ORDERS.map((order) => SORT_LABELS[order])).toEqual([
      'Newest first',
      'Oldest first',
      'Last edited',
    ])
  })

  it('names each batch size in documents', () => {
    expect(batchSizeLabel('all', 107)).toBe('All 107 documents')
    expect(batchSizeLabel('all', 1)).toBe('All 1 document')
    expect(batchSizeLabel(1000, 1500)).toBe('1,000 documents')
  })

  it('says what staging creates: drafts, or documents added to a release', () => {
    expect(stageLabel(107, 'drafts')).toBe('Create 107 draft documents')
    expect(stageLabel(1, 'drafts')).toBe('Create 1 draft document')
    expect(stageLabel(25, 'release')).toBe('Add 25 documents to a release')
    expect(stageLabel(1, 'release')).toBe('Add 1 document to a release')
    // Still checking which: neither.
    expect(stageLabel(25, null)).toBe('Stage 25 documents')
  })

  it('titles a release after the scheme and the day, until the New release dialog comes', () => {
    expect(releaseTitle('Human Past', '2026-12-20T18:00:00Z')).toBe(
      'AutoTag: Human Past, Dec 20, 2026',
    )
    expect(releaseTitle(undefined, '2026-12-20T18:00:00Z')).toBe(
      'AutoTag: Untitled scheme, Dec 20, 2026',
    )
  })
})

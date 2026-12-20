import {describe, expect, it} from 'vitest'

import type {DocumentRow, Part} from './overview'
import {
  PREVIEW_ORDERS,
  UNKNOWN_CONCEPT,
  type PreviewOrder,
  previewRows,
  previewScale,
  rowCounts,
  rowParts,
} from './preview'

const NONE: Record<Part, string[]> = {removed: [], kept: [], strong: [], good: [], nextBest: []}

const row = (
  document: string,
  tags: Partial<Record<Part, string[]>> = {},
  over: Partial<DocumentRow> = {},
): DocumentRow => {
  const parts = {...NONE, ...tags}
  return {
    document,
    tags: parts,
    changed:
      parts.removed.length + parts.strong.length + parts.good.length + parts.nextBest.length > 0,
    ...over,
  }
}

// b, a, c and d: created Dec 1, 2, 3 and 2; updated Dec 19, 18, 17 and 20. a doesn't change.
const ROWS = [
  row('b', {strong: ['x']}, {createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-19T00:00:00Z'}),
  row('a', {kept: ['k']}, {createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-18T00:00:00Z'}),
  row(
    'c',
    {removed: ['y']},
    {createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z'},
  ),
  row('d', {good: ['z']}, {createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-20T00:00:00Z'}),
]

describe('previewRows', () => {
  const changed = (rows: readonly DocumentRow[], order?: PreviewOrder) =>
    previewRows(rows, order).changed.map((r) => r.document)

  it('lists the documents staging would give or take tags from, apart from the rest', () => {
    expect(changed(ROWS)).not.toContain('a')
  })

  it('puts the newest created first by default, as staging batches them (D76)', () => {
    expect(changed(ROWS)).toEqual(['c', 'd', 'b'])
  })

  it('orders by the most recently updated, or the oldest created, when asked', () => {
    expect(changed(ROWS, 'updated')).toEqual(['d', 'b', 'c'])
    expect(changed(ROWS, 'oldest')).toEqual(['b', 'd', 'c'])
  })

  it('breaks a tie by id, and puts a document read without its dates last, in every order', () => {
    const tied = [
      row('q', {strong: ['x']}, {createdAt: '2026-12-02T00:00:00Z'}),
      row('undated', {strong: ['x']}),
      row('p', {strong: ['x']}, {createdAt: '2026-12-02T00:00:00Z'}),
    ]
    for (const order of PREVIEW_ORDERS) expect(changed(tied, order)).toEqual(['p', 'q', 'undated'])
  })

  // Andy's review (D83): to see what content gets no tags, and find out why.
  it('lists the documents left with no tags that staging won’t change, after, in the same order', () => {
    const rows = [
      ...ROWS,
      row('e', {}, {createdAt: '2026-12-01T00:00:00Z'}),
      row('f', {}, {createdAt: '2026-12-05T00:00:00Z'}),
    ]
    expect(previewRows(rows).untagged.map((r) => r.document)).toEqual(['f', 'e'])
    expect(previewRows(rows, 'oldest').untagged.map((r) => r.document)).toEqual(['e', 'f'])
    // A document that loses its last tag changes: it's staged, so it's listed with those.
    const emptied = row('g', {removed: ['y']}, {createdAt: '2026-12-06T00:00:00Z'})
    expect(previewRows([emptied]).changed.map((r) => r.document)).toEqual(['g'])
    expect(previewRows([emptied]).untagged).toEqual([])
  })

  it('leaves the rows it was given in the order the run read them', () => {
    const given = [...ROWS]
    previewRows(given)
    expect(given).toEqual(ROWS)
  })
})

describe('rowCounts', () => {
  it("counts each part's concepts", () => {
    expect(rowCounts(row('d', {removed: ['y'], kept: ['k', 'l'], strong: ['x']}))).toEqual({
      removed: 1,
      kept: 2,
      strong: 1,
      good: 0,
      nextBest: 0,
    })
  })
})

describe('previewScale', () => {
  it("keeps one tag's room left of 0, and runs to the field's cap", () => {
    expect(previewScale([row('d', {strong: ['x']})], 6)).toEqual({slots: 1, span: 7})
  })

  it('keeps room for the most any row removes, so every row shares its zero', () => {
    const rows = [row('d', {removed: ['y', 'w', 'v']}), row('e', {removed: ['y']})]
    expect(previewScale(rows, 4)).toEqual({slots: 3, span: 7})
  })

  it('runs past the cap for a document that keeps more than it, under Keep existing tags', () => {
    const rows = [row('d', {kept: ['k1', 'k2', 'k3', 'k4', 'k5'], strong: ['x']})]
    expect(previewScale(rows, 4)).toEqual({slots: 1, span: 7})
  })
})

describe('rowParts', () => {
  const names = new Map([
    ['x', 'Oral history'],
    ['k', 'Migration'],
    ['y', 'Warfare'],
  ])

  it("names each part's concepts, in the order the bars draw them, leaving out empty parts", () => {
    expect(rowParts(row('d', {strong: ['x'], removed: ['y'], kept: ['k']}), names)).toEqual([
      {part: 'removed', concepts: ['Warfare']},
      {part: 'kept', concepts: ['Migration']},
      {part: 'strong', concepts: ['Oral history']},
    ])
  })

  it("says so for a concept the scheme's published concepts don't include", () => {
    expect(rowParts(row('d', {kept: ['elsewhere']}), names)).toEqual([
      {part: 'kept', concepts: [UNKNOWN_CONCEPT]},
    ])
  })
})

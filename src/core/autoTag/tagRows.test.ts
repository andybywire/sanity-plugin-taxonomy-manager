import {describe, expect, it} from 'vitest'

import type {FieldSummary, PartCounts} from './overview'
import type {FieldStatus} from './status'
import {
  barSegments,
  barTicks,
  fieldLabel,
  fieldNotes,
  removedSlots,
  rowStatus,
  summaryLines,
  typeNotes,
} from './tagRows'

const parts = (over: Partial<PartCounts> = {}): PartCounts => ({
  removed: 0,
  kept: 0,
  strong: 0,
  good: 0,
  nextBest: 0,
  ...over,
})

const summary = (over: Partial<FieldSummary> = {}): FieldSummary => ({
  documentType: 'article',
  field: 'themes',
  cap: 6,
  documents: 73,
  totals: parts({removed: 15, kept: 151, strong: 21, good: 15, nextBest: 6}),
  averages: parts({removed: 0.2, kept: 2.07, strong: 0.29, good: 0.21, nextBest: 0.08}),
  averageAfter: 2.65,
  changed: 38,
  empty: 1,
  rows: [],
  ...over,
})

const field = (over: Partial<FieldStatus> = {}): FieldStatus => ({
  documentType: 'article',
  documentTitle: 'Article',
  field: 'themes',
  fieldTitle: 'Themes',
  kind: 'array',
  schemeId: 'sch1',
  branchId: null,
  autoTag: {contentFields: ['body']},
  limit: 6,
  readOnly: false,
  coverage: 'projected',
  documents: 73,
  warnings: [],
  ...over,
})

// Andy, 2026-12-19: removed tags left of 0, on the same scale as the tags added, with one zero
// and one width per tag for every bar in 3. Tag.
describe('removedSlots', () => {
  it('keeps one tag left of 0 for every bar', () => {
    expect(removedSlots([])).toBe(1)
    expect(removedSlots([summary(), summary({averages: parts({removed: 0})})])).toBe(1)
  })

  it('makes room for the most removed on average, rounded up, so every bar shares its zero', () => {
    expect(removedSlots([summary(), summary({averages: parts({removed: 1.4})})])).toBe(2)
    expect(removedSlots([summary({averages: parts({removed: 1})})])).toBe(1)
  })
})

describe('barSegments', () => {
  it('draws removed left of 0, then kept, new strong, good and next best from 0', () => {
    expect(
      barSegments(parts({removed: 0.25, kept: 2, strong: 0.5, good: 0.25, nextBest: 0.125})),
    ).toEqual([
      {part: 'removed', from: -0.25, to: 0},
      {part: 'kept', from: 0, to: 2},
      {part: 'strong', from: 2, to: 2.5},
      {part: 'good', from: 2.5, to: 2.75},
      {part: 'nextBest', from: 2.75, to: 2.875},
    ])
  })

  it('leaves out the parts a field has none of', () => {
    expect(barSegments(parts({kept: 1, good: 0.5}))).toEqual([
      {part: 'kept', from: 0, to: 1},
      {part: 'good', from: 1, to: 1.5},
    ])
  })
})

describe('barTicks', () => {
  it('marks every whole number from the slots left of 0 to the field’s cap', () => {
    expect(barTicks(1, 6)).toEqual([-1, 0, 1, 2, 3, 4, 5, 6])
    expect(barTicks(2, 3)).toEqual([-2, -1, 0, 1, 2, 3])
  })
})

describe('summaryLines', () => {
  it('says the average after staging, the tags added and removed, and the documents it changes', () => {
    expect(summaryLines(summary())).toEqual({
      tags: '2.7 average · 42 new · 15 removed',
      documents: '38 of 73 documents change · 1 with no tags',
    })
  })

  it('counts one document, and one change, in the singular', () => {
    expect(
      summaryLines(summary({documents: 1, changed: 1, empty: 0, averageAfter: 3})).documents,
    ).toBe('1 of 1 document changes · 0 with no tags')
  })
})

describe('fieldLabel', () => {
  it('names the field and the most tags it takes under the panel’s max', () => {
    expect(fieldLabel(field(), 5)).toBe('Field: Themes · max 5 tags')
    expect(fieldLabel(field({limit: 3}), 5)).toBe('Field: Themes · max 3 tags')
    expect(fieldLabel(field({limit: null}), 4)).toBe('Field: Themes · max 4 tags')
  })

  it('says 1 tag for a single reference, and nothing of a max for a field AutoTag is off for', () => {
    expect(fieldLabel(field({kind: 'reference', limit: 1}), 5)).toBe('Field: Themes · 1 tag')
    expect(fieldLabel(field({autoTag: null, limit: null}), 5)).toBe('Field: Themes')
  })
})

describe('fieldNotes', () => {
  it('says nothing of a field AutoTag can tag with no warnings', () => {
    expect(fieldNotes(field())).toEqual([])
  })

  it('blocks a field AutoTag is off for, or that is always read-only', () => {
    expect(fieldNotes(field({autoTag: null}))).toEqual([
      {
        level: 'blocked',
        title: 'AutoTag disabled',
        text: 'AutoTag is off for this field. Turn it on with autoTag in the field’s filter.',
      },
    ])
    expect(fieldNotes(field({readOnly: true}))).toEqual([
      {
        level: 'blocked',
        title: 'Read-only',
        text: 'Themes is always read-only, so AutoTag can’t write to it.',
      },
    ])
  })

  // D60's field warnings, worded as in notices-and-alerts.md.
  it('warns of a field’s embedded tags and its branch', () => {
    const notes = fieldNotes(field({warnings: ['tags-embedded', 'branch-missing', 'branch-empty']}))
    expect(notes.map((n) => [n.level, n.title])).toEqual([
      ['warning', 'This field’s tags are embedded'],
      ['warning', 'This field’s branch isn’t in the scheme'],
      ['warning', 'This field’s branch has no terms'],
    ])
    expect(notes[0].text).toBe(
      'The embeddings projection includes Themes, so tagging changes what’s embedded. Each document tagged counts as edited, and costs searches to match again, and its own tags shape its matches. Take Themes out of the projection for Article.',
    )
  })
})

describe('typeNotes', () => {
  const base = {
    documentTitle: 'Article',
    coverage: 'projected' as const,
    wholeDocuments: false,
    liveEdit: false,
    staging: 'drafts' as const,
    changes: null,
  }

  it('says nothing of a type that’s embedded and unchanged since the last refresh', () => {
    expect(typeNotes(base)).toEqual([])
  })

  // D74: a type the projection leaves out isn't embedded, and can't be matched.
  it('blocks a type the projection leaves out, and warns of one embedded whole', () => {
    expect(typeNotes({...base, coverage: 'unprojected'})).toEqual([
      {
        level: 'blocked',
        title: 'Not embedded',
        text: '“Article” isn’t in the embeddings projection, so its documents aren’t embedded and can’t be matched. Add it to the projection.',
      },
    ])
    expect(typeNotes({...base, coverage: 'unprojected', wholeDocuments: true})).toEqual([
      {
        level: 'warning',
        title: 'Document embedded whole',
        text: 'With no embeddings projection, “Article” is embedded whole. Expect weaker matches.',
      },
    ])
  })

  it('notes a type whose embedding it couldn’t tell', () => {
    expect(typeNotes({...base, coverage: 'unknown'})).toEqual([
      {
        level: 'info',
        title: 'Couldn’t tell how Article is embedded',
        text: 'There’s no Article document yet to test the projection against.',
      },
    ])
  })

  // D46, D71: what changed since the last refresh is left out until it's matched; this replaces
  // the "Changes since last matching run" box.
  it('warns of documents added or edited since the last refresh', () => {
    expect(typeNotes({...base, changes: {added: 3, edited: 2}})).toEqual([
      {
        level: 'warning',
        title: 'Changed since the last refresh',
        text: '3 added and 2 edited since their matches were found. They can’t be tagged until the matches are refreshed.',
      },
    ])
    expect(typeNotes({...base, changes: {added: 0, edited: 1}})[0].text).toBe(
      '1 edited since its matches were found. It can’t be tagged until the matches are refreshed.',
    )
    expect(typeNotes({...base, changes: {added: 0, edited: 0}})).toEqual([])
  })

  // D54: a draft can't hold a change to a type that publishes on edit.
  it('warns that staging to drafts skips a type that publishes on edit, and only then', () => {
    expect(typeNotes({...base, liveEdit: true})).toEqual([
      {
        level: 'warning',
        title: 'Publishes on edit',
        text: '“Article” publishes on edit, so its changes can’t be staged as drafts. Staging skips it.',
      },
    ])
    expect(typeNotes({...base, liveEdit: true, staging: 'release'})).toEqual([])
  })
})

describe('rowStatus', () => {
  const blocked = {level: 'blocked' as const, title: 'AutoTag disabled', text: 'Off.'}
  const warning = {level: 'warning' as const, title: 'Changed', text: 'Edited.'}
  const unknown = {level: 'info' as const, title: 'Couldn’t tell', text: 'No document.'}

  it('shows the most serious reason, listing every one, most serious first', () => {
    expect(rowStatus([warning, blocked], ['73 documents'])).toEqual({
      level: 'blocked',
      notes: [blocked, warning],
    })
    expect(rowStatus([unknown, warning], ['73 documents']).level).toBe('warning')
  })

  it('gives a row with nothing wrong its summary, as info', () => {
    expect(rowStatus([], ['38 of 73 documents change'])).toEqual({
      level: 'info',
      notes: [{level: 'info', title: null, text: '38 of 73 documents change'}],
    })
    expect(rowStatus([unknown], ['73 documents']).notes).toEqual([
      {level: 'info', title: null, text: '73 documents'},
      unknown,
    ])
  })
})

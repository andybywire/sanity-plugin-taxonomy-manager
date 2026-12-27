import {describe, expect, it} from 'vitest'

import {fieldLimits, splitChanged} from './changedSince'
import type {FieldMarks} from './marks'

const ref = (id: string) => ({_type: 'reference', _ref: id, _key: id})
const NONE: FieldMarks = {pinned: new Set(), blocked: new Set()}

// D115: staging merges with what an author has done since the plan, or leaves the field alone.
describe('splitChanged', () => {
  const split = (
    now: Record<string, unknown>,
    fields: {field: string; add: string[]; remove: string[]}[],
    over: {limit?: number | null; marks?: FieldMarks} = {},
  ) =>
    splitChanged({
      seed: {_id: 'drafts.d', _rev: 'r', _type: 'article', ...now},
      change: {document: 'd', fields},
      kindOf: (_type, field) => (field === 'primary' ? 'reference' : 'array'),
      limitOf: () => (over.limit === undefined ? 3 : over.limit),
      marksOf: () => over.marks ?? NONE,
    })
  const themes = (add: string[], remove: string[] = []) => [{field: 'themes', add, remove}]
  const primary = (add: string[], remove: string[] = []) => [{field: 'primary', add, remove}]
  const KEPT = {writable: expect.anything() as unknown, skipped: []}
  const LEFT = (field: string) => ({writable: null, skipped: [field]})

  it('changes a field that is as the plan found it', () => {
    expect(split({themes: [ref('a')]}, themes(['b'], ['a']))).toEqual(KEPT)
    expect(split({primary: ref('a')}, primary(['b'], ['a']))).toEqual(KEPT)
    expect(split({}, primary(['b']))).toEqual(KEPT)
  })

  it('leaves a single reference its author has since chosen', () => {
    expect(split({primary: ref('mine')}, primary(['b']))).toEqual(LEFT('primary'))
    expect(split({primary: ref('mine')}, primary(['b'], ['a']))).toEqual(LEFT('primary'))
    // They chose what AutoTag would have: nothing to undo.
    expect(split({primary: ref('b')}, primary(['b'], ['a']))).toEqual(KEPT)
  })

  it('adds beside tags added since, up to the field’s own maximum', () => {
    expect(split({themes: [ref('mine'), ref('x')]}, themes(['b']))).toEqual(KEPT)
    expect(split({themes: [ref('mine'), ref('x'), ref('y')]}, themes(['b']))).toEqual(
      LEFT('themes'),
    )
    expect(split({themes: ['p', 'q', 'r', 's'].map(ref)}, themes(['b']), {limit: null})).toEqual(
      KEPT,
    )
    // Already past it, with only tags to take out: that brings it closer.
    expect(split({themes: ['p', 'q', 'r', 's'].map(ref)}, themes([], ['p']))).toEqual(KEPT)
  })

  it('leaves a tag pinned since, and one blocked since', () => {
    const marks = (pinned: string[], blocked: string[]) => ({
      marks: {pinned: new Set(pinned), blocked: new Set(blocked)},
    })
    expect(split({themes: [ref('a')]}, themes(['b'], ['a']), marks(['a'], []))).toEqual(
      LEFT('themes'),
    )
    expect(split({themes: []}, themes(['b']), marks([], ['b']))).toEqual(LEFT('themes'))
    // A pin on a tag they've since taken out holds nothing.
    expect(split({themes: []}, themes(['b'], ['a']), marks(['a'], []))).toEqual(KEPT)
  })

  it('still changes the document’s other fields', () => {
    expect(
      split({primary: ref('mine'), themes: []}, [...primary(['b']), ...themes(['c'])]),
    ).toEqual({
      writable: {document: 'd', fields: themes(['c'])},
      skipped: ['primary'],
    })
  })
})

describe('fieldLimits', () => {
  it('reads each field’s own maximum by type, null with none', () => {
    const spec = {kind: 'array' as const, contentFields: ['body']}
    const limitOf = fieldLimits([
      {...spec, documentType: 'article', field: 'themes', limit: 4},
      {...spec, documentType: 'note', field: 'themes', limit: null},
    ])
    expect(limitOf('article', 'themes')).toBe(4)
    expect(limitOf('note', 'themes')).toBeNull()
    expect(limitOf('article', 'other')).toBeNull()
  })
})

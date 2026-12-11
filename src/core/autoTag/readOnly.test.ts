import {describe, expect, it, vi} from 'vitest'

import {readOnlyChecksOf, readOnlyOf, splitReadOnly, type ReadOnlyChecks} from './readOnly'
import type {RunFieldSpec} from './runQueries'
import type {DocumentChange, SeedDocument} from './stage'

const seed: SeedDocument = {
  _id: 'drafts.a1',
  _rev: 'r1',
  _type: 'article',
  themes: [{_ref: 'c1'}],
  locked: false,
}
const change: DocumentChange = {
  document: 'a1',
  fields: [
    {field: 'themes', add: ['c2'], remove: []},
    {field: 'primary', add: ['c3'], remove: []},
  ],
}
const user = {id: 'u1', name: 'Editor', roles: [{name: 'editor'}]}

const spec = (field: string, readOnly?: ReadOnlyChecks): RunFieldSpec => ({
  documentType: 'article',
  field,
  kind: 'array',
  limit: null,
  contentFields: ['body'],
  ...(readOnly ? {readOnly} : {}),
})

const split = (specs: RunFieldSpec[]) =>
  splitReadOnly({seed, change, checksOf: readOnlyChecksOf(specs), currentUser: user})

describe('readOnlyOf', () => {
  it("folds the document type's readOnly into its field's, as Studio applies it", () => {
    const check = () => true
    expect(readOnlyOf(undefined, undefined)).toEqual({readOnly: false, checks: null})
    expect(readOnlyOf(true, undefined)).toEqual({readOnly: true, checks: null})
    expect(readOnlyOf(undefined, true)).toEqual({readOnly: true, checks: null})
    // A type that's always read-only leaves its fields out, whatever the field's own rule.
    expect(readOnlyOf(true, check)).toEqual({readOnly: true, checks: null})
    expect(readOnlyOf(check, undefined)).toEqual({
      readOnly: 'conditional',
      checks: {document: check},
    })
    expect(readOnlyOf(false, check)).toEqual({readOnly: 'conditional', checks: {field: check}})
  })
})

describe('splitReadOnly', () => {
  it("calls a field's check with the context Studio builds, and skips the field on true", () => {
    const field = vi.fn(() => true)
    const result = split([spec('themes', {field}), spec('primary')])
    expect(field).toHaveBeenCalledWith({
      document: seed,
      parent: seed,
      value: seed.themes,
      currentUser: user,
      path: ['themes'],
    })
    expect(result).toEqual({
      writable: {document: 'a1', fields: [{field: 'primary', add: ['c3'], remove: []}]},
      skipped: {fields: ['themes']},
    })
  })

  it("checks the document type's readOnly once, first, with the document as its value", () => {
    const document = vi.fn(() => true)
    const field = vi.fn(() => false)
    const result = split([spec('themes', {document, field}), spec('primary', {document})])
    expect(document).toHaveBeenCalledTimes(1)
    expect(document).toHaveBeenCalledWith({
      document: seed,
      parent: null,
      value: seed,
      currentUser: user,
      path: [],
    })
    // True for the document: every field is read-only, and the fields aren't asked.
    expect(field).not.toHaveBeenCalled()
    expect(result).toEqual({writable: null, skipped: {fields: ['themes', 'primary']}})
  })

  it('counts only a strict true as read-only, as Studio does', () => {
    const result = split([spec('themes', {field: () => 'yes'}), spec('primary')])
    expect(result).toEqual({writable: change, skipped: null})
  })

  it('skips a field whose check throws, with the error, and stages the rest', () => {
    const error = new Error('no locked field')
    const result = split([
      spec('themes', {
        field: () => {
          throw error
        },
      }),
      spec('primary'),
    ])
    expect(result).toEqual({
      writable: {document: 'a1', fields: [{field: 'primary', add: ['c3'], remove: []}]},
      skipped: {fields: ['themes'], error},
    })
  })

  it('stages every field when no check applies', () => {
    expect(split([spec('themes'), spec('primary')])).toEqual({writable: change, skipped: null})
  })
})

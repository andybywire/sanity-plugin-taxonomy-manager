import {describe, expect, it} from 'vitest'

import {
  DEFAULT_CONTENT_FIELDS,
  readFilterOptions,
  resolveAutoTagField,
  withFilterOptions,
} from './fieldOptions'

describe('resolveAutoTagField', () => {
  it('is off when absent or false', () => {
    expect(resolveAutoTagField(undefined)).toBeNull()
    expect(resolveAutoTagField(false)).toBeNull()
  })

  // D96 (Andy): the title says what a document is about, and costs almost no searches to read.
  it('reads the title and body by default', () => {
    expect(DEFAULT_CONTENT_FIELDS).toEqual(['title', 'body'])
    expect(resolveAutoTagField(true)).toEqual({contentFields: ['title', 'body']})
    expect(resolveAutoTagField({})).toEqual({contentFields: ['title', 'body']})
  })

  it('takes the content fields given, in order', () => {
    expect(resolveAutoTagField({contentFields: ['summary', 'body']})).toEqual({
      contentFields: ['summary', 'body'],
    })
  })

  it('refuses content fields that are not a list of field names, when the schema is defined', () => {
    expect(() => resolveAutoTagField({contentFields: []})).toThrow(TypeError)
    expect(() => resolveAutoTagField({contentFields: ['body', '']})).toThrow(TypeError)
    expect(() => resolveAutoTagField({contentFields: 'body' as never})).toThrow(TypeError)
  })
})

describe('withFilterOptions and readFilterOptions', () => {
  const options = {schemeId: 'f3deba', branchId: null, autoTag: {contentFields: ['body']}}

  it("lets a walk over the schema read a filter's options without calling it", () => {
    const filter = withFilterOptions((props: unknown) => props, options)
    expect(readFilterOptions(filter)).toEqual(options)
  })

  it('leaves the filter itself as it was: same function, same arity, nothing enumerable added', () => {
    const fn = (props: unknown) => props
    const filter = withFilterOptions(fn, options)
    expect(filter).toBe(fn)
    expect(filter.length).toBe(1)
    expect(Object.keys(filter)).toEqual([])
  })

  it('reads nothing from a filter the helpers did not make, or from anything else', () => {
    expect(readFilterOptions((props: unknown) => props)).toBeNull()
    expect(readFilterOptions(undefined)).toBeNull()
    expect(readFilterOptions('filter')).toBeNull()
  })
})

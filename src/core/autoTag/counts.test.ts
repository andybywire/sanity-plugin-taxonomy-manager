import {describe, expect, it} from 'vitest'

import {documentCountsFrom, documentCountsQuery} from './counts'

describe('documentCountsQuery', () => {
  it('counts every type in one query, each name passed as a parameter, never written in', () => {
    expect(documentCountsQuery(['article', 'presentation', 'article'])).toEqual({
      query: '{"t0": count(*[_type == $t0]), "t1": count(*[_type == $t1])}',
      params: {t0: 'article', t1: 'presentation'},
    })
  })
})

describe('documentCountsFrom', () => {
  it('maps the answer back to the types, a missing count as none', () => {
    expect(documentCountsFrom({t0: 73, t1: null}, ['article', 'presentation'])).toEqual(
      new Map([
        ['article', 73],
        ['presentation', 0],
      ]),
    )
  })
})

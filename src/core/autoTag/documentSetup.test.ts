import {describe, expect, it} from 'vitest'

import {documentSetup} from './documentSetup'
import type {SchemeField} from './fields'
import type {Coverage, EmbeddingsSettings} from './readiness'

const field: SchemeField = {
  documentType: 'article',
  documentTitle: 'Article',
  field: 'topics',
  fieldTitle: 'Topics',
  kind: 'array',
  schemeId: 'sch1',
  branchId: null,
  autoTag: {contentFields: ['title']},
  limit: null,
  readOnly: false,
}
const ON: EmbeddingsSettings = {enabled: true, projection: '{ title }', status: 'ready'}
const titles = (
  settings: EmbeddingsSettings | null,
  coverage: Record<string, Coverage> = {article: 'projected', skosConcept: 'projected'},
) =>
  documentSetup({settings, coverage: new Map(Object.entries(coverage)), fields: [field]}).map(
    (message) => message.title,
  )

// #304: the panel's rules and words (`readiness`, `runText`), for one document's type.
describe('documentSetup', () => {
  it('has nothing to say of a setup that works', () => {
    expect(titles(ON)).toEqual([])
  })

  it('says when embeddings are off, or their index has an error', () => {
    expect(titles({enabled: false, projection: null, status: 'ready'})).toEqual([
      'Embeddings are off for this dataset',
    ])
    expect(titles({...ON, status: 'error'})).toEqual(['The embeddings index has an error'])
  })

  it('says when the projection leaves out the document’s type, the concepts, or both', () => {
    expect(titles(ON, {article: 'unprojected', skosConcept: 'projected'})).toEqual([
      'Article isn’t embedded',
    ])
    expect(titles(ON, {article: 'projected', skosConcept: 'unprojected'})).toEqual([
      'Concepts aren’t embedded',
    ])
    expect(titles(ON, {article: 'unprojected', skosConcept: 'unprojected'})).toHaveLength(2)
  })

  it('leaves nothing out with no projection, which embeds every document whole', () => {
    expect(titles({...ON, projection: null}, {article: 'unprojected'})).toEqual([])
  })

  // D17, and Andy: a search stays on offer where nothing says it can't work.
  it('stops nothing for settings or coverage it can’t read, or embeddings that are updating', () => {
    expect(titles(null)).toEqual([])
    expect(titles(ON, {})).toEqual([])
    expect(titles({...ON, status: 'updating'})).toEqual([])
  })
})

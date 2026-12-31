import {describe, expect, it} from 'vitest'

import {
  coverageFromResult,
  coverageQuery,
  parseEmbeddingsSettings,
  projectedFieldsFromResult,
} from './coverage'

const PROJECTION = '{ _type == "skosConcept" => { prefLabel }, _type == "article" => { title } }'

describe('coverageQuery', () => {
  it('tests every type in one query, each against one sample document, type names as params', () => {
    expect(coverageQuery(['article', 'skosConcept'], PROJECTION)).toEqual({
      query: `{"t0": *[_type == $t0][0]${PROJECTION}, "t1": *[_type == $t1][0]${PROJECTION}}`,
      params: {t0: 'article', t1: 'skosConcept'},
    })
  })

  it('refuses a projection that is not an object projection, rather than build a broken query', () => {
    expect(() => coverageQuery(['article'], 'title, body')).toThrow(/projection/)
    expect(() => coverageQuery(['article'], '{ title } | order(_id)')).toThrow(/projection/)
  })
})

// #277: what the projection outputs for each type it names, from the same samples.
describe('projectedFieldsFromResult', () => {
  it("lists the field names each type's sample came back with, for the types the projection names", () => {
    const types = ['article', 'post', 'skosConcept', 'page']
    const result = {t0: {title: 'A title', themes: null}, t1: {}, t2: {prefLabel: null}}
    expect(projectedFieldsFromResult(types, result)).toEqual(
      new Map([
        ['article', ['title', 'themes']],
        ['skosConcept', ['prefLabel']],
      ]),
    )
  })

  it('lists none when the query failed', () => {
    expect(projectedFieldsFromResult(['article'], null)).toEqual(new Map())
  })
})

describe('coverageFromResult', () => {
  it('reads a type whose sample returned keys as projected, even keys whose values are null', () => {
    const coverage = coverageFromResult(['article', 'skosConcept'], {
      t0: {title: 'A title'},
      t1: {prefLabel: null},
    })
    expect(coverage).toEqual(
      new Map([
        ['article', 'projected'],
        ['skosConcept', 'projected'],
      ]),
    )
  })

  // Unprojected, not unembedded: such a type is still embedded, whole (D19).
  it('reads a type whose sample returned nothing as unprojected', () => {
    expect(coverageFromResult(['skosConceptScheme'], {t0: {}})).toEqual(
      new Map([['skosConceptScheme', 'unprojected']]),
    )
  })

  it("reads a type with no documents, or no answer, as unknown, since there's nothing to test", () => {
    expect(coverageFromResult(['post', 'page'], {t0: null})).toEqual(
      new Map([
        ['post', 'unknown'],
        ['page', 'unknown'],
      ]),
    )
  })
})

describe('parseEmbeddingsSettings', () => {
  it('reads the settings the API returns', () => {
    expect(
      parseEmbeddingsSettings({enabled: true, projection: PROJECTION, status: 'ready'}),
    ).toEqual({
      enabled: true,
      projection: PROJECTION,
      status: 'ready',
    })
  })

  it('reads a missing or empty projection as none, so the whole document is embedded', () => {
    expect(parseEmbeddingsSettings({enabled: true, status: 'ready'})?.projection).toBeNull()
    expect(
      parseEmbeddingsSettings({enabled: true, projection: ' ', status: 'ready'})?.projection,
    ).toBeNull()
  })

  it('reads disabled embeddings as off, whatever else is there', () => {
    expect(parseEmbeddingsSettings({enabled: false})).toEqual({
      enabled: false,
      projection: null,
      status: 'ready',
    })
  })

  it("reads anything it doesn't recognize as unknown", () => {
    expect(parseEmbeddingsSettings(null)).toBeNull()
    expect(parseEmbeddingsSettings({enabled: 'yes'})).toBeNull()
    expect(parseEmbeddingsSettings({enabled: true, status: 'building'})).toBeNull()
  })
})

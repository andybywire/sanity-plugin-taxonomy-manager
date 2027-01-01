import assert from 'node:assert/strict'
import {describe, it} from 'node:test'

import type {ImportDocument} from './manifest.ts'
import {assetsOf, savedRecord, taggedState, type Tags} from './states.ts'
import type {TagField} from './update-plan.ts'

const concepts = new Map([
  ['Hiking', {id: 'concept-hiking', conceptId: 'aaa111'}],
  ['Cycling', {id: 'concept-cycling', conceptId: 'bbb222'}],
])
const fields: Record<string, TagField[]> = {
  guide: [
    {name: 'topics', max: 1},
    {name: 'main', max: 'one'},
  ],
}
const guide: ImportDocument = {_id: 'guide-alps', _type: 'guide', slug: {current: 'alps'}}
const concept: ImportDocument = {_id: 'concept-hiking', _type: 'skosConcept'}
const record: ImportDocument = {
  _id: 'autoTag.concept-hiking',
  _type: 'skosConceptAutoTag',
  concept: 'concept-hiking',
}
const tag = (key: string, id: string) => ({_key: key, _ref: id, _type: 'reference'})
const tagged = (tags: Tags | null, records: ImportDocument[] = []) =>
  taggedState([concept, guide], fields, concepts, () => tags, records)

describe('taggedState', () => {
  it('puts tags in lists and in single references, and adds the records', () => {
    const {documents, problems} = tagged({topics: ['Hiking'], main: ['Cycling']}, [record])
    assert.deepEqual(problems, [])
    assert.deepEqual(documents, [
      concept,
      {
        ...guide,
        topics: [tag('aaa111', 'concept-hiking')],
        main: {_ref: 'concept-cycling', _type: 'reference'},
      },
      record,
    ])
  })

  it('leaves a document with no tags as it was imported', () => {
    assert.deepEqual(tagged({}).documents, [concept, guide])
  })

  it('reports a tag past its field’s limit, and leaves it out', () => {
    const {documents, left} = tagged({topics: ['Hiking', 'Cycling']})
    assert.deepEqual(documents[1].topics, [tag('aaa111', 'concept-hiking')])
    assert.equal(left.length, 1)
  })

  it('has a problem with a document whose tags aren’t known', () => {
    assert.match(tagged(null).problems[0], /^guide\/alps/)
  })

  it('has a problem with a score of something the package doesn’t have', () => {
    const gone = {...record, _id: 'autoTag.concept-gone', concept: 'concept-gone'}
    assert.match(tagged({}, [gone]).problems[0], /^autoTag\.concept-gone/)
  })

  it('finds a Shopify product by the slug in its store', () => {
    const asked: string[] = []
    const product = {_id: 'p', _type: 'guide', store: {slug: {current: 'soap'}}}
    taggedState([product], fields, concepts, (key) => (asked.push(key), {}), [])
    assert.deepEqual(asked, ['guide/soap'])
  })
})

describe('savedRecord', () => {
  const own = {_rev: 'r1', _createdAt: 'then', _updatedAt: 'now'}

  it('keeps a concept’s scores, without what a person marked', () => {
    const held = {...record, ...own, scores: [{doc: 'guide-alps', raw: 7}], marks: [{}]}
    assert.deepEqual(savedRecord(held), {...record, scores: held.scores, marks: []})
  })

  it('keeps a scheme’s settings, without its drafts or release', () => {
    const scheme = {_id: 'autoTag.s', _type: 'skosConceptSchemeAutoTag', matching: {max: 4}}
    const held = {...scheme, ...own, drafted: {documents: []}, staged: {release: 'r'}}
    assert.deepEqual(savedRecord(held), {...scheme, drafted: null, staged: null})
  })
})

it('assetsOf names each uploaded picture once', () => {
  const image = {asset: {_ref: 'image-1'}}
  assert.deepEqual(assetsOf([guide, {...guide, image}, {...guide, image}]), ['image-1'])
})

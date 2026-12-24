import {describe, expect, it} from 'vitest'

import {contentTitles, documentSource, fieldCandidates, foundMatches} from './documentSource'
import type {RunConcept} from './run'
import type {RunFieldSpec} from './runQueries'
import {DEFAULT_SELECTION_RULES} from './selection'

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})
const spec = (field: string, over: Partial<RunFieldSpec> = {}): RunFieldSpec => ({
  documentType: 'article',
  field,
  kind: 'array',
  limit: null,
  contentFields: ['title', 'body'],
  ...over,
})
const CONCEPTS = [
  concept('group', {top: true, hasNarrower: true}),
  concept('root', {conceptId: 'br', hasNarrower: true}),
  concept('leaf', {broader: ['root']}),
  concept('other'),
]
const document = {
  _id: 'drafts.d1',
  _type: 'article',
  title: 'Title',
  body: 'Body.',
  summary: 'Summary.',
  topics: [{_ref: 'other'}, {_ref: 'elsewhere'}],
  genre: {_ref: 'other'},
}

describe('documentSource', () => {
  it('reads a document’s text from its content fields, as the form holds it', () => {
    const {chunks} = documentSource(document, [spec('topics')], CONCEPTS, DEFAULT_SELECTION_RULES)
    expect(chunks).toEqual(['Title\n\nBody.'])
  })

  it('reads every field’s content once, since the fields share the search', () => {
    const specs = [spec('topics'), spec('genre', {contentFields: ['body', 'summary']})]
    const {chunks} = documentSource(document, specs, CONCEPTS, DEFAULT_SELECTION_RULES)
    expect(chunks).toEqual(['Title\n\nBody.\n\nSummary.'])
  })

  it('counts what refining can cost: the candidates, and each branch’s', () => {
    const specs = [spec('topics'), spec('genre', {kind: 'reference', branchId: 'br'})]
    const source = documentSource(document, specs, CONCEPTS, DEFAULT_SELECTION_RULES)
    // The top concept only groups others.
    expect(source.candidates).toEqual(['root', 'leaf', 'other'])
    expect(source.reachable).toBe(3)
    // The scheme's best two, and the branch's one.
    expect(source.sure).toEqual([2, 1])
  })

  it('counts only the branches’ concepts when every field is filtered to one', () => {
    const specs = [spec('genre', {branchId: 'br'}), spec('style', {branchId: 'br'})]
    const source = documentSource(document, specs, CONCEPTS, DEFAULT_SELECTION_RULES)
    expect(source.reachable).toBe(1)
    expect(source.sure).toEqual([1])
    // Still searched from the text whole: a match has to stand out from them all.
    expect(source.candidates).toHaveLength(3)
  })
})

// #306: nothing's left to decide of what's pinned or blocked, unless another field could take it.
describe('documentSource, with marks', () => {
  const read = (settled: Record<string, string[]>, specs: RunFieldSpec[]) =>
    documentSource(
      document,
      specs,
      CONCEPTS,
      DEFAULT_SELECTION_RULES,
      new Map(Object.entries(settled).map(([field, concepts]) => [field, new Set(concepts)])),
    )

  it('doesn’t count a concept every field has settled', () => {
    const source = read({topics: ['leaf', 'other']}, [spec('topics')])
    expect([source.reachable, source.sure]).toEqual([1, [1]])
    // The text is searched against them all still: a match has to stand out from them.
    expect(source.candidates).toHaveLength(3)
  })

  it('counts one another field could take', () => {
    const genre = spec('genre', {branchId: 'br'})
    expect(read({topics: ['leaf']}, [spec('topics'), genre]).reachable).toBe(3)
    expect(read({topics: ['leaf'], genre: ['leaf']}, [spec('topics'), genre]).reachable).toBe(2)
  })
})

describe('fieldCandidates', () => {
  const count = (branchId?: string) =>
    fieldCandidates(spec('topics', {branchId}), CONCEPTS, DEFAULT_SELECTION_RULES)

  it('counts what one field could take: the scheme’s candidates, or its branch’s', () => {
    expect(count()).toBe(3)
    expect(count('br')).toBe(1)
  })

  it('is none for a branch with nothing in it, or not in the scheme', () => {
    const empty = [...CONCEPTS, concept('bare', {conceptId: 'none-below'})]
    const bare = spec('topics', {branchId: 'none-below'})
    expect(fieldCandidates(bare, empty, DEFAULT_SELECTION_RULES)).toBe(0)
    expect(count('gone')).toBe(0)
  })
})

describe('contentTitles', () => {
  const type = {
    name: 'article',
    fields: [
      {name: 'body', type: {title: 'Main text'}},
      {name: 'title', type: {title: 'Headline'}},
      {name: 'summary', type: {}},
    ],
  }

  it('names the fields AutoTag reads by their titles in the schema, each once', () => {
    const specs = [spec('topics'), spec('genre', {contentFields: ['body', 'summary']})]
    expect(contentTitles(type, specs)).toEqual(['Headline', 'Main text', 'summary'])
  })

  // `title` and `body` are only the defaults: a type may not have both.
  it('leaves out a field the type doesn’t have', () => {
    expect(contentTitles({...type, fields: type.fields.slice(1)}, [spec('topics')])).toEqual([
      'Headline',
    ])
    expect(contentTitles(undefined, [spec('topics')])).toEqual([])
  })
})

describe('foundMatches', () => {
  const chunks = [
    [
      {concept: 'other', score: 8},
      {concept: 'leaf', score: 7},
    ],
  ]
  it('offers a field the document’s matches, and a branch’s field its branch’s', () => {
    expect(foundMatches(chunks, spec('topics'), CONCEPTS).map((m) => m.concept)).toEqual(['other'])
    expect(
      foundMatches(chunks, spec('genre', {branchId: 'br'}), CONCEPTS).map((m) => m.concept),
    ).toEqual(['leaf'])
  })
})

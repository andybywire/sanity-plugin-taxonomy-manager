import {describe, expect, it} from 'vitest'

import {documentSource, foundMatches} from './documentSource'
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
    expect(source.branches).toEqual([1])
  })

  it('counts only the branches’ concepts when every field is filtered to one', () => {
    const specs = [spec('genre', {branchId: 'br'}), spec('style', {branchId: 'br'})]
    const source = documentSource(document, specs, CONCEPTS, DEFAULT_SELECTION_RULES)
    expect(source.reachable).toBe(1)
    // Still searched from the text whole: a match has to stand out from them all.
    expect(source.candidates).toHaveLength(3)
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

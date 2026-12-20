import {describe, expect, it} from 'vitest'

import {withFilterOptions, type FilterOptions} from './fieldOptions'
import {canStage, isTaggable, schemeFields, type SchemaTypeLike, type SchemeField} from './fields'

/** A filter as `schemeFilter()` or `branchFilter()` returns it, carrying its options. */
const filter = (options: Partial<FilterOptions> = {}) =>
  withFilterOptions((props: unknown) => props, {
    schemeId: 'sch1',
    branchId: null,
    autoTag: {contentFields: ['body']},
    ...options,
  })

/** A compiled field, as Studio's schema holds one. */
const referenceField = (name: string, options: Partial<FilterOptions> = {}, extra = {}) => ({
  name,
  type: {
    name: 'reference',
    title: `${name} title`,
    jsonType: 'object',
    options: {filter: filter(options)},
    ...extra,
  },
})
const arrayField = (name: string, options: Partial<FilterOptions> = {}, extra = {}) => ({
  name,
  type: {
    name: 'array',
    title: `${name} title`,
    jsonType: 'array',
    of: [{options: {filter: filter(options)}}],
    ...extra,
  },
})
const documentType = (
  name: string,
  fields: SchemaTypeLike['fields'],
  extra: Partial<SchemaTypeLike> = {},
): SchemaTypeLike => ({
  name,
  title: `${name} title`,
  jsonType: 'object',
  type: {name: 'document'},
  fields,
  ...extra,
})

describe('schemeFields', () => {
  it("lists each document type's fields bound to the scheme, with what Auto Tag needs to know", () => {
    const types = [
      documentType('article', [
        {name: 'title', type: {name: 'string', jsonType: 'string'}},
        arrayField(
          'topics',
          {},
          {validation: (rule: {max: (n: number) => unknown}) => rule.max(4)},
        ),
        referenceField('primary', {branchId: 'br1'}),
      ]),
    ]
    expect(schemeFields(types, 'sch1')).toEqual([
      {
        documentType: 'article',
        documentTitle: 'article title',
        field: 'topics',
        fieldTitle: 'topics title',
        kind: 'array',
        schemeId: 'sch1',
        branchId: null,
        autoTag: {contentFields: ['body']},
        limit: 4,
        readOnly: false,
      },
      {
        documentType: 'article',
        documentTitle: 'article title',
        field: 'primary',
        fieldTitle: 'primary title',
        kind: 'reference',
        schemeId: 'sch1',
        branchId: 'br1',
        autoTag: {contentFields: ['body']},
        limit: 1,
        readOnly: false,
      },
    ])
  })

  // #271: a draft can't hold a change to a type that publishes on edit.
  it('marks the fields of a document type that publishes on edit, and no others', () => {
    const live = {...documentType('note', [arrayField('themes')]), liveEdit: true}
    const plain = documentType('article', [arrayField('themes')])
    const [note, article] = schemeFields([live, plain], 'sch1')
    expect(note.liveEdit).toBe(true)
    expect(article).not.toHaveProperty('liveEdit')
  })

  it('leaves out fields bound to another scheme, and filters the helpers did not make', () => {
    const plain = {
      name: 'plain',
      type: {name: 'reference', jsonType: 'object', options: {filter: (props: unknown) => props}},
    }
    const types = [documentType('article', [arrayField('other', {schemeId: 'sch2'}), plain])]
    expect(schemeFields(types, 'sch1')).toEqual([])
  })

  it('keeps a field with Auto Tag off, so the panel can say why it is not offered', () => {
    const [field] = schemeFields(
      [documentType('article', [arrayField('genre', {autoTag: null})])],
      'sch1',
    )
    expect(field.autoTag).toBeNull()
  })

  it('reads no limit for an array without one', () => {
    const [field] = schemeFields([documentType('article', [arrayField('topics')])], 'sch1')
    expect(field.limit).toBeNull()
  })

  it('tells a read-only field from one that is read-only only sometimes', () => {
    const types = [
      documentType('article', [
        arrayField('locked', {}, {readOnly: true}),
        arrayField('sometimes', {}, {readOnly: () => true}),
      ]),
    ]
    expect(schemeFields(types, 'sch1').map((f) => f.readOnly)).toEqual([true, 'conditional'])
  })

  // Studio's compiled schema keeps a type's readOnly on the type, not on its fields (D35).
  it("folds the document type's readOnly into its fields, keeping the functions to check", () => {
    const locked = () => true
    const mine = () => false
    const types = [
      documentType('always', [arrayField('themes')], {readOnly: true}),
      documentType('sometimes', [arrayField('themes'), arrayField('own', {}, {readOnly: mine})], {
        readOnly: locked,
      }),
      documentType('never', [arrayField('themes')]),
    ]
    expect(
      schemeFields(types, 'sch1').map((f) => [
        f.documentType,
        f.field,
        f.readOnly,
        f.readOnlyChecks,
      ]),
    ).toEqual([
      ['always', 'themes', true, undefined],
      ['sometimes', 'themes', 'conditional', {document: locked}],
      ['sometimes', 'own', 'conditional', {document: locked, field: mine}],
      ['never', 'themes', false, undefined],
    ])
  })

  it('walks document types only, never objects or the plugin`s own types', () => {
    const object = {...documentType('seo', [arrayField('topics')]), type: {name: 'object'}}
    const concept = documentType('skosConcept', [arrayField('broader')])
    expect(schemeFields([object, concept], 'sch1')).toEqual([])
  })
})

describe('isTaggable', () => {
  const field = (over: Partial<SchemeField>): SchemeField => ({
    documentType: 'article',
    documentTitle: 'Article',
    field: 'themes',
    fieldTitle: 'Themes',
    kind: 'array',
    schemeId: 's1',
    branchId: null,
    autoTag: {contentFields: ['body']},
    limit: null,
    readOnly: false,
    ...over,
  })

  it('takes a field with Auto Tag on that can be written, always or only sometimes', () => {
    expect(isTaggable(field({}))).toBe(true)
    expect(isTaggable(field({readOnly: 'conditional'}))).toBe(true)
  })

  it('refuses a field with Auto Tag off, or one that is always read-only', () => {
    expect(isTaggable(field({autoTag: null}))).toBe(false)
    expect(isTaggable(field({readOnly: true}))).toBe(false)
  })
})

// D85: a draft can't hold a change to a type that publishes on edit.
describe('canStage', () => {
  const field = (over: Partial<SchemeField>): SchemeField => ({
    documentType: 'article',
    documentTitle: 'Article',
    field: 'themes',
    fieldTitle: 'Themes',
    kind: 'array',
    schemeId: 's1',
    branchId: null,
    autoTag: {contentFields: ['body']},
    limit: null,
    readOnly: false,
    ...over,
  })

  it('takes a field AutoTag can tag, wherever staging goes', () => {
    expect(canStage(field({}), 'drafts')).toBe(true)
    expect(canStage(field({}), 'release')).toBe(true)
    expect(canStage(field({autoTag: null}), 'release')).toBe(false)
  })

  it('refuses a type that publishes on edit where staging goes to drafts, and only there', () => {
    expect(canStage(field({liveEdit: true}), 'drafts')).toBe(false)
    expect(canStage(field({liveEdit: true}), 'release')).toBe(true)
    // While that's being read, it counts.
    expect(canStage(field({liveEdit: true}), null)).toBe(true)
  })
})

import {describe, expect, it} from 'vitest'

import {chunkContent} from './chunks'
import {documentFingerprint} from './fingerprint'
import {
  SCHEME_CONCEPTS_QUERY,
  WHOLE_DOCUMENTS_QUERY,
  leftOutByProjection,
  runConceptsFrom,
  runDocumentsFrom,
  runDocumentsQuery,
  type RunFieldSpec,
} from './runQueries'

const PROJECTION = '{ _type == "article" => { title, body } }'

describe('SCHEME_CONCEPTS_QUERY', () => {
  it("reads the scheme's concept ids in its order, and each concept's text and broader concepts", () => {
    expect(SCHEME_CONCEPTS_QUERY).toContain('_id == $scheme')
    expect(SCHEME_CONCEPTS_QUERY).toContain(
      '"ids": coalesce(topConcepts[]._ref, []) + coalesce(concepts[]._ref, [])',
    )
    expect(SCHEME_CONCEPTS_QUERY).toContain('prefLabel, definition, example, "broader"')
    // #256: a branch filter names its branch by the concept's conceptId.
    expect(SCHEME_CONCEPTS_QUERY).toContain('conceptId')
  })
})

describe('runConceptsFrom', () => {
  it('orders the concepts as the scheme does, and works out which are top concepts with narrower ones', () => {
    const concepts = runConceptsFrom({
      top: ['t1', 't2'],
      ids: ['t1', 't2', 'c1', 'c2'],
      concepts: [
        {_id: 'c2', prefLabel: 'C2', broader: ['c1', 'elsewhere']},
        {_id: 't1', prefLabel: 'T1', broader: []},
        {_id: 'c1', prefLabel: 'C1', definition: 'Defined.', broader: ['t1']},
        {_id: 't2', prefLabel: 'T2', broader: []},
      ],
    })
    expect(concepts).toEqual([
      {id: 't1', prefLabel: 'T1', top: true, hasNarrower: true, broader: []},
      {id: 't2', prefLabel: 'T2', top: true, hasNarrower: false, broader: []},
      {
        id: 'c1',
        prefLabel: 'C1',
        definition: 'Defined.',
        top: false,
        hasNarrower: true,
        broader: ['t1'],
      },
      // A broader concept outside the scheme isn't part of this scheme's hierarchy.
      {id: 'c2', prefLabel: 'C2', top: false, hasNarrower: false, broader: ['c1']},
    ])
  })

  it('answers no concepts for no scheme', () => {
    expect(runConceptsFrom(null)).toEqual([])
  })

  it("keeps each concept's conceptId, which a branch filter names", () => {
    const [concept] = runConceptsFrom({
      top: [],
      ids: ['c1'],
      concepts: [{_id: 'c1', conceptId: 'abc123', prefLabel: 'C1', broader: []}],
    })
    expect(concept.conceptId).toBe('abc123')
  })
})

const specs: RunFieldSpec[] = [
  {documentType: 'article', field: 'themes', kind: 'array', limit: 6, contentFields: ['body']},
  {
    documentType: 'article',
    field: 'primary',
    kind: 'reference',
    limit: 1,
    contentFields: ['summary', 'body'],
  },
  {documentType: 'note', field: 'themes', kind: 'array', limit: null, contentFields: ['text']},
]

describe('runDocumentsQuery', () => {
  it("reads every type's fields and content in one query, the projection applied to each document", () => {
    expect(runDocumentsQuery(specs, PROJECTION)).toEqual({
      query:
        '*[_type in $types] | order(_id) {_id, _type, _createdAt, _updatedAt, ' +
        '"fields": {"themes": themes, "primary": primary}, ' +
        '"content": {"body": body, "summary": summary, "text": text}, ' +
        `"embedded": @${PROJECTION}}`,
      params: {types: ['article', 'note']},
    })
  })

  it('reads only the documents named, when it’s one scored from its input (D96)', () => {
    const {query, params} = runDocumentsQuery(specs, PROJECTION, ['a1'])
    expect(query).toContain('*[_type in $types && _id in $ids] | order(_id)')
    expect(params).toEqual({types: ['article', 'note'], ids: ['a1']})
  })

  it('reads the whole document when there is no projection, as the index then embeds it', () => {
    expect(runDocumentsQuery(specs, null).query).toContain('"embedded": @}')
  })

  it('refuses a field name it would have to write into the query unchecked', () => {
    expect(() => runDocumentsQuery([{...specs[0], field: 'themes} | {"x": 1'}], null)).toThrow(
      /field/,
    )
    expect(() => runDocumentsQuery([{...specs[0], contentFields: ['body.text']}], null)).toThrow(
      /field/,
    )
  })

  it('refuses a projection that is not one object projection', () => {
    expect(() => runDocumentsQuery(specs, 'title')).toThrow(/projection/)
  })
})

// #278: the documents a projection leaves out, read again whole.
describe('leftOutByProjection', () => {
  const rows = [
    {_id: 'a1', _type: 'article', fields: {}, content: {}, embedded: {title: null}},
    {_id: 'p1', _type: 'post', fields: {}, content: {}, embedded: {}},
    {_id: 'p2', _type: 'post', fields: {}, content: {}, embedded: {}},
  ]

  it('names the documents whose projection output came back empty', () => {
    expect(leftOutByProjection(rows, PROJECTION)).toEqual(['p1', 'p2'])
  })

  it('names none with no projection, where every document is read whole already', () => {
    expect(leftOutByProjection(rows, null)).toEqual([])
  })

  it('reads them whole by id', () => {
    expect(WHOLE_DOCUMENTS_QUERY).toBe('*[_id in $ids]')
  })
})

describe('runDocumentsFrom', () => {
  const body = [{_type: 'block', style: 'normal', children: [{text: 'A paragraph.'}]}]
  const row = {
    _id: 'a1',
    _type: 'article',
    fields: {
      themes: [{_ref: 'c1'}, {_ref: 'drafts.c2'}, {_key: 'k'}],
      primary: {_ref: 'c3'},
    },
    content: {body, summary: 'A summary.'},
    embedded: {title: 'A title', body},
  }

  it("keeps each document's id and type", () => {
    const [doc] = runDocumentsFrom([row], specs, PROJECTION)
    expect([doc.id, doc.type]).toEqual(['a1', 'article'])
  })

  // D118: Sanity has nothing to embed, so no search ever scores it.
  describe('a document with no text', () => {
    const blank = {...row, content: {body: null, summary: ' '}, embedded: {title: null, body: []}}
    const blankOf = (over: Partial<typeof row>, projection: string | null = PROJECTION) =>
      runDocumentsFrom([{...blank, ...over} as typeof row], specs, projection)[0].blank

    it('says so', () => {
      expect(blankOf({})).toBe(true)
      // Embedded whole, it's its system fields, its tags, and switches left as they opened.
      const whole = {_id: 'a1', _type: 'article', themes: row.fields.themes, featured: false}
      expect(blankOf({embedded: whole} as object, null)).toBe(true)
    })

    it('isn’t one with text in any field the index embeds, or that its matches are found from', () => {
      expect(blankOf({embedded: {title: 'A title'}} as object)).toBeUndefined()
      expect(blankOf({content: {body, summary: ''}})).toBeUndefined()
      expect(blankOf({embedded: {_id: 'a1', slug: {current: 'x'}}} as object, null)).toBeUndefined()
    })
  })

  // #297: the Staging Preview, and C3's Filter and sort, order every document by them.
  it('keeps when each document was created and last updated, when the query read them', () => {
    const dated = {...row, _createdAt: '2026-12-01T10:00:00Z', _updatedAt: '2026-12-19T08:30:00Z'}
    const [doc] = runDocumentsFrom([dated], specs, PROJECTION)
    expect([doc.createdAt, doc.updatedAt]).toEqual(['2026-12-01T10:00:00Z', '2026-12-19T08:30:00Z'])
    const [undated] = runDocumentsFrom([row], specs, PROJECTION)
    expect(undated).not.toHaveProperty('createdAt')
    expect(undated).not.toHaveProperty('updatedAt')
  })

  it("reads each field's terms, by published id, and its limit", () => {
    const [doc] = runDocumentsFrom([row], specs, PROJECTION)
    expect(doc.fields).toEqual([
      {field: 'themes', existing: ['c1', 'c2'], limit: 6},
      {field: 'primary', existing: ['c3'], limit: 1},
    ])
  })

  it("carries a field's branch, when its filter names one (#256)", () => {
    const branched = specs.map((s) => (s.field === 'primary' ? {...s, branchId: 'bbb111'} : s))
    const [doc] = runDocumentsFrom([row], branched, PROJECTION)
    expect(doc.fields).toEqual([
      {field: 'themes', existing: ['c1', 'c2'], limit: 6},
      {field: 'primary', existing: ['c3'], limit: 1, branchId: 'bbb111'},
    ])
  })

  it("chunks the document's content fields, each once, in the order the fields name them", () => {
    const [doc] = runDocumentsFrom([row], specs, PROJECTION)
    expect(doc.chunks).toEqual(chunkContent([body, 'A summary.']))
  })

  it('fingerprints what the projection embeds', () => {
    const [doc] = runDocumentsFrom([row], specs, PROJECTION)
    expect(doc.fingerprint).toBe(documentFingerprint({title: 'A title', body}))
  })

  it("fingerprints the whole document less its tag fields when there's no projection", () => {
    const whole = {
      ...row,
      embedded: {_id: 'a1', title: 'A title', themes: [{_ref: 'c1'}], primary: {_ref: 'c3'}},
    }
    const [doc] = runDocumentsFrom([whole], specs, null)
    expect(doc.fingerprint).toBe(documentFingerprint({title: 'A title'}))
  })

  // #278, D19: Sanity embeds a document the projection leaves out whole, so it's fingerprinted
  // whole, as with no projection; the projection's own output for it is always {}.
  it('fingerprints a document the projection leaves out whole, less its tag fields', () => {
    const left = {...row, embedded: {}}
    const whole = new Map([
      ['a1', {_id: 'a1', _rev: 'r1', title: 'A title', body, themes: [{_ref: 'c1'}]}],
    ])
    const [doc] = runDocumentsFrom([left], specs, PROJECTION, whole)
    expect(doc.fingerprint).toBe(documentFingerprint({title: 'A title', body}))
    // Edited, it fingerprints differently, as it never did when both were {}.
    const edited = new Map([['a1', {title: 'Another title', body}]])
    expect(runDocumentsFrom([left], specs, PROJECTION, edited)[0].fingerprint).not.toBe(
      doc.fingerprint,
    )
  })

  it('reads an empty field as holding nothing, and skips documents of types not asked for', () => {
    const empty = {...row, _id: 'a2', fields: {themes: null, primary: null}}
    const other = {...row, _id: 'p1', _type: 'page'}
    const docs = runDocumentsFrom([empty, other], specs, PROJECTION)
    expect(docs.map((d) => [d.id, d.fields.map((f) => f.existing)])).toEqual([['a2', [[], []]]])
  })
})

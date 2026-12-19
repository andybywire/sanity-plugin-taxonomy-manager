import {describe, expect, it} from 'vitest'

import type {RunSelection} from './run'
import type {FieldPlan} from './selection'
import {
  draftActions,
  draftSeedFor,
  draftSeedIds,
  fieldKinds,
  liveEditTypes,
  releaseCreateAction,
  seedFor,
  seedIds,
  stagingSeedsQuery,
  stagedFieldValue,
  stagingActions,
  tagChanges,
  type SeedDocument,
} from './stage'

const plan = (over: Partial<FieldPlan>): FieldPlan => ({
  tags: [],
  removed: [],
  overLimit: false,
  ...over,
})

const selection: RunSelection = new Map([
  [
    'd1',
    new Map([
      [
        'themes',
        plan({
          tags: [
            {concept: 'c2', score: 0.5, slot: {kind: 'band', band: 2}, status: 'kept'},
            {concept: 'c3', score: 0.45, slot: {kind: 'band', band: 1}, status: 'added'},
          ],
          removed: [{concept: 'c1', score: 0.1, reason: 'field-full', by: 'c3'}],
        }),
      ],
      [
        'primary',
        plan({
          tags: [{concept: 'c2', score: 0.5, slot: {kind: 'band', band: 2}, status: 'kept'}],
        }),
      ],
    ]),
  ],
  [
    'd2',
    new Map([
      [
        'themes',
        plan({tags: [{concept: 'c2', score: null, slot: {kind: 'existing'}, status: 'kept'}]}),
      ],
    ]),
  ],
  [
    'd3',
    new Map([
      [
        'primary',
        plan({
          tags: [{concept: 'c5', score: 0.6, slot: {kind: 'band', band: 2}, status: 'added'}],
          removed: [{concept: 'c4', score: 0.2, reason: 'field-full', by: 'c5'}],
        }),
      ],
    ]),
  ],
])

describe('tagChanges', () => {
  it('lists, per document, only the fields that change: the concepts to add and to remove', () => {
    expect(tagChanges(selection)).toEqual([
      {document: 'd1', fields: [{field: 'themes', add: ['c3'], remove: ['c1']}]},
      {document: 'd3', fields: [{field: 'primary', add: ['c5'], remove: ['c4']}]},
    ])
  })
})

const ref = (id: string, key: string) => ({_type: 'reference', _ref: id, _key: key})

const seeds = (docs: SeedDocument[]) => new Map(docs.map((d) => [d._id, d]))

describe('seedFor', () => {
  const published = {_id: 'd1', _rev: 'p', _type: 'article'}
  const draft = {_id: 'drafts.d1', _rev: 'd', _type: 'article'}
  const version = {_id: 'versions.rTag.d1', _rev: 'v', _type: 'article'}

  it("takes the document's version in the release when it already has one", () => {
    expect(seedFor('d1', 'rTag', seeds([published, draft, version]))).toEqual({
      seed: version,
      inRelease: true,
    })
  })

  it('otherwise the draft, and otherwise the published document (D7)', () => {
    expect(seedFor('d1', 'rTag', seeds([published, draft]))).toEqual({
      seed: draft,
      inRelease: false,
    })
    expect(seedFor('d1', 'rTag', seeds([published]))).toEqual({seed: published, inRelease: false})
  })

  it('finds nothing for a document that no longer exists', () => {
    expect(seedFor('d1', 'rTag', seeds([]))).toBeNull()
  })
})

describe('stagedFieldValue', () => {
  const context = {published: new Set(['c3', 'c5']), newKey: () => 'new'}

  it('keeps the items that stay as they are, drops the removed ones, and appends the added ones', () => {
    const current = [ref('c1', 'k1'), {...ref('c2', 'k2'), _weak: false}]
    expect(
      stagedFieldValue(current, {field: 'themes', add: ['c3'], remove: ['c1']}, 'array', context),
    ).toEqual([
      {...ref('c2', 'k2'), _weak: false},
      {_type: 'reference', _ref: 'c3', _key: 'new', _weak: false},
    ])
  })

  it("references a concept that isn't published weakly, to be strengthened on publish", () => {
    expect(
      stagedFieldValue([], {field: 'themes', add: ['c9'], remove: []}, 'array', context),
    ).toEqual([
      {
        _type: 'reference',
        _ref: 'c9',
        _key: 'new',
        _weak: true,
        _strengthenOnPublish: {type: 'skosConcept', template: {id: 'skosConcept'}},
      },
    ])
  })

  it("doesn't add a concept the field already holds, and matches references by published id", () => {
    const current = [ref('drafts.c3', 'k3')]
    expect(
      stagedFieldValue(current, {field: 'themes', add: ['c3'], remove: []}, 'array', context),
    ).toEqual(current)
  })

  it('sets a single-reference field to its added concept, or clears it when its concept is only removed', () => {
    const current = {_type: 'reference', _ref: 'c4'}
    expect(
      stagedFieldValue(
        current,
        {field: 'primary', add: ['c5'], remove: ['c4']},
        'reference',
        context,
      ),
    ).toEqual({
      _type: 'reference',
      _ref: 'c5',
      _weak: false,
    })
    expect(
      stagedFieldValue(current, {field: 'primary', add: [], remove: ['c4']}, 'reference', context),
    ).toBeNull()
  })
})

describe('stagingActions', () => {
  const draft: SeedDocument = {
    _id: 'drafts.d1',
    _rev: 'r1',
    _type: 'article',
    themes: [ref('c1', 'k1'), ref('c2', 'k2')],
  }
  const change = {document: 'd1', fields: [{field: 'themes', add: ['c3'], remove: ['c1']}]}
  const kindOf = (type: string, field: string) =>
    type === 'article' && field === 'themes' ? ('array' as const) : null
  const context = {published: new Set(['c3']), newKey: () => 'new', kindOf}

  it('copies the seed into the release, guarded by its revision, then sets the fields, in one request', () => {
    expect(
      stagingActions({release: 'rTag', seed: draft, inRelease: false, change, ...context}),
    ).toEqual([
      {
        actionType: 'sanity.action.document.version.create',
        publishedId: 'd1',
        versionId: 'versions.rTag.d1',
        baseId: 'drafts.d1',
        ifBaseRevisionId: 'r1',
      },
      {
        actionType: 'sanity.action.document.edit',
        publishedId: 'd1',
        versionId: 'versions.rTag.d1',
        patch: {
          set: {
            themes: [ref('c2', 'k2'), {_type: 'reference', _ref: 'c3', _key: 'new', _weak: false}],
          },
        },
      },
    ])
  })

  it('only edits a document that is already in the release, so staging again is safe', () => {
    const version = {...draft, _id: 'versions.rTag.d1'}
    const actions = stagingActions({
      release: 'rTag',
      seed: version,
      inRelease: true,
      change,
      ...context,
    })
    expect(actions.map((a) => a.actionType)).toEqual(['sanity.action.document.edit'])
  })

  it('clears a single-reference field rather than setting it to nothing', () => {
    const seed = {
      _id: 'd3',
      _rev: 'r3',
      _type: 'article',
      primary: {_type: 'reference', _ref: 'c4'},
    }
    const actions = stagingActions({
      release: 'rTag',
      seed,
      inRelease: false,
      change: {document: 'd3', fields: [{field: 'primary', add: [], remove: ['c4']}]},
      ...context,
      kindOf: () => 'reference',
    })
    expect(actions[1]).toMatchObject({patch: {unset: ['primary']}})
    expect(actions[0]).toMatchObject({baseId: 'd3'})
  })

  it("refuses a field the document's type doesn't bind to the scheme", () => {
    expect(() =>
      stagingActions({
        release: 'rTag',
        seed: {...draft, _type: 'page'},
        inRelease: false,
        change,
        ...context,
      }),
    ).toThrow(/themes/)
  })
})

// #271, D53: where releases aren't available, staging edits each document's draft.
describe('draftSeedFor', () => {
  const published = {_id: 'd1', _rev: 'p', _type: 'article'}
  const draft = {_id: 'drafts.d1', _rev: 'd', _type: 'article'}

  it("takes the document's draft, and otherwise its published version, saying which", () => {
    expect(draftSeedFor('d1', seeds([published, draft]))).toEqual({seed: draft, hasDraft: true})
    expect(draftSeedFor('d1', seeds([published]))).toEqual({seed: published, hasDraft: false})
  })

  it('finds nothing for a document that no longer exists', () => {
    expect(draftSeedFor('d1', seeds([]))).toBeNull()
  })

  it("asks for a document's published and draft ids only", () => {
    expect(draftSeedIds([{document: 'd1', fields: []}])).toEqual(['d1', 'drafts.d1'])
  })
})

describe('draftActions', () => {
  const published: SeedDocument = {
    _id: 'd1',
    _rev: 'r1',
    _type: 'article',
    themes: [ref('c1', 'k1'), ref('c2', 'k2')],
  }
  const change = {document: 'd1', fields: [{field: 'themes', add: ['c3'], remove: ['c1']}]}
  const kindOf = (type: string, field: string) =>
    type === 'article' && field === 'themes' ? ('array' as const) : null
  const context = {published: new Set(['c3']), newKey: () => 'new', kindOf}

  it("edits the document's draft in one request, which makes the draft from published if needed", () => {
    expect(draftActions({seed: published, change, ...context})).toEqual([
      {
        actionType: 'sanity.action.document.edit',
        draftId: 'drafts.d1',
        publishedId: 'd1',
        patch: {
          set: {
            themes: [ref('c2', 'k2'), {_type: 'reference', _ref: 'c3', _key: 'new', _weak: false}],
          },
        },
      },
    ])
  })

  it('clears a single-reference field rather than setting it to nothing', () => {
    const seed = {_id: 'drafts.d3', _rev: 'r3', _type: 'article', primary: {_ref: 'c4'}}
    const [edit] = draftActions({
      seed,
      change: {document: 'd3', fields: [{field: 'primary', add: [], remove: ['c4']}]},
      ...context,
      kindOf: () => 'reference',
    })
    expect(edit).toMatchObject({
      draftId: 'drafts.d3',
      publishedId: 'd3',
      patch: {unset: ['primary']},
    })
  })

  it("refuses a field the document's type doesn't bind to the scheme", () => {
    expect(() => draftActions({seed: {...published, _type: 'page'}, change, ...context})).toThrow(
      /themes/,
    )
  })
})

describe('liveEditTypes', () => {
  it('names the document types that publish on edit, which a draft cannot hold', () => {
    const spec = {field: 'themes', kind: 'array' as const, limit: null, contentFields: []}
    expect(
      liveEditTypes([
        {...spec, documentType: 'article'},
        {...spec, documentType: 'note', liveEdit: true},
        {...spec, documentType: 'note', field: 'mood', liveEdit: true},
      ]),
    ).toEqual(new Set(['note']))
  })
})

describe('releaseCreateAction', () => {
  it('names the release by its id and title, its own request apart from the documents', () => {
    expect(releaseCreateAction('rTag', 'Auto Tag: Subjects')).toEqual({
      actionType: 'sanity.action.release.create',
      releaseId: 'rTag',
      metadata: {title: 'Auto Tag: Subjects', releaseType: 'undecided'},
    })
  })
})

describe('reading the seeds', () => {
  const specs = [
    {
      documentType: 'article',
      field: 'themes',
      kind: 'array' as const,
      limit: 6,
      contentFields: ['body'],
    },
    {
      documentType: 'article',
      field: 'primary',
      kind: 'reference' as const,
      limit: 1,
      contentFields: ['body'],
    },
    {
      documentType: 'note',
      field: 'themes',
      kind: 'array' as const,
      limit: null,
      contentFields: ['text'],
    },
  ]

  it("asks for every version a document's seed could be, under its published, draft and version ids", () => {
    expect(seedIds([{document: 'd1', fields: []}], 'rTag')).toEqual([
      'd1',
      'drafts.d1',
      'versions.rTag.d1',
    ])
  })

  it('reads each version with its identity and the tag fields, once each', () => {
    expect(stagingSeedsQuery(specs)).toBe(
      '*[_id in $ids]{_id, _rev, _type, "themes": themes, "primary": primary}',
    )
  })

  // A readOnly function may read any field of the document, as Studio's form gives it (D35).
  it('reads each version whole when a field it stages has a readOnly function', () => {
    const checked = [specs[0], {...specs[1], readOnly: {field: () => false}}]
    expect(stagingSeedsQuery(checked)).toBe('*[_id in $ids]')
  })

  it('refuses a field name it would have to write into the query unchecked', () => {
    expect(() => stagingSeedsQuery([{...specs[0], field: 'themes} | {"x": 1'}])).toThrow(/field/)
  })

  it("knows each field's kind by document type", () => {
    const kindOf = fieldKinds(specs)
    expect(kindOf('article', 'primary')).toBe('reference')
    expect(kindOf('note', 'themes')).toBe('array')
    expect(kindOf('note', 'primary')).toBeNull()
  })
})

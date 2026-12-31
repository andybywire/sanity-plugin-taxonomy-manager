import {describe, expect, it} from 'vitest'

import type {SchemeField} from './fields'
import {
  awaitsEmbeddingsSetup,
  fieldWarnings,
  readinessReport,
  sameEmbeddingsSettings,
  type Coverage,
  type EmbeddingsSettings,
  type ReadinessInput,
} from './readiness'
import type {RunConcept} from './run'

/** A leaf concept, as a run reads it. */
const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})

const field = (documentType: string, over: Partial<SchemeField> = {}): SchemeField => ({
  documentType,
  documentTitle: `${documentType} title`,
  field: 'topics',
  fieldTitle: 'Topics',
  kind: 'array',
  schemeId: 'sch1',
  branchId: null,
  autoTag: {contentFields: ['body']},
  limit: 6,
  readOnly: false,
  ...over,
})

const ready: EmbeddingsSettings = {
  enabled: true,
  status: 'ready',
  projection: '{ _type == "skosConcept" => {prefLabel}, _type == "article" => {title} }',
}

const input = (over: Partial<ReadinessInput> = {}): ReadinessInput => ({
  settings: ready,
  coverage: new Map<string, Coverage>([
    ['skosConcept', 'projected'],
    ['article', 'projected'],
  ]),
  projectedFields: new Map(),
  fields: [field('article')],
  concepts: [
    concept('c1', {prefLabel: 'Kinship', definition: 'A definition.', example: 'An example.'}),
  ],
  ...over,
})

describe('readinessReport', () => {
  it('can run when embeddings are ready and a type has a field Auto Tag can write', () => {
    const report = readinessReport(input())
    expect(report).toMatchObject({canRun: true, problems: [], warnings: []})
    expect(report.types).toEqual([
      {
        documentType: 'article',
        documentTitle: 'article title',
        coverage: 'projected',
        fields: [field('article')],
      },
    ])
  })

  // #290: a type the projection leaves out isn't embedded (measured on dev, against D19), so
  // its documents can't be matched: it stops a run, named.
  it('stops a run when the projection leaves out a type AutoTag tags, and names it', () => {
    const report = readinessReport(
      input({
        fields: [field('article'), field('post')],
        coverage: new Map<string, Coverage>([
          ['skosConcept', 'projected'],
          ['article', 'projected'],
          ['post', 'unprojected'],
        ]),
      }),
    )
    expect(report.types.map((t) => [t.documentType, t.coverage])).toEqual([
      ['article', 'projected'],
      ['post', 'unprojected'],
    ])
    expect(report).toMatchObject({canRun: false, problems: ['types-not-projected'], warnings: []})
    expect(report.notProjected).toEqual(['post title'])
  })

  it('offers only fields with Auto Tag on, and none that are read-only', () => {
    const report = readinessReport(
      input({
        fields: [
          field('article'),
          field('article', {field: 'genre', autoTag: null}),
          field('article', {field: 'locked', readOnly: true}),
          field('article', {field: 'sometimes', readOnly: 'conditional'}),
        ],
      }),
    )
    expect(report.types[0].fields.map((f) => f.field)).toEqual(['topics', 'sometimes'])
  })

  it('stops a run when embeddings are off, updating, or in error', () => {
    expect(readinessReport(input({settings: {...ready, enabled: false}})).problems).toEqual([
      'embeddings-off',
    ])
    expect(readinessReport(input({settings: {...ready, status: 'updating'}})).problems).toEqual([
      'embeddings-updating',
    ])
    const error = readinessReport(input({settings: {...ready, status: 'error'}}))
    expect(error).toMatchObject({canRun: false, problems: ['embeddings-error']})
  })

  it("warns, and lets a run go on, when the settings can't be read (D17)", () => {
    const report = readinessReport(input({settings: null}))
    expect(report).toMatchObject({canRun: true, warnings: ['settings-unknown']})
  })

  // #290: concepts the projection leaves out aren't embedded either, and every match is measured
  // against a concept's own document.
  it('stops a run when the projection leaves the concepts out', () => {
    const coverage = new Map<string, Coverage>([
      ['skosConcept', 'unprojected'],
      ['article', 'projected'],
    ])
    expect(readinessReport(input({coverage}))).toMatchObject({
      canRun: false,
      problems: ['concepts-not-projected'],
      warnings: [],
    })
  })

  it("warns when it can't tell how the concepts are embedded, and marks the type unknown", () => {
    const report = readinessReport(input({coverage: new Map()}))
    expect(report.warnings).toEqual(['concepts-coverage-unknown'])
    expect(report.types[0].coverage).toBe('unknown')
    expect(report.canRun).toBe(true)
  })

  it('warns once, with no projection, that every document is embedded whole, and lets it run', () => {
    const report = readinessReport(
      input({settings: {...ready, projection: null}, coverage: new Map()}),
    )
    expect(report.warnings).toEqual(['no-projection'])
    expect(report.types[0].coverage).toBe('unprojected')
    expect(report).toMatchObject({canRun: true, problems: [], notProjected: []})
  })

  it('stops a run when no type has a field Auto Tag can write', () => {
    expect(readinessReport(input({fields: []}))).toMatchObject({
      canRun: false,
      problems: ['no-fields'],
    })
    const offOnly = input({fields: [field('article', {autoTag: null})]})
    expect(readinessReport(offOnly).problems).toEqual(['no-fields'])
  })

  it("lists the concepts whose text will cost them results, which doesn't stop a run", () => {
    const report = readinessReport(
      input({
        concepts: [
          concept('c1', {
            prefLabel: 'Kinship',
            definition: 'A definition.',
            example: 'An example.',
          }),
          concept('c2', {prefLabel: 'Museums'}),
        ],
      }),
    )
    expect(report.concepts).toEqual([
      {id: 'c2', prefLabel: 'Museums', notes: ['no-definition', 'no-example']},
    ])
    expect(report.canRun).toBe(true)
  })
})

// #277: what leaves a field with poor results or none, said before a run.
describe('fieldWarnings', () => {
  // article's projection outputs its title, its body and its topics field.
  const projectedFields = new Map([['article', ['title', 'body', 'topics']]])

  it('warns when the projection embeds the tag field: tagging would change what is embedded', () => {
    expect(fieldWarnings(field('article'), input({projectedFields}))).toEqual(['tags-embedded'])
    const themes = field('article', {field: 'themes'})
    expect(fieldWarnings(themes, input({projectedFields}))).toEqual([])
  })

  it('leaves a type embedded whole to its coverage warning', () => {
    const post = field('post')
    const coverage = new Map<string, Coverage>([['post', 'unprojected']])
    expect(fieldWarnings(post, input({projectedFields, coverage}))).toEqual([])
    const whole = {...ready, projection: null}
    expect(fieldWarnings(field('article'), input({settings: whole}))).toEqual([])
  })

  // r carries the branch rrr, with n beneath it; l carries the branch lll, with nothing beneath.
  const concepts = [
    concept('r', {conceptId: 'rrr', hasNarrower: true}),
    concept('n', {broader: ['r']}),
    concept('l', {conceptId: 'lll'}),
  ]

  it("warns when no concept in the scheme carries the field's branch", () => {
    const region = field('article', {field: 'region', branchId: 'zzz'})
    expect(fieldWarnings(region, input({concepts}))).toEqual(['branch-missing'])
  })

  it('warns when the branch concept has nothing beneath it', () => {
    const region = field('article', {field: 'region', branchId: 'lll'})
    expect(fieldWarnings(region, input({concepts}))).toEqual(['branch-empty'])
  })

  it('says nothing of a branch with terms beneath it, or a field with no branch', () => {
    const region = field('article', {field: 'region', branchId: 'rrr'})
    expect(fieldWarnings(region, input({concepts}))).toEqual([])
    expect(fieldWarnings(field('article', {field: 'themes'}), input({concepts}))).toEqual([])
  })
})

// #291: what the panel reads again when the tab regains focus.
describe('awaitsEmbeddingsSetup', () => {
  it('is false when nothing the embeddings settings decide stops a run', () => {
    expect(awaitsEmbeddingsSetup(readinessReport(input()))).toBe(false)
  })

  it('is true while embeddings are off, updating or in error', () => {
    for (const settings of [
      {...ready, enabled: false},
      {...ready, status: 'updating' as const},
      {...ready, status: 'error' as const},
    ]) {
      expect(awaitsEmbeddingsSetup(readinessReport(input({settings})))).toBe(true)
    }
  })

  it('is true while the projection leaves out a tagged type or the concepts', () => {
    const typeLeftOut = new Map<string, Coverage>([
      ['skosConcept', 'projected'],
      ['article', 'unprojected'],
    ])
    const conceptsLeftOut = new Map<string, Coverage>([
      ['skosConcept', 'unprojected'],
      ['article', 'projected'],
    ])
    expect(awaitsEmbeddingsSetup(readinessReport(input({coverage: typeLeftOut})))).toBe(true)
    expect(awaitsEmbeddingsSetup(readinessReport(input({coverage: conceptsLeftOut})))).toBe(true)
  })

  it("is true while the settings, or how the concepts are embedded, can't be read", () => {
    expect(awaitsEmbeddingsSetup(readinessReport(input({settings: null})))).toBe(true)
    const unknown = new Map<string, Coverage>([['article', 'projected']])
    expect(awaitsEmbeddingsSetup(readinessReport(input({coverage: unknown})))).toBe(true)
  })

  // No field is a schema change, which Studio picks up itself: reading settings again won't help.
  it('is false for a run stopped only by having no field to tag', () => {
    expect(awaitsEmbeddingsSetup(readinessReport(input({fields: []})))).toBe(false)
  })
})

describe('sameEmbeddingsSettings', () => {
  it('compares what the settings say, not which read answered', () => {
    expect(sameEmbeddingsSettings(ready, {...ready})).toBe(true)
    expect(sameEmbeddingsSettings(ready, {...ready, projection: null})).toBe(false)
    expect(sameEmbeddingsSettings(ready, {...ready, status: 'updating'})).toBe(false)
    expect(sameEmbeddingsSettings(ready, {...ready, enabled: false})).toBe(false)
    expect(sameEmbeddingsSettings(null, null)).toBe(true)
    expect(sameEmbeddingsSettings(ready, null)).toBe(false)
  })
})

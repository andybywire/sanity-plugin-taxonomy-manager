import {describe, expect, it} from 'vitest'

import type {SchemeField} from './fields'
import {
  readinessReport,
  type Coverage,
  type EmbeddingsSettings,
  type ReadinessInput,
} from './readiness'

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
    ['skosConcept', 'embedded'],
    ['article', 'embedded'],
  ]),
  fields: [field('article')],
  concepts: [{id: 'c1', prefLabel: 'Kinship', definition: 'A definition.', example: 'An example.'}],
  ...over,
})

describe('readinessReport', () => {
  it('can run when embeddings are ready and a type with an Auto Tag field is embedded', () => {
    const report = readinessReport(input())
    expect(report).toMatchObject({canRun: true, problems: [], warnings: []})
    expect(report.types).toEqual([
      {
        documentType: 'article',
        documentTitle: 'article title',
        coverage: 'embedded',
        fields: [field('article')],
        selectable: true,
      },
    ])
  })

  it("can't select a type the projection leaves out, and says so", () => {
    const report = readinessReport(
      input({
        fields: [field('article'), field('post')],
        coverage: new Map<string, Coverage>([
          ['skosConcept', 'embedded'],
          ['article', 'embedded'],
          ['post', 'not-embedded'],
        ]),
      }),
    )
    expect(report.types.map((t) => [t.documentType, t.coverage, t.selectable])).toEqual([
      ['article', 'embedded', true],
      ['post', 'not-embedded', false],
    ])
    expect(report.canRun).toBe(true)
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

  it('stops a run when concepts are not embedded, since every query needs its self-match', () => {
    const coverage = new Map<string, Coverage>([
      ['skosConcept', 'not-embedded'],
      ['article', 'embedded'],
    ])
    expect(readinessReport(input({coverage}))).toMatchObject({
      canRun: false,
      problems: ['concepts-not-embedded'],
    })
  })

  it("warns when it can't tell whether a type or the concepts are embedded, and lets the run go on", () => {
    const report = readinessReport(input({coverage: new Map()}))
    expect(report.warnings).toEqual(['concepts-coverage-unknown'])
    expect(report.types[0]).toMatchObject({coverage: 'unknown', selectable: true})
    expect(report.canRun).toBe(true)
  })

  it('warns that with no projection every document is embedded whole, records and tags included', () => {
    const report = readinessReport(
      input({settings: {...ready, projection: null}, coverage: new Map()}),
    )
    expect(report.warnings).toEqual(['no-projection'])
    expect(report.types[0].coverage).toBe('embedded')
  })

  it('stops a run when no type can be tagged', () => {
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
          {id: 'c1', prefLabel: 'Kinship', definition: 'A definition.', example: 'An example.'},
          {id: 'c2', prefLabel: 'Museums'},
        ],
      }),
    )
    expect(report.concepts).toEqual([
      {id: 'c2', prefLabel: 'Museums', notes: ['no-definition', 'no-example']},
    ])
    expect(report.canRun).toBe(true)
  })
})

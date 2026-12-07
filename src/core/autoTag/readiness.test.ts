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
    ['skosConcept', 'projected'],
    ['article', 'projected'],
  ]),
  fields: [field('article')],
  concepts: [{id: 'c1', prefLabel: 'Kinship', definition: 'A definition.', example: 'An example.'}],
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

  // A type the projection leaves out is still embedded, whole (D19): it can be
  // tagged, and the panel warns that its embedding isn't the projection's.
  it('offers a type the projection leaves out, marked unprojected, without stopping the run', () => {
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
    expect(report).toMatchObject({canRun: true, problems: [], warnings: []})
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

  // The self-match still works on a whole-document embedding, but the
  // concept's anchor is then its whole document, ids and references included.
  it('warns when the projection leaves the concepts out, and lets the run go on', () => {
    const coverage = new Map<string, Coverage>([
      ['skosConcept', 'unprojected'],
      ['article', 'projected'],
    ])
    expect(readinessReport(input({coverage}))).toMatchObject({
      canRun: true,
      problems: [],
      warnings: ['concepts-not-projected'],
    })
  })

  it("warns when it can't tell how the concepts are embedded, and marks the type unknown", () => {
    const report = readinessReport(input({coverage: new Map()}))
    expect(report.warnings).toEqual(['concepts-coverage-unknown'])
    expect(report.types[0].coverage).toBe('unknown')
    expect(report.canRun).toBe(true)
  })

  it('warns once, with no projection, that every document is embedded whole', () => {
    const report = readinessReport(
      input({settings: {...ready, projection: null}, coverage: new Map()}),
    )
    expect(report.warnings).toEqual(['no-projection'])
    expect(report.types[0].coverage).toBe('unprojected')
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
